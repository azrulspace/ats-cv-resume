-- =============================================================================
-- Version 1.4.1: link each analysis report to the exact resume version it read
-- -----------------------------------------------------------------------------
-- WHAT    : public.resume_analyses gets two nullable columns:
--             content_hash      SHA-256 (hex) of the text the analysis read. The
--                               app compares it with the resume's current text to
--                               mark a report "Analysis outdated". The text itself
--                               is not stored (no raw CV text in reports).
--             resume_updated_at the resume's updated_at when it was analyzed.
--           plus an index for "reports of this resume, newest first" (report
--           history in the builder) and one for finding an earlier upload of
--           the same text (no duplicate resumes when saving to the library).
--           Existing reports keep NULL in both columns; the app treats them as
--           "version unknown" and still shows them. Nothing else changes: RLS
--           policies, grants and the no-update rule stay as in 1.3.4.
-- WHERE   : STAGING first. Production only after a verified full backup and the
--           owner's explicit approval (DATABASE_SETUP.md §5–6).
-- HOW     : Supabase Dashboard → SQL Editor → paste the whole file → Run.
--           One transaction; safe to run again (idempotent).
-- NEEDS   : 20261211000000_v1_3_4_resume_analyses.sql.
-- DESTRUCTIVE? No. New nullable columns and indexes only; no data is changed.
-- ROLLBACK: DROP INDEX IF EXISTS public.resume_analyses_resume_created_idx;
--           DROP INDEX IF EXISTS public.resume_analyses_user_hash_idx;
--           ALTER TABLE public.resume_analyses DROP COLUMN IF EXISTS resume_updated_at;
--           ALTER TABLE public.resume_analyses DROP COLUMN IF EXISTS content_hash;
--           (The 1.4.1 app also works without these columns: it then saves
--           reports without the fingerprint.)
-- =============================================================================

BEGIN;

ALTER TABLE public.resume_analyses
  ADD COLUMN IF NOT EXISTS content_hash TEXT,
  ADD COLUMN IF NOT EXISTS resume_updated_at TIMESTAMPTZ;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'resume_analyses_content_hash_format') THEN
    ALTER TABLE public.resume_analyses
      ADD CONSTRAINT resume_analyses_content_hash_format CHECK (content_hash IS NULL OR content_hash ~ '^[0-9a-f]{64}$');
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS resume_analyses_resume_created_idx ON public.resume_analyses (resume_id, created_at DESC);
CREATE INDEX IF NOT EXISTS resume_analyses_user_hash_idx ON public.resume_analyses (user_id, content_hash) WHERE content_hash IS NOT NULL;

COMMENT ON COLUMN public.resume_analyses.content_hash IS 'v1.4.1: SHA-256 hex of the analyzed text (not the text). Compared with the current resume to flag outdated reports.';
COMMENT ON COLUMN public.resume_analyses.resume_updated_at IS 'v1.4.1: resumes.updated_at at the time of the analysis.';

COMMIT;
