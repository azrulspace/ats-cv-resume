-- =============================================================================
-- Version 1.3.3: language preferences
-- -----------------------------------------------------------------------------
-- WHAT    : 1. profiles.locale: the user's app language ('en' | 'id'); NULL means
--              not chosen yet (the app uses English). Updated by the user's own
--              row policy ("Users can update own profile"), no new grants.
--           2. resumes.language: language of the resume document's headings and
--              dates ('en' | 'id'). Existing resumes get 'en', which is what
--              they show today, so nothing changes for anyone.
-- WHERE   : STAGING first. Production only after a verified full backup and the
--           owner's explicit approval (DATABASE_SETUP.md §5–6).
-- HOW     : Supabase Dashboard → SQL Editor → paste the whole file → Run.
--           One transaction; safe to run again (idempotent).
-- DESTRUCTIVE? No. Two nullable/defaulted columns with CHECK constraints.
-- ROLLBACK: ALTER TABLE public.resumes  DROP COLUMN IF EXISTS language;
--           ALTER TABLE public.profiles DROP COLUMN IF EXISTS locale;
-- =============================================================================

BEGIN;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS locale TEXT;

ALTER TABLE public.resumes
  ADD COLUMN IF NOT EXISTS language TEXT NOT NULL DEFAULT 'en';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_locale_check') THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_locale_check CHECK (locale IS NULL OR locale IN ('en', 'id'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'resumes_language_check') THEN
    ALTER TABLE public.resumes
      ADD CONSTRAINT resumes_language_check CHECK (language IN ('en', 'id'));
  END IF;
END $$;

COMMENT ON COLUMN public.profiles.locale  IS 'App language preference: en | id (NULL = not chosen, English).';
COMMENT ON COLUMN public.resumes.language IS 'Language of the resume document headings and dates: en | id.';

COMMIT;
