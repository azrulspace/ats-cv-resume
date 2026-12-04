-- =============================================================================
-- ResumeATS — Staging seed data (synthetic, fictional)
--
-- WHERE   : STAGING ONLY, after the baseline migration.
-- BEFORE  : 1. Sign in once to the staging app (Preview URL) with your Google
--              account. That creates your staging user and profile.
--           2. In the staging dashboard: Authentication → Users → Add user →
--              "Create new user": email rls.other@example.test, any long
--              random password, "Auto confirm user" ON. This fictional user
--              never signs in; it only owns data you must NOT be able to see.
--           3. Replace YOUR_STAGING_GOOGLE_EMAIL below with the Google address
--              you used in step 1.
-- HOW     : SQL Editor → paste the whole file → Run. One transaction.
-- RE-RUN  : Safe. Seed resumes that already exist are skipped, never changed.
-- GUARD   : Aborts unless the database contains ONLY these two users, so it
--           can't run against production (which has real users).
-- CREATES :
--   Your user
--     "F1 Seed - Ordering"            Work Experience: A, B, C, E (delete me)
--     "F1 Seed - Duplicate positions" Work Experience: P and Q both at position 0
--   rls.other@example.test
--     "RLS Other User - Private"      must never be visible to you
-- =============================================================================

BEGIN;

CREATE FUNCTION pg_temp.seed_resume(p_user uuid, p_title text)
RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE
  v_resume uuid;
  v_section uuid;
  d record;
BEGIN
  SELECT id INTO v_resume FROM public.resumes WHERE user_id = p_user AND title = p_title;
  IF v_resume IS NOT NULL THEN
    RAISE NOTICE 'Skipped "%": already exists', p_title;
    RETURN NULL;
  END IF;

  INSERT INTO public.resumes (user_id, title, font) VALUES (p_user, p_title, 'arial')
  RETURNING id INTO v_resume;

  -- Same default sections and empty singleton entries the app creates (DEFAULT_SECTIONS).
  FOR d IN SELECT * FROM (VALUES
      ('personal_info', 'Personal Information', 0),
      ('summary',       'Professional Summary', 1),
      ('experience',    'Work Experience',      2),
      ('education',     'Education',            3),
      ('projects',      'Projects',             4),
      ('skills',        'Skills',               5)) AS t(section_type, title, position)
  LOOP
    INSERT INTO public.resume_sections (resume_id, section_type, title, position, is_visible)
    VALUES (v_resume, d.section_type, d.title, d.position, true)
    RETURNING id INTO v_section;

    IF d.section_type = 'personal_info' THEN
      INSERT INTO public.resume_entries (section_id, entry_type, position, content) VALUES (v_section, 'personal_info', 0,
        jsonb_build_object('full_name', 'Alex Tester', 'professional_title', 'QA Engineer (fictional)',
          'email', 'alex.tester@example.com', 'phone', '+1 555 0100', 'city', 'Springfield', 'country', 'Testland',
          'linkedin_url', '', 'portfolio_url', '', 'github_url', '', 'other_links', '[]'::jsonb));
    ELSIF d.section_type = 'summary' THEN
      INSERT INTO public.resume_entries (section_id, entry_type, position, content) VALUES (v_section, 'summary', 0,
        jsonb_build_object('summary', 'Fictional resume used only for staging tests.', 'highlights', '[]'::jsonb));
    ELSIF d.section_type = 'skills' THEN
      INSERT INTO public.resume_entries (section_id, entry_type, position, content) VALUES (v_section, 'skills', 0,
        jsonb_build_object('categories', '[]'::jsonb));
    END IF;
  END LOOP;

  RETURN v_resume;
END $$;

CREATE FUNCTION pg_temp.seed_experience(p_resume uuid, p_title text, p_position int, p_age interval)
RETURNS void LANGUAGE sql AS $$
  INSERT INTO public.resume_entries (section_id, entry_type, position, created_at, updated_at, content)
  SELECT s.id, 'experience', p_position, now() - p_age, now() - p_age,
         jsonb_build_object('job_title', p_title, 'company', 'Example Corp (fictional)', 'employment_type', 'Full-time',
           'location', 'Springfield', 'start_month', 'January', 'start_year', '2024', 'end_month', '', 'end_year', '',
           'is_current', false, 'bullets', jsonb_build_array('Fictional bullet for ' || p_title))
  FROM public.resume_sections s
  WHERE s.resume_id = p_resume AND s.section_type = 'experience';
$$;

DO $$
DECLARE
  v_owner_email text := 'YOUR_STAGING_GOOGLE_EMAIL';   -- ← replace before running
  v_other_email text := 'rls.other@example.test';
  v_owner uuid;
  v_other uuid;
  v_resume uuid;
BEGIN
  IF v_owner_email = 'YOUR_STAGING_GOOGLE_EMAIL' THEN
    RAISE EXCEPTION 'Edit v_owner_email first (the Google address you signed in with on staging).';
  END IF;

  SELECT id INTO v_owner FROM auth.users WHERE lower(email) = lower(v_owner_email);
  SELECT id INTO v_other FROM auth.users WHERE lower(email) = lower(v_other_email);
  IF v_owner IS NULL THEN RAISE EXCEPTION 'No auth user %. Sign in to the staging app once first.', v_owner_email; END IF;
  IF v_other IS NULL THEN RAISE EXCEPTION 'No auth user %. Create it in Authentication → Users first.', v_other_email; END IF;

  -- Guard: this must be a staging database with only the two test users.
  IF EXISTS (SELECT 1 FROM auth.users WHERE id NOT IN (v_owner, v_other)) THEN
    RAISE EXCEPTION 'Seed aborted: found users other than the two staging test users. Is this production?';
  END IF;

  -- Profiles normally come from the sign-up trigger; make sure both exist.
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (v_owner, v_owner_email, 'Staging Owner'), (v_other, v_other_email, 'RLS Other User (fictional)')
  ON CONFLICT (id) DO NOTHING;

  -- Your ordering scenario: A, B, C, E in that order (created oldest first).
  v_resume := pg_temp.seed_resume(v_owner, 'F1 Seed - Ordering');
  IF v_resume IS NOT NULL THEN
    PERFORM pg_temp.seed_experience(v_resume, 'A', 0, interval '4 minutes');
    PERFORM pg_temp.seed_experience(v_resume, 'B', 1, interval '3 minutes');
    PERFORM pg_temp.seed_experience(v_resume, 'C', 2, interval '2 minutes');
    PERFORM pg_temp.seed_experience(v_resume, 'E (delete me)', 3, interval '1 minute');
  END IF;

  -- Mirrors the one real duplicate found in production: same position, different age.
  -- Expected load order: P (older) then Q.
  v_resume := pg_temp.seed_resume(v_owner, 'F1 Seed - Duplicate positions');
  IF v_resume IS NOT NULL THEN
    PERFORM pg_temp.seed_experience(v_resume, 'Q', 0, interval '1 minute');
    PERFORM pg_temp.seed_experience(v_resume, 'P', 0, interval '2 minutes');
  END IF;

  -- Data owned by someone else, for the RLS checks.
  v_resume := pg_temp.seed_resume(v_other, 'RLS Other User - Private');
  IF v_resume IS NOT NULL THEN
    PERFORM pg_temp.seed_experience(v_resume, 'Should never be visible to the owner', 0, interval '1 minute');
  END IF;

  RAISE NOTICE 'Seed complete.';
END $$;

COMMIT;

-- Result: the seed resumes and their Work Experience order (as the app loads it).
SELECT r.title, p.email AS owner, e.position, e.content->>'job_title' AS job_title, e.created_at
FROM public.resumes r
JOIN public.profiles p ON p.id = r.user_id
JOIN public.resume_sections s ON s.resume_id = r.id AND s.section_type = 'experience'
LEFT JOIN public.resume_entries e ON e.section_id = s.id
WHERE r.title LIKE 'F1 Seed%' OR r.title LIKE 'RLS Other%'
ORDER BY r.title, e.position, e.created_at;
