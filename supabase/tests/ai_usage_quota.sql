-- =============================================================================
-- Ordalincv v1.3.2: AI usage ledger and quota test
--
-- WHERE   : STAGING ONLY (or a local rehearsal database), after the v1.3.2 migration.
-- WHAT    : Creates two throw-away users inside a transaction and checks that
--           reservations are atomic and idempotent, limits apply, a user can't
--           write the ledger directly, can't see or close another user's rows,
--           and that anon can't call the functions.
-- RESULT  : NOTICE "PASS: all AI usage checks". Any failure stops with an error.
-- SAFETY  : Always ends in ROLLBACK. Refuses to run on a database with more than
--           10 users (production has real users).
-- =============================================================================

BEGIN;

DO $$ BEGIN
  IF (SELECT COUNT(*) FROM auth.users) > 10 THEN
    RAISE EXCEPTION 'Aborted: more than 10 users. Is this production?';
  END IF;
END $$;

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('00000000-0000-4000-8000-0000000000a1', 'quota.a@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000b2', 'quota.b@example.test', '{}');

-- Act as user A.
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;

DO $$
DECLARE r jsonb; r2 jsonb; ok boolean; n int;
BEGIN
  r := public.reserve_ai_usage('analysis', 'req-1', 1, 20, 1000);
  IF r->>'status' <> 'reserved' THEN RAISE EXCEPTION 'FAIL Q1 first reservation: %', r; END IF;

  r2 := public.reserve_ai_usage('import', 'job-1', 5, 20, 1000);
  IF r2->>'status' <> 'busy' THEN RAISE EXCEPTION 'FAIL Q2 one task at a time: %', r2; END IF;

  r2 := public.reserve_ai_usage('analysis', 'req-1', 1, 20, 1000);
  IF r2->>'status' <> 'duplicate' OR r2->>'id' <> r->>'id' THEN RAISE EXCEPTION 'FAIL Q3 idempotency: %', r2; END IF;

  ok := public.finish_ai_usage((r->>'id')::uuid, 'succeeded', 'test-model', 100, 50, 1200, 0.0001, NULL);
  IF NOT ok THEN RAISE EXCEPTION 'FAIL Q4 finish'; END IF;
  ok := public.finish_ai_usage((r->>'id')::uuid, 'failed', 'test-model', 0, 0, 0, 0, 'x');
  IF ok THEN RAISE EXCEPTION 'FAIL Q5 a finished task was changed again'; END IF;

  r2 := public.reserve_ai_usage('analysis', 'req-2', 1, 20, 1000);
  IF r2->>'status' <> 'quota_exceeded' OR (r2->>'used')::int <> 1 THEN RAISE EXCEPTION 'FAIL Q6 monthly limit: %', r2; END IF;

  -- A failed task is not charged.
  r2 := public.reserve_ai_usage('import', 'job-2', 1, 20, 1000);
  PERFORM public.finish_ai_usage((r2->>'id')::uuid, 'failed', 'test-model', 0, 0, 10, 0, 'timeout');
  r2 := public.reserve_ai_usage('import', 'job-3', 1, 20, 1000);
  IF r2->>'status' <> 'reserved' THEN RAISE EXCEPTION 'FAIL Q7 failed task counted: %', r2; END IF;
  PERFORM public.finish_ai_usage((r2->>'id')::uuid, 'released', NULL, 0, 0, 0, 0, NULL);

  -- Daily attempt limit (3 rows today so far) and global limit (2 rows that weren't released).
  r2 := public.reserve_ai_usage('import', 'job-4', 9, 3, 1000);
  IF r2->>'status' <> 'daily_limit' THEN RAISE EXCEPTION 'FAIL Q8 daily attempt limit: %', r2; END IF;
  r2 := public.reserve_ai_usage('import', 'job-4', 9, 20, 2);
  IF r2->>'status' <> 'global_limit' THEN RAISE EXCEPTION 'FAIL Q9 global limit: %', r2; END IF;

  -- Direct writes are refused (no INSERT/UPDATE/DELETE grant).
  BEGIN
    UPDATE public.ai_usage SET status = 'failed';
    RAISE EXCEPTION 'FAIL Q10 direct UPDATE allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    DELETE FROM public.ai_usage;
    RAISE EXCEPTION 'FAIL Q11 direct DELETE allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    INSERT INTO public.ai_usage (user_id, feature, request_key) VALUES (auth.uid(), 'import', 'forged');
    RAISE EXCEPTION 'FAIL Q12 direct INSERT allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  SELECT COUNT(*) INTO n FROM public.ai_usage;
  IF n <> 3 THEN RAISE EXCEPTION 'FAIL Q13 user A should see exactly 3 own rows, saw %', n; END IF;

  -- Leave one open reservation for the cross-user check.
  r2 := public.reserve_ai_usage('analysis', 'open-a', 9, 20, 1000);
  PERFORM set_config('quota.open_a', r2->>'id', true);
END $$;

-- Act as user B.
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b2","role":"authenticated"}', true);

DO $$
DECLARE n int; ok boolean;
BEGIN
  SELECT COUNT(*) INTO n FROM public.ai_usage;
  IF n <> 0 THEN RAISE EXCEPTION 'FAIL Q14 user B sees user A rows'; END IF;
  ok := public.finish_ai_usage(current_setting('quota.open_a')::uuid, 'failed', NULL, 0, 0, 0, 0, NULL);
  IF ok THEN RAISE EXCEPTION 'FAIL Q15 user B closed user A reservation'; END IF;
  -- import_jobs accepts the new review status (as the owner of the row).
  INSERT INTO public.import_jobs (id, user_id, file_name, file_type, file_size, file_path, ai_consent)
  VALUES ('00000000-0000-4000-8000-0000000000c3', auth.uid(), 'x.pdf', 'pdf', 10, 'p', false);
  UPDATE public.import_jobs SET status = 'review' WHERE id = '00000000-0000-4000-8000-0000000000c3';
END $$;

RESET ROLE;

-- Month rollover and stale reservations (1.4.0). As the table owner, move user A's successful
-- analysis to last month and age A's open reservation past the 10-minute limit.
UPDATE public.ai_usage
   SET created_at = (date_trunc('month', NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC') - INTERVAL '1 hour'
 WHERE user_id = '00000000-0000-4000-8000-0000000000a1' AND feature = 'analysis' AND status = 'succeeded';
UPDATE public.ai_usage SET created_at = NOW() - INTERVAL '11 minutes'
 WHERE id = current_setting('quota.open_a')::uuid;

SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE r jsonb; st text;
BEGIN
  r := public.reserve_ai_usage('analysis', 'req-next-month', 1, 20, 1000);
  IF r->>'status' <> 'reserved' OR (r->>'used')::int <> 0 THEN
    RAISE EXCEPTION 'FAIL Q17 last month''s success still counted, or a stale reservation still blocks: %', r;
  END IF;
  IF (r->>'resets_at')::timestamptz <> (date_trunc('month', NOW() AT TIME ZONE 'UTC') + INTERVAL '1 month') AT TIME ZONE 'UTC' THEN
    RAISE EXCEPTION 'FAIL Q18 resets_at is not the first of next month (UTC): %', r;
  END IF;
  SELECT status INTO st FROM public.ai_usage WHERE id = current_setting('quota.open_a')::uuid;
  IF st <> 'expired' THEN RAISE EXCEPTION 'FAIL Q19 stale reservation not expired: %', st; END IF;
END $$;

RESET ROLE;
SET LOCAL ROLE anon;
DO $$ BEGIN
  BEGIN
    PERFORM public.reserve_ai_usage('import', 'anon', 5, 20, 1000);
    RAISE EXCEPTION 'FAIL Q16 anon can reserve';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  RAISE NOTICE 'PASS: all AI usage checks';
END $$;

ROLLBACK;
