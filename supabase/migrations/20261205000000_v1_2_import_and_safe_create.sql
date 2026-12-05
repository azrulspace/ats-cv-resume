-- =============================================================================
-- Version 1.2.0: resume import + transactional resume creation + grant cleanup
-- -----------------------------------------------------------------------------
-- WHAT    : 1. import_jobs table (status of each import, owner-only via RLS)
--           2. private storage bucket "resume-imports" (10 MB, PDF/DOCX) with
--              owner-only folder policies (<user id>/<job id>.<ext>)
--           3. create_resume_with_sections(): creates a resume, its sections and
--              entries in ONE transaction, as the calling user (SECURITY INVOKER,
--              so Row Level Security still applies)
--           4. removes TRUNCATE / TRIGGER / REFERENCES from the API roles
--              (Supabase defaults; the app never needs them)
-- WHERE   : STAGING first. Production only after a verified full backup and the
--           owner's explicit approval (DATABASE_SETUP.md §5–6).
-- HOW     : Supabase Dashboard → SQL Editor → paste the whole file → Run.
--           One transaction; safe to run again (idempotent).
-- DESTRUCTIVE? No. Adds objects, removes no data, changes no existing rows.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. import_jobs
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.import_jobs (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status           TEXT NOT NULL DEFAULT 'awaiting_upload'
                   CHECK (status IN ('awaiting_upload','validating','extracting','ocr','analyzing',
                                     'creating','completed','failed')),
  file_name        TEXT NOT NULL CHECK (char_length(file_name) <= 255),
  file_type        TEXT NOT NULL CHECK (file_type IN ('pdf','docx')),
  file_size        INTEGER NOT NULL CHECK (file_size > 0 AND file_size <= 10485760),
  file_path        TEXT,            -- storage path while the original exists
  file_deleted_at  TIMESTAMPTZ,     -- set once deletion is verified
  ai_consent       BOOLEAN NOT NULL DEFAULT FALSE,
  page_count       INTEGER,
  used_ocr         BOOLEAN NOT NULL DEFAULT FALSE,
  used_ai          BOOLEAN NOT NULL DEFAULT FALSE,
  extracted_text   TEXT,            -- temporary; cleared when the job ends
  result           JSONB,           -- temporary; cleared when the job ends
  warnings         JSONB NOT NULL DEFAULT '[]',
  error_code       TEXT,
  error_message    TEXT,
  resume_id        UUID REFERENCES public.resumes(id) ON DELETE SET NULL,
  locked_until     TIMESTAMPTZ,     -- one processing step at a time
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_import_jobs_user_created ON public.import_jobs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_import_jobs_open_files   ON public.import_jobs(created_at) WHERE file_deleted_at IS NULL;

ALTER TABLE public.import_jobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own import jobs"   ON public.import_jobs;
DROP POLICY IF EXISTS "Users can create own import jobs" ON public.import_jobs;
DROP POLICY IF EXISTS "Users can update own import jobs" ON public.import_jobs;
CREATE POLICY "Users can view own import jobs"
  ON public.import_jobs FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "Users can create own import jobs"
  ON public.import_jobs FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "Users can update own import jobs"
  ON public.import_jobs FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
-- No DELETE policy: job rows are the audit trail of what happened to each file.

REVOKE ALL ON TABLE public.import_jobs FROM anon, authenticated, public;
GRANT SELECT ON TABLE public.import_jobs TO authenticated;
-- Column-level grants: a user can't backdate created_at (rate limit), change the file's
-- declared type/size, or flip ai_consent after the job was created.
GRANT INSERT (id, user_id, file_name, file_type, file_size, file_path, ai_consent)
  ON TABLE public.import_jobs TO authenticated;
GRANT UPDATE (status, file_path, file_deleted_at, page_count, used_ocr, used_ai, extracted_text, result,
              warnings, error_code, error_message, resume_id, locked_until, updated_at)
  ON TABLE public.import_jobs TO authenticated;
GRANT ALL ON TABLE public.import_jobs TO service_role;

-- -----------------------------------------------------------------------------
-- 2. Private bucket for original files (kept at most 1 hour)
-- -----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('resume-imports', 'resume-imports', FALSE, 10485760,
        ARRAY['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
ON CONFLICT (id) DO UPDATE
  SET public = FALSE,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Import files: owner can upload" ON storage.objects;
DROP POLICY IF EXISTS "Import files: owner can read"   ON storage.objects;
DROP POLICY IF EXISTS "Import files: owner can delete" ON storage.objects;
CREATE POLICY "Import files: owner can upload" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'resume-imports' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
CREATE POLICY "Import files: owner can read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'resume-imports' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
CREATE POLICY "Import files: owner can delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'resume-imports' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
-- No UPDATE policy: an uploaded original can't be overwritten.

-- -----------------------------------------------------------------------------
-- 3. Transactional resume creation (runs as the caller; RLS applies)
-- p_sections: [{ "section_type": "...", "title": "...", "position": 0,
--                "is_visible": true, "entries": [ {content}, ... ] }, ...]
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_resume_with_sections(p_title TEXT, p_sections JSONB)
RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_user       UUID := auth.uid();
  v_resume_id  UUID;
  v_section_id UUID;
  v_section    JSONB;
  v_entry      JSONB;
  v_entry_pos  INTEGER;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '42501';
  END IF;
  IF jsonb_typeof(p_sections) IS DISTINCT FROM 'array' OR jsonb_array_length(p_sections) > 30 THEN
    RAISE EXCEPTION 'p_sections must be an array of at most 30 sections' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.resumes (user_id, title)
  VALUES (v_user, COALESCE(NULLIF(left(btrim(p_title), 200), ''), 'Untitled Resume'))
  RETURNING id INTO v_resume_id;

  FOR v_section IN SELECT value FROM jsonb_array_elements(p_sections) LOOP
    IF jsonb_typeof(v_section->'entries') IS DISTINCT FROM 'array'
       OR jsonb_array_length(v_section->'entries') > 100 THEN
      RAISE EXCEPTION 'each section needs an entries array of at most 100 items' USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.resume_sections (resume_id, section_type, title, position, is_visible)
    VALUES (v_resume_id,
            v_section->>'section_type',
            left(COALESCE(v_section->>'title', ''), 200),
            COALESCE((v_section->>'position')::INTEGER, 0),
            COALESCE((v_section->>'is_visible')::BOOLEAN, TRUE))
    RETURNING id INTO v_section_id;

    v_entry_pos := 0;
    FOR v_entry IN SELECT value FROM jsonb_array_elements(v_section->'entries') LOOP
      INSERT INTO public.resume_entries (section_id, entry_type, content, position)
      VALUES (v_section_id, v_section->>'section_type', v_entry, v_entry_pos);
      v_entry_pos := v_entry_pos + 1;
    END LOOP;
  END LOOP;

  RETURN v_resume_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_resume_with_sections(TEXT, JSONB) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.create_resume_with_sections(TEXT, JSONB) TO authenticated;

-- -----------------------------------------------------------------------------
-- 4. Grant cleanup: API roles never need these (RLS does not cover TRUNCATE)
-- -----------------------------------------------------------------------------
REVOKE TRUNCATE, TRIGGER, REFERENCES ON ALL TABLES IN SCHEMA public FROM anon, authenticated;

COMMIT;
