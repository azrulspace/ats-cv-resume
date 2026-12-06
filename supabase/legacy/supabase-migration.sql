-- =============================================================
-- ATS Resume Builder — Supabase Migration
-- Run this in your Supabase SQL editor (one-time setup)
-- Project: https://bkwqokhkftonodszqsoy.supabase.co
-- =============================================================

-- =====================
-- TABLES
-- =====================

CREATE TABLE IF NOT EXISTS public.profiles (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email       TEXT NOT NULL,
  full_name   TEXT,
  avatar_url  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.resumes (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title       TEXT NOT NULL DEFAULT 'Untitled Resume',
  template_id TEXT NOT NULL DEFAULT 'harvard',
  page_size   TEXT NOT NULL DEFAULT 'A4',
  font        TEXT NOT NULL DEFAULT 'calibri',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.resume_sections (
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

CREATE TABLE IF NOT EXISTS public.resume_entries (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id UUID NOT NULL REFERENCES public.resume_sections(id) ON DELETE CASCADE,
  entry_type TEXT NOT NULL,
  content    JSONB NOT NULL DEFAULT '{}',
  position   INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =====================
-- INDEXES
-- =====================

CREATE INDEX IF NOT EXISTS idx_resumes_user_id ON public.resumes(user_id);
CREATE INDEX IF NOT EXISTS idx_resume_sections_resume_id ON public.resume_sections(resume_id);
CREATE INDEX IF NOT EXISTS idx_resume_sections_position ON public.resume_sections(resume_id, position);
CREATE INDEX IF NOT EXISTS idx_resume_entries_section_id ON public.resume_entries(section_id);
CREATE INDEX IF NOT EXISTS idx_resume_entries_position ON public.resume_entries(section_id, position);
CREATE INDEX IF NOT EXISTS idx_resume_entries_content ON public.resume_entries USING gin(content);

-- =====================
-- ROW LEVEL SECURITY
-- =====================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resumes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resume_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resume_entries ENABLE ROW LEVEL SECURITY;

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

-- resume_sections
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

-- resume_entries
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

-- =====================
-- AUTO-CREATE PROFILE TRIGGER
-- =====================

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

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =====================
-- GRANTS
-- =====================

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT ALL ON TABLE public.profiles         TO authenticated, service_role;
GRANT ALL ON TABLE public.resumes          TO authenticated, service_role;
GRANT ALL ON TABLE public.resume_sections  TO authenticated, service_role;
GRANT ALL ON TABLE public.resume_entries   TO authenticated, service_role;

GRANT SELECT ON TABLE public.profiles        TO anon;
GRANT SELECT ON TABLE public.resumes         TO anon;
GRANT SELECT ON TABLE public.resume_sections TO anon;
GRANT SELECT ON TABLE public.resume_entries  TO anon;
