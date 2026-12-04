-- =============================================================================
-- ResumeATS — RLS isolation test
--
-- WHERE   : STAGING ONLY, after staging_seed.sql.
-- WHAT    : Acts as each test user (the same way Supabase's API does, by setting
--           the JWT claims and the "authenticated" role) and checks that neither
--           can read or change the other's resumes, sections or entries, and that
--           the anon role sees nothing.
-- HOW     : Replace YOUR_STAGING_GOOGLE_EMAIL, then SQL Editor → Run.
-- RESULT  : One row "PASS: all RLS isolation checks". Any failure stops with an
--           error naming the check.
-- SAFETY  : Runs inside a transaction that always ends in ROLLBACK, so the test
--           writes (which should all be blocked anyway) are never kept. Also
--           refuses to run if the database has users other than the two test users.
-- =============================================================================

BEGIN;

-- 1. Look up the test data as the database owner and remember the ids.
DO $$
DECLARE
  v_owner_email text := 'YOUR_STAGING_GOOGLE_EMAIL';   -- ← replace before running
  v_owner uuid; v_other uuid;
BEGIN
  IF v_owner_email = 'YOUR_STAGING_GOOGLE_EMAIL' THEN
    RAISE EXCEPTION 'Edit v_owner_email first.';
  END IF;
  SELECT id INTO v_owner FROM auth.users WHERE lower(email) = lower(v_owner_email);
  SELECT id INTO v_other FROM auth.users WHERE lower(email) = 'rls.other@example.test';
  IF v_owner IS NULL OR v_other IS NULL THEN RAISE EXCEPTION 'Test users missing. Run staging_seed.sql first.'; END IF;
  IF EXISTS (SELECT 1 FROM auth.users WHERE id NOT IN (v_owner, v_other)) THEN
    RAISE EXCEPTION 'Aborted: users other than the two staging test users exist. Is this production?';
  END IF;

  PERFORM set_config('rls.owner', v_owner::text, true);
  PERFORM set_config('rls.other', v_other::text, true);
  PERFORM set_config('rls.owner_resume', (SELECT id::text FROM public.resumes WHERE user_id = v_owner AND title = 'F1 Seed - Ordering'), true);
  PERFORM set_config('rls.owner_entry', (
    SELECT e.id::text FROM public.resume_entries e JOIN public.resume_sections s ON s.id = e.section_id
    WHERE s.resume_id = current_setting('rls.owner_resume')::uuid AND e.content->>'job_title' = 'A'), true);
  PERFORM set_config('rls.other_resume', (SELECT id::text FROM public.resumes WHERE user_id = v_other AND title = 'RLS Other User - Private'), true);
  PERFORM set_config('rls.other_section', (
    SELECT id::text FROM public.resume_sections WHERE resume_id = current_setting('rls.other_resume')::uuid AND section_type = 'experience'), true);
  PERFORM set_config('rls.other_entry', (
    SELECT id::text FROM public.resume_entries WHERE section_id = current_setting('rls.other_section')::uuid LIMIT 1), true);

  IF current_setting('rls.owner_entry', true) IS NULL OR current_setting('rls.other_entry', true) IS NULL THEN
    RAISE EXCEPTION 'Seed resumes missing. Run staging_seed.sql first.';
  END IF;
END $$;

-- 2. Act as the owner (signed-in user) and attack the other user's data.
DO $$ BEGIN PERFORM set_config('request.jwt.claims',
  json_build_object('sub', current_setting('rls.owner'), 'role', 'authenticated')::text, true); END $$;
SET LOCAL ROLE authenticated;

DO $$
DECLARE
  n int;
  other_resume  uuid := current_setting('rls.other_resume')::uuid;
  other_section uuid := current_setting('rls.other_section')::uuid;
  other_entry   uuid := current_setting('rls.other_entry')::uuid;
  owner_entry   uuid := current_setting('rls.owner_entry')::uuid;
BEGIN
  -- Sanity: the impersonation works and the owner sees their own data.
  SELECT count(*) INTO n FROM public.resumes WHERE id = current_setting('rls.owner_resume')::uuid;
  IF n <> 1 THEN RAISE EXCEPTION 'FAIL R0: owner cannot see own resume (impersonation not working?)'; END IF;

  -- Reads
  SELECT count(*) INTO n FROM public.resumes WHERE user_id = current_setting('rls.other')::uuid;
  IF n <> 0 THEN RAISE EXCEPTION 'FAIL R1: owner can read the other user''s resumes'; END IF;
  SELECT count(*) INTO n FROM public.resume_sections WHERE resume_id = other_resume;
  IF n <> 0 THEN RAISE EXCEPTION 'FAIL R2: owner can read the other user''s sections'; END IF;
  SELECT count(*) INTO n FROM public.resume_entries WHERE section_id = other_section;
  IF n <> 0 THEN RAISE EXCEPTION 'FAIL R3: owner can read the other user''s entries'; END IF;
  SELECT count(*) INTO n FROM public.profiles WHERE id = current_setting('rls.other')::uuid;
  IF n <> 0 THEN RAISE EXCEPTION 'FAIL R4: owner can read the other user''s profile'; END IF;

  -- Updates and deletes must affect 0 rows
  UPDATE public.resumes SET title = 'hacked' WHERE id = other_resume;
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 0 THEN RAISE EXCEPTION 'FAIL W1: owner updated the other user''s resume'; END IF;
  UPDATE public.resume_entries SET position = 99 WHERE id = other_entry;
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 0 THEN RAISE EXCEPTION 'FAIL W2: owner changed the other user''s entry position'; END IF;
  UPDATE public.resume_sections SET is_visible = false WHERE id = other_section;
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 0 THEN RAISE EXCEPTION 'FAIL W3: owner updated the other user''s section'; END IF;
  DELETE FROM public.resume_entries WHERE id = other_entry;
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 0 THEN RAISE EXCEPTION 'FAIL W4: owner deleted the other user''s entry'; END IF;
  DELETE FROM public.resumes WHERE id = other_resume;
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 0 THEN RAISE EXCEPTION 'FAIL W5: owner deleted the other user''s resume'; END IF;

  -- Inserts into someone else's resume must be rejected
  BEGIN
    INSERT INTO public.resumes (user_id, title) VALUES (current_setting('rls.other')::uuid, 'planted');
    RAISE EXCEPTION 'FAIL I1: owner created a resume for the other user';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    INSERT INTO public.resume_sections (resume_id, section_type, title) VALUES (other_resume, 'custom', 'planted');
    RAISE EXCEPTION 'FAIL I2: owner added a section to the other user''s resume';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    INSERT INTO public.resume_entries (section_id, entry_type, content) VALUES (other_section, 'experience', '{}');
    RAISE EXCEPTION 'FAIL I3: owner added an entry to the other user''s section';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    UPDATE public.resume_entries SET section_id = other_section WHERE id = owner_entry;
    RAISE EXCEPTION 'FAIL I4: owner moved an entry into the other user''s section';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  -- F1: the owner CAN write position on their own entries (what autosave now does)
  UPDATE public.resume_entries SET position = position WHERE id = owner_entry;
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 1 THEN RAISE EXCEPTION 'FAIL F1: owner cannot update own entry position'; END IF;
END $$;

-- 3. Act as the other user: they must not see the owner's data either.
RESET ROLE;
DO $$ BEGIN PERFORM set_config('request.jwt.claims',
  json_build_object('sub', current_setting('rls.other'), 'role', 'authenticated')::text, true); END $$;
SET LOCAL ROLE authenticated;

DO $$
DECLARE n int;
BEGIN
  SELECT count(*) INTO n FROM public.resumes WHERE user_id = current_setting('rls.owner')::uuid;
  IF n <> 0 THEN RAISE EXCEPTION 'FAIL R5: other user can read the owner''s resumes'; END IF;
  UPDATE public.resume_entries SET position = 99 WHERE id = current_setting('rls.owner_entry')::uuid;
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 0 THEN RAISE EXCEPTION 'FAIL W6: other user changed the owner''s entry'; END IF;
END $$;

-- 4. Anonymous (not signed in): sees nothing.
RESET ROLE;
DO $$ BEGIN PERFORM set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true); END $$;
SET LOCAL ROLE anon;

DO $$
DECLARE n int;
BEGIN
  SELECT (SELECT count(*) FROM public.resumes) + (SELECT count(*) FROM public.resume_sections)
       + (SELECT count(*) FROM public.resume_entries) + (SELECT count(*) FROM public.profiles) INTO n;
  IF n <> 0 THEN RAISE EXCEPTION 'FAIL A1: anon can read % rows', n; END IF;
END $$;

RESET ROLE;
ROLLBACK;   -- nothing from this test is kept

-- Only reached if every check above passed (any failure stops the script).
SELECT 'PASS: all RLS isolation checks' AS result;
