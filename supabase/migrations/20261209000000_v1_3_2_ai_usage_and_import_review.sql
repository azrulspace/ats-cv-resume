-- =============================================================================
-- Version 1.3.2: AI usage ledger (fair-use quotas) + import review step
-- -----------------------------------------------------------------------------
-- WHAT    : 1. ai_usage: one row per AI task (reserved → succeeded / failed /
--              released / expired). Users can READ their own rows only; every
--              write goes through the two functions below, so a user can't
--              reset their own quota through the API.
--           2. reserve_ai_usage(): atomic quota check + reservation (per-user
--              advisory lock): idempotency key, one running task per user,
--              monthly success limit per feature, daily attempt limit per user,
--              global daily limit.
--           3. finish_ai_usage(): closes a reservation once (reserved → final).
--           4. import_jobs.status gains 'review' (the user checks the result
--              before the resume is created).
-- WHERE   : STAGING first. Production only after a verified full backup and the
--           owner's explicit approval (DATABASE_SETUP.md §5–6).
-- HOW     : Supabase Dashboard → SQL Editor → paste the whole file → Run.
--           One transaction; safe to run again (idempotent).
-- DESTRUCTIVE? No. Adds a table and functions; widens one CHECK constraint.
-- ROLLBACK: DROP FUNCTION public.finish_ai_usage(UUID, TEXT, TEXT, INTEGER, INTEGER, INTEGER, NUMERIC, TEXT);
--           DROP FUNCTION public.reserve_ai_usage(TEXT, TEXT, INTEGER, INTEGER, INTEGER);
--           DROP TABLE public.ai_usage;
--           (and restore the old import_jobs status CHECK after making sure no row is in 'review')
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. ai_usage
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ai_usage (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  feature        TEXT NOT NULL CHECK (feature IN ('import', 'analysis')),
  request_key    TEXT NOT NULL CHECK (char_length(request_key) BETWEEN 1 AND 100),
  status         TEXT NOT NULL DEFAULT 'reserved'
                 CHECK (status IN ('reserved', 'succeeded', 'failed', 'released', 'expired')),
  model          TEXT CHECK (char_length(model) <= 100),
  input_tokens   INTEGER CHECK (input_tokens >= 0),
  output_tokens  INTEGER CHECK (output_tokens >= 0),
  latency_ms     INTEGER CHECK (latency_ms >= 0),
  cost_usd       NUMERIC(12, 6) CHECK (cost_usd >= 0),   -- estimate from token counts
  error_code     TEXT CHECK (char_length(error_code) <= 60),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at    TIMESTAMPTZ,
  UNIQUE (user_id, feature, request_key)
);

CREATE INDEX IF NOT EXISTS idx_ai_usage_user_created ON public.ai_usage(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_usage_created      ON public.ai_usage(created_at);

ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own AI usage" ON public.ai_usage;
CREATE POLICY "Users can view own AI usage"
  ON public.ai_usage FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
-- No INSERT / UPDATE / DELETE policy or grant: writes only through the functions below.

REVOKE ALL ON TABLE public.ai_usage FROM anon, authenticated, public;
GRANT SELECT ON TABLE public.ai_usage TO authenticated;
GRANT ALL ON TABLE public.ai_usage TO service_role;

-- -----------------------------------------------------------------------------
-- 2. reserve_ai_usage
-- Returns JSON: { "status": "reserved" | "duplicate" | "busy" | "quota_exceeded"
--                 | "daily_limit" | "global_limit", "id", "state", "used", "limit", "resets_at" }
-- Limits are passed by the server (configured there). A user calling this
-- directly only reserves against their own quota; it never produces AI output.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.reserve_ai_usage(
  p_feature TEXT,
  p_request_key TEXT,
  p_monthly_limit INTEGER,
  p_daily_attempt_limit INTEGER,
  p_global_daily_limit INTEGER
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user        UUID := auth.uid();
  v_month_start TIMESTAMPTZ := date_trunc('month', NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC';
  v_day_start   TIMESTAMPTZ := date_trunc('day', NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC';
  v_resets_at   TIMESTAMPTZ := (date_trunc('month', NOW() AT TIME ZONE 'UTC') + INTERVAL '1 month') AT TIME ZONE 'UTC';
  v_existing    public.ai_usage%ROWTYPE;
  v_used        INTEGER;
  v_count       INTEGER;
  v_id          UUID;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '42501';
  END IF;
  IF p_feature NOT IN ('import', 'analysis') THEN
    RAISE EXCEPTION 'Unknown feature' USING ERRCODE = '22023';
  END IF;
  IF p_request_key IS NULL OR char_length(p_request_key) NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Invalid request key' USING ERRCODE = '22023';
  END IF;

  -- One reservation at a time per user (atomic against parallel requests).
  PERFORM pg_advisory_xact_lock(hashtextextended('ai_usage:' || v_user::TEXT, 0));

  -- Reservations nobody finished (crashed request) stop blocking after 10 minutes.
  UPDATE public.ai_usage SET status = 'expired', finished_at = NOW()
   WHERE user_id = v_user AND status = 'reserved' AND created_at < NOW() - INTERVAL '10 minutes';

  SELECT COUNT(*) INTO v_used FROM public.ai_usage
   WHERE user_id = v_user AND feature = p_feature AND status = 'succeeded' AND created_at >= v_month_start;

  -- Idempotency: the same request never reserves twice.
  SELECT * INTO v_existing FROM public.ai_usage
   WHERE user_id = v_user AND feature = p_feature AND request_key = p_request_key;
  IF FOUND THEN
    RETURN jsonb_build_object('status', 'duplicate', 'id', v_existing.id, 'state', v_existing.status,
                              'used', v_used, 'limit', p_monthly_limit, 'resets_at', v_resets_at);
  END IF;

  IF EXISTS (SELECT 1 FROM public.ai_usage WHERE user_id = v_user AND status = 'reserved') THEN
    RETURN jsonb_build_object('status', 'busy', 'used', v_used, 'limit', p_monthly_limit, 'resets_at', v_resets_at);
  END IF;

  IF v_used >= p_monthly_limit THEN
    RETURN jsonb_build_object('status', 'quota_exceeded', 'used', v_used, 'limit', p_monthly_limit, 'resets_at', v_resets_at);
  END IF;

  SELECT COUNT(*) INTO v_count FROM public.ai_usage WHERE user_id = v_user AND created_at >= v_day_start;
  IF v_count >= p_daily_attempt_limit THEN
    RETURN jsonb_build_object('status', 'daily_limit', 'used', v_used, 'limit', p_monthly_limit, 'resets_at', v_resets_at);
  END IF;

  SELECT COUNT(*) INTO v_count FROM public.ai_usage WHERE created_at >= v_day_start AND status <> 'released';
  IF v_count >= p_global_daily_limit THEN
    RETURN jsonb_build_object('status', 'global_limit', 'used', v_used, 'limit', p_monthly_limit, 'resets_at', v_resets_at);
  END IF;

  INSERT INTO public.ai_usage (user_id, feature, request_key)
  VALUES (v_user, p_feature, p_request_key)
  RETURNING id INTO v_id;

  RETURN jsonb_build_object('status', 'reserved', 'id', v_id, 'state', 'reserved',
                            'used', v_used, 'limit', p_monthly_limit, 'resets_at', v_resets_at);
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_ai_usage(TEXT, TEXT, INTEGER, INTEGER, INTEGER) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.reserve_ai_usage(TEXT, TEXT, INTEGER, INTEGER, INTEGER) TO authenticated;

-- -----------------------------------------------------------------------------
-- 3. finish_ai_usage: reserved → succeeded | failed | released, exactly once.
-- Returns TRUE when this call closed the reservation. The server discards the AI
-- result when it gets FALSE, so closing a reservation early can't skip the quota.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.finish_ai_usage(
  p_id UUID,
  p_outcome TEXT,
  p_model TEXT,
  p_input_tokens INTEGER,
  p_output_tokens INTEGER,
  p_latency_ms INTEGER,
  p_cost_usd NUMERIC,
  p_error_code TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user UUID := auth.uid();
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '42501';
  END IF;
  IF p_outcome NOT IN ('succeeded', 'failed', 'released') THEN
    RAISE EXCEPTION 'Invalid outcome' USING ERRCODE = '22023';
  END IF;

  UPDATE public.ai_usage
     SET status        = p_outcome,
         model         = left(p_model, 100),
         input_tokens  = GREATEST(COALESCE(p_input_tokens, 0), 0),
         output_tokens = GREATEST(COALESCE(p_output_tokens, 0), 0),
         latency_ms    = GREATEST(COALESCE(p_latency_ms, 0), 0),
         cost_usd      = GREATEST(COALESCE(p_cost_usd, 0), 0),
         error_code    = left(p_error_code, 60),
         finished_at   = NOW()
   WHERE id = p_id AND user_id = v_user AND status = 'reserved'
     AND created_at >= NOW() - INTERVAL '10 minutes';
  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.finish_ai_usage(UUID, TEXT, TEXT, INTEGER, INTEGER, INTEGER, NUMERIC, TEXT) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.finish_ai_usage(UUID, TEXT, TEXT, INTEGER, INTEGER, INTEGER, NUMERIC, TEXT) TO authenticated;

-- -----------------------------------------------------------------------------
-- 4. Import review step
-- -----------------------------------------------------------------------------
ALTER TABLE public.import_jobs DROP CONSTRAINT IF EXISTS import_jobs_status_check;
ALTER TABLE public.import_jobs ADD CONSTRAINT import_jobs_status_check
  CHECK (status IN ('awaiting_upload','validating','extracting','ocr','analyzing',
                    'review','creating','completed','failed'));

COMMIT;
