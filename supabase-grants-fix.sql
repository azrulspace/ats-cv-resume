-- Run this in your Supabase SQL editor (Dashboard → SQL Editor → New query)
-- This fixes "permission denied for table" errors by granting the authenticated
-- role access to all tables. These grants are safe — RLS policies still enforce
-- per-user row access on top of them.

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT ALL ON TABLE public.profiles         TO authenticated, service_role;
GRANT ALL ON TABLE public.resumes          TO authenticated, service_role;
GRANT ALL ON TABLE public.resume_sections  TO authenticated, service_role;
GRANT ALL ON TABLE public.resume_entries   TO authenticated, service_role;

GRANT SELECT ON TABLE public.profiles        TO anon;
GRANT SELECT ON TABLE public.resumes         TO anon;
GRANT SELECT ON TABLE public.resume_sections TO anon;
GRANT SELECT ON TABLE public.resume_entries  TO anon;
