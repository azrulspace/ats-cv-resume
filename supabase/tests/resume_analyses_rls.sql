-- =============================================================================
-- Ordalincv v1.3.4: saved analysis reports (resume_analyses) RLS test
--
-- WHERE   : STAGING ONLY (or a local rehearsal database), after the v1.3.4 migration.
-- WHAT    : Creates two throw-away users inside a transaction and checks that a
--           user can save, read and delete only their own reports, can't link
--           another user's resume, can't change a saved report, can't save the
--           same request twice, and that anon sees nothing.
-- RESULT  : NOTICE "PASS: all resume_analyses checks". Any failure stops with an error.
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
  ('00000000-0000-4000-8000-0000000000c1', 'analysis.a@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000d2', 'analysis.b@example.test', '{}');
INSERT INTO public.profiles (id, email) VALUES
  ('00000000-0000-4000-8000-0000000000c1', 'analysis.a@example.test'),
  ('00000000-0000-4000-8000-0000000000d2', 'analysis.b@example.test')
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.resumes (id, user_id, title) VALUES
  ('00000000-0000-4000-8000-00000000aaa1', '00000000-0000-4000-8000-0000000000c1', 'A resume'),
  ('00000000-0000-4000-8000-00000000bbb2', '00000000-0000-4000-8000-0000000000d2', 'B resume');

-- Act as user A.
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;

DO $$
DECLARE n int; rid uuid;
BEGIN
  INSERT INTO public.resume_analyses (request_id, resume_id, source_type, source_label, language, rubric_version, prompt_version, model, overall_score, coverage, category_scores, report)
  VALUES ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000aaa1', 'resume', 'A resume', 'en', 'rubric-v1', 'analysis-v1', 'test-model', 72, 90, '[]', '{}')
  RETURNING id INTO rid;
  IF rid IS NULL THEN RAISE EXCEPTION 'FAIL A1 save own report'; END IF;

  BEGIN
    INSERT INTO public.resume_analyses (request_id, source_type, language, rubric_version, prompt_version, model, coverage, category_scores, report)
    VALUES ('10000000-0000-4000-8000-000000000001', 'upload', 'en', 'r', 'p', 'm', 0, '[]', '{}');
    RAISE EXCEPTION 'FAIL A2 same request saved twice';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO public.resume_analyses (request_id, resume_id, source_type, language, rubric_version, prompt_version, model, coverage, category_scores, report)
    VALUES ('10000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-00000000bbb2', 'resume', 'en', 'r', 'p', 'm', 0, '[]', '{}');
    RAISE EXCEPTION 'FAIL A3 linked another user''s resume';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    INSERT INTO public.resume_analyses (user_id, request_id, source_type, language, rubric_version, prompt_version, model, coverage, category_scores, report)
    VALUES ('00000000-0000-4000-8000-0000000000d2', '10000000-0000-4000-8000-000000000003', 'upload', 'en', 'r', 'p', 'm', 0, '[]', '{}');
    RAISE EXCEPTION 'FAIL A4 saved a report for another user';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    INSERT INTO public.resume_analyses (request_id, source_type, language, rubric_version, prompt_version, model, overall_score, coverage, category_scores, report)
    VALUES ('10000000-0000-4000-8000-000000000004', 'upload', 'en', 'r', 'p', 'm', 140, 0, '[]', '{}');
    RAISE EXCEPTION 'FAIL A5 score above 100 accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  BEGIN
    UPDATE public.resume_analyses SET overall_score = 100 WHERE id = rid;
    RAISE EXCEPTION 'FAIL A6 a saved report was changed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;

-- User B: sees and deletes nothing of A's.
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000d2","role":"authenticated"}', true);
DO $$
DECLARE n int;
BEGIN
  SELECT COUNT(*) INTO n FROM public.resume_analyses;
  IF n <> 0 THEN RAISE EXCEPTION 'FAIL B1 another user''s report is visible'; END IF;
  DELETE FROM public.resume_analyses;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION 'FAIL B2 deleted another user''s report'; END IF;
END $$;

-- anon: nothing.
RESET ROLE;
SET LOCAL ROLE anon;
DO $$
BEGIN
  PERFORM 1 FROM public.resume_analyses;
  RAISE EXCEPTION 'FAIL C1 anon can read resume_analyses';
EXCEPTION WHEN insufficient_privilege THEN NULL;
END $$;

-- User A again: sees and deletes own report; a deleted resume keeps the report (link cleared).
RESET ROLE;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE n int;
BEGIN
  SELECT COUNT(*) INTO n FROM public.resume_analyses;
  IF n <> 1 THEN RAISE EXCEPTION 'FAIL A7 own report not visible (%)', n; END IF;
  DELETE FROM public.resumes WHERE id = '00000000-0000-4000-8000-00000000aaa1';
  SELECT COUNT(*) INTO n FROM public.resume_analyses WHERE resume_id IS NULL;
  IF n <> 1 THEN RAISE EXCEPTION 'FAIL A8 report should stay with its resume link cleared'; END IF;
  DELETE FROM public.resume_analyses;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN RAISE EXCEPTION 'FAIL A9 delete own report'; END IF;
  RAISE NOTICE 'PASS: all resume_analyses checks';
END $$;

ROLLBACK;
