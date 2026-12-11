-- =============================================================================
-- Version 1.3.4: saved AI resume analysis reports
-- -----------------------------------------------------------------------------
-- WHAT    : public.resume_analyses: one row per completed, validated analysis.
--           Stores the scores computed by the app (rubric versioned in code),
--           the validated report JSON, language, rubric/prompt versions and the
--           model id. No raw CV text and no uploaded file are stored.
--           RLS: a user can read, insert and delete only their own rows; no
--           updates (a saved report is never changed). Reopening a report reads
--           this table only: no AI call, no quota.
-- WHERE   : STAGING first. Production only after a verified full backup and the
--           owner's explicit approval (DATABASE_SETUP.md §5–6).
-- HOW     : Supabase Dashboard → SQL Editor → paste the whole file → Run.
--           One transaction; safe to run again (idempotent).
-- NEEDS   : 20261209000000_v1_3_2_ai_usage_and_import_review.sql (AI quota).
-- DESTRUCTIVE? No. New table only.
-- ROLLBACK: DROP TABLE IF EXISTS public.resume_analyses;
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.resume_analyses (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  -- Idempotency key from the client: a repeated request returns the saved report.
  request_id      UUID NOT NULL,
  -- Source: one of the user's resumes (kept as a link; NULL after that resume is deleted) or an uploaded file.
  resume_id       UUID REFERENCES public.resumes(id) ON DELETE SET NULL,
  source_type     TEXT NOT NULL CHECK (source_type IN ('resume', 'upload')),
  source_label    TEXT NOT NULL DEFAULT '' CHECK (char_length(source_label) <= 200),
  language        TEXT NOT NULL CHECK (language IN ('en', 'id')),
  rubric_version  TEXT NOT NULL CHECK (char_length(rubric_version) <= 40),
  prompt_version  TEXT NOT NULL CHECK (char_length(prompt_version) <= 40),
  model           TEXT NOT NULL CHECK (char_length(model) <= 80),
  -- NULL when too little of the rubric could be assessed for an honest overall score.
  overall_score   SMALLINT CHECK (overall_score BETWEEN 0 AND 100),
  coverage        SMALLINT NOT NULL CHECK (coverage BETWEEN 0 AND 100),
  category_scores JSONB NOT NULL,
  report          JSONB NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT resume_analyses_request_unique UNIQUE (user_id, request_id),
  CONSTRAINT resume_analyses_report_size CHECK (pg_column_size(report) <= 200000)
);

CREATE INDEX IF NOT EXISTS resume_analyses_user_created_idx ON public.resume_analyses (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS resume_analyses_resume_idx ON public.resume_analyses (resume_id);

ALTER TABLE public.resume_analyses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Analyses: owner can read"   ON public.resume_analyses;
DROP POLICY IF EXISTS "Analyses: owner can insert" ON public.resume_analyses;
DROP POLICY IF EXISTS "Analyses: owner can delete" ON public.resume_analyses;
CREATE POLICY "Analyses: owner can read" ON public.resume_analyses FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
-- A linked resume must belong to the same user.
CREATE POLICY "Analyses: owner can insert" ON public.resume_analyses FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND (resume_id IS NULL OR EXISTS (SELECT 1 FROM public.resumes r WHERE r.id = resume_id AND r.user_id = (SELECT auth.uid())))
  );
CREATE POLICY "Analyses: owner can delete" ON public.resume_analyses FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

REVOKE ALL ON public.resume_analyses FROM anon;
REVOKE ALL ON public.resume_analyses FROM authenticated;
GRANT SELECT, INSERT, DELETE ON public.resume_analyses TO authenticated;

COMMENT ON TABLE public.resume_analyses IS 'Saved AI resume analysis reports (v1.3.4). Scores computed by the app; no raw CV text.';

COMMIT;
