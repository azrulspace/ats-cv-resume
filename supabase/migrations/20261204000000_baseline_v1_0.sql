-- =============================================================================
-- ResumeATS — Baseline schema V1.0
--
-- WHAT    : Reproduces the schema the live app expects, so an EMPTY Supabase
--           project (staging) can be built from version control.
-- SOURCE  : supabase-migration.sql + supabase-grants-fix.sql (repo root), which
--           were run by hand on production. Production's columns, types, defaults
--           and foreign keys were checked against this on 2026-12-04 (REST schema
--           metadata). Policies, triggers, indexes and grants on production have
--           NOT been verified yet — run supabase/introspection/schema_report.sql
--           on both projects and compare (see DATABASE_SETUP.md §4).
-- CHANGES : None to behaviour. Deliberately keeps known weaknesses (anon SELECT
--           grants, no CHECK constraints, auth.uid() per row) so staging behaves
--           like production. Those are fixed in Phase B, as new migrations.
-- WHERE   : STAGING ONLY. Never run on production (production already has this
--           schema; the guard below aborts if the app's tables exist).
-- HOW     : Supabase Dashboard → SQL Editor → paste the whole file → Run.
--           Runs in one transaction: it applies completely or not at all.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- Guard: refuse to run on a database that already has the app's tables.
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.profiles')        IS NOT NULL
  OR to_regclass('public.resumes')         IS NOT NULL
  OR to_regclass('public.resume_sections') IS NOT NULL
  OR to_regclass('public.resume_entries')  IS NOT NULL THEN
    RAISE EXCEPTION 'Baseline aborted: app tables already exist. This file is only for an empty staging project.';
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------
CREATE TABLE public.profiles (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email       TEXT NOT NULL,
  full_name   TEXT,
  avatar_url  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.resumes (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title       TEXT NOT NULL DEFAULT 'Untitled Resume',
  template_id TEXT NOT NULL DEFAULT 'harvard',
  page_size   TEXT NOT NULL DEFAULT 'A4',
  font        TEXT NOT NULL DEFAULT 'calibri',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.resume_sections (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resume_id    UUID NOT NULL REFERENCES public.resumes(id) ON DELETE CASCADE,
  section_type TEXT NOT NULL,
  title        TEXT NOT NULL,
  position     INTEGER NOT NULL DEFAULT 0,
  is_visible   BOOLEAN NOT NULL DEFAULT TRUE,
  is_collapsed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.resume_entries (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id UUID NOT NULL REFERENCES public.resume_sections(id) ON DELETE CASCADE,
  entry_type TEXT NOT NULL,
  content    JSONB NOT NULL DEFAULT '{}',
  position   INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- Indexes
-- -----------------------------------------------------------------------------
CREATE INDEX idx_resumes_user_id            ON public.resumes(user_id);
CREATE INDEX idx_resume_sections_resume_id  ON public.resume_sections(resume_id);
CREATE INDEX idx_resume_sections_position   ON public.resume_sections(resume_id, position);
CREATE INDEX idx_resume_entries_section_id  ON public.resume_entries(section_id);
CREATE INDEX idx_resume_entries_position    ON public.resume_entries(section_id, position);
CREATE INDEX idx_resume_entries_content     ON public.resume_entries USING gin(content);

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resumes         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resume_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resume_entries  ENABLE ROW LEVEL SECURITY;

-- profiles
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- resumes
CREATE POLICY "Users can view own resumes"
  ON public.resumes FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create own resumes"
  ON public.resumes FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own resumes"
  ON public.resumes FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own resumes"
  ON public.resumes FOR DELETE USING (auth.uid() = user_id);

-- resume_sections: access through ownership of the parent resume
CREATE POLICY "Users can CRUD own sections"
  ON public.resume_sections FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.resumes
      WHERE resumes.id = resume_sections.resume_id
      AND resumes.user_id = auth.uid()
    )
  ) WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.resumes
      WHERE resumes.id = resume_sections.resume_id
      AND resumes.user_id = auth.uid()
    )
  );

-- resume_entries: access through section → resume ownership
CREATE POLICY "Users can CRUD own entries"
  ON public.resume_entries FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.resume_sections rs
      JOIN public.resumes r ON r.id = rs.resume_id
      WHERE rs.id = resume_entries.section_id
      AND r.user_id = auth.uid()
    )
  ) WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.resume_sections rs
      JOIN public.resumes r ON r.id = rs.resume_id
      WHERE rs.id = resume_entries.section_id
      AND r.user_id = auth.uid()
    )
  );

-- -----------------------------------------------------------------------------
-- Profile auto-creation on sign-up
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- -----------------------------------------------------------------------------
-- Grants (from supabase-grants-fix.sql; newer Supabase projects don't grant
-- table access to the API roles automatically)
-- -----------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT ALL ON TABLE public.profiles         TO authenticated, service_role;
GRANT ALL ON TABLE public.resumes          TO authenticated, service_role;
GRANT ALL ON TABLE public.resume_sections  TO authenticated, service_role;
GRANT ALL ON TABLE public.resume_entries   TO authenticated, service_role;

-- Kept for parity with production (finding D6); RLS still returns 0 rows to anon.
GRANT SELECT ON TABLE public.profiles        TO anon;
GRANT SELECT ON TABLE public.resumes         TO anon;
GRANT SELECT ON TABLE public.resume_sections TO anon;
GRANT SELECT ON TABLE public.resume_entries  TO anon;

COMMIT;
