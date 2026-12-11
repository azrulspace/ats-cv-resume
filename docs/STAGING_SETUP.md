# ResumeATS — Staging Setup Guide

> Last updated: 2026-12-04 · Owner performs every step; nothing here is automated.
> Related: [ENVIRONMENT_CONFIGURATION.md](ENVIRONMENT_CONFIGURATION.md) · [DATABASE_SETUP.md](DATABASE_SETUP.md) · [TEST_CASES.md](TEST_CASES.md)

**Goal:** Vercel Preview deployments and local development use a separate Supabase project (`ordalincv-staging`), so the F1 fix and all future changes can be tested without touching production.

## What stays untouched

| Production item | Changed by this guide? |
|---|---|
| Production Supabase project (data, schema, auth settings) | **No** |
| Production Google OAuth client | **No** |
| Production Vercel variable **values** | **No** (only their Preview/Development checkboxes are unticked, Part 5) |
| `main` branch, production deployment | **No** |

Placeholders used below:

- `<STAGING_REF>`: the staging project's ref, shown in its URL `https://<STAGING_REF>.supabase.co`.
- `<PREVIEW_HOST>`: `ordalincv-git-fix-f1-entry-order-azrulspace-7235s-projects.vercel.app`.

---

## Part 1 — Create the Supabase project

1. **Find the production region first:** open the production project → Project Settings → General → note the **Region**. Also note the Postgres version under Settings → Infrastructure.
2. Supabase Dashboard → **New project**, then fill in:

   | Field | Value |
   |---|---|
   | Organization | Same as production (keeps billing and ownership with you) |
   | Name | `ordalincv-staging` |
   | Database password | **Generate**, then save it in your password manager. You need it only for `pg_dump`/`psql` later. |
   | Region | **Same as production** |
   | Plan | Free is enough. Note: free projects pause after about a week without activity (restore from the dashboard), and an organization gets 2 free active projects. |
   | Security options | Keep **Data API** enabled. The "automatic exposure" choice doesn't matter, because the baseline grants access explicitly. |

3. Wait until the project is healthy, then note `<STAGING_REF>`.

## Part 2 — Build the schema

In the **staging** project only, and check the project name in the top bar first:

1. SQL Editor → New query → paste all of `supabase/migrations/20261204000000_baseline_v1_0.sql` → **Run**. Expect "Success. No rows returned".
2. New query → paste `supabase/introspection/schema_report.sql` → Run → **Export → CSV**, and save it as `schema-staging.csv`.
3. In the **production** project, run the same `schema_report.sql`. It's read-only and reads no rows. Export it as `schema-production.csv`.
4. Send me both CSVs, or compare them yourself (DATABASE_SETUP §4). They contain object definitions only, no user data.

## Part 3 — Google OAuth client for staging

Use a **new OAuth client**, so the production client is never edited.

1. Google Cloud Console → the project that holds the production OAuth client → APIs & Services → **Credentials** → Create credentials → **OAuth client ID**.
2. Fill in:
   - Application type: **Web application**
   - Name: `ResumeATS Staging`
   - Authorized redirect URIs: `https://<STAGING_REF>.supabase.co/auth/v1/callback`
   - Authorized JavaScript origins: none needed
3. Create, then copy the client ID and secret **straight into Part 4**, not into chat or a file.
4. **Consent screen:** it's shared by every client in the Google Cloud project, so **don't change it.**
   - If its publishing status is *In production*, nothing else is needed.
   - If it's *Testing*, only listed test users can sign in. Check that your Google account is already on the list; adding a test user changes a production-shared setting, so treat that as your decision.
   - For full isolation instead, create the client in a separate Google Cloud project with its own consent screen.

Why a Google change is needed at all: Google only redirects to URIs listed on the client, and the staging Supabase callback is a new URI.

## Part 4 — Staging authentication settings

Staging project → Authentication:

1. **Sign In / Providers → Google:** enable it, paste the staging client ID and secret, then Save.
2. **URL Configuration:**

   | Setting | Value | Why |
   |---|---|---|
   | Site URL | `http://localhost:3000` | Fallback when a redirect isn't allowed. Pointing it at localhost means a misconfiguration can never send anyone to the production site. |
   | Redirect URLs | `https://ordalincv-*-azrulspace-7235s-projects.vercel.app/**` | Every Preview: branch URLs (`ordalincv-git-<branch>-…`) and per-deployment URLs (`ordalincv-<hash>-…`) |
   | | `http://localhost:3000/**` | Local development |

   The app asks Supabase to return to `<current site>/auth/callback` (`login/page.tsx`). Supabase honors that only if it matches this list, so users return to the same Preview they started from.

3. Leave everything else at its defaults. Email sign-up can stay enabled; the app has no email login, and the fictional test user is created by an admin.

**Production auth settings:** unchanged. If you added `https://<PREVIEW_HOST>/auth/callback` to **production's** Redirect URLs earlier, remove it once Preview uses staging, so a Preview can never complete a login against production. That's a production change, so do it only if you approve it.

## Part 5 — Vercel environment variables

Follow [ENVIRONMENT_CONFIGURATION.md §3](ENVIRONMENT_CONFIGURATION.md) steps A–E. In short:

1. Record the current boxes for the three variables.
2. Narrow the production entries to Production only, without editing the values.
3. Add the same three names with **staging** values for Preview + Development, and mark the secret key Sensitive.
4. **Redeploy** the latest `fix/f1-entry-order` deployment without build cache.

The existing preview (`4rUBFxeGDdESeG2szFU7cWawoK19`) was built before this, **may contain production credentials**, and must not be used.

## Part 6 — Prove Preview is isolated (before entering any data)

1. Open `https://<PREVIEW_HOST>/login` (signed in to Vercel, because previews are protected).
2. Click **Continue with Google** and watch the address bar. It must show `https://<STAGING_REF>.supabase.co/auth/v1/authorize`.
   - **If it shows `bkwqokhkftonodszqsoy`, stop:** that's production. Recheck Part 5.
3. Finish sign-in. **Pass:** you land on `https://<PREVIEW_HOST>/dashboard` with an **empty** dashboard (no production resumes).
4. Staging → Authentication → Users shows your account. Production → Authentication → Users: your "Last signed in" didn't change.

## Part 7 — Test users and seed data

1. Staging → Authentication → Users → **Add user → Create new user**:
   - Email: `rls.other@example.test`
   - Password: a long random one (never used)
   - **Auto confirm user:** on
2. SQL Editor → paste `supabase/seed/staging_seed.sql`, replace `YOUR_STAGING_GOOGLE_EMAIL` with the Google address from Part 6, then Run.
   - Expect a table with **F1 Seed - Ordering** (A, B, C, E), **F1 Seed - Duplicate positions** (P, Q) and **RLS Other User - Private**.
3. SQL Editor → paste `supabase/tests/rls_isolation.sql`, replace the email, then Run.
   - Expect one row: **PASS: all RLS isolation checks**.

## Part 8 — F1 verification on staging

Use `https://<PREVIEW_HOST>`. After each change, wait until the header shows **Saved**: allow at least 1 second, because the reorder is saved about 0.8 s after the drop (known limitation, PLANS F4).

### 8.1 Manual scenario (resume "F1 Test - Temporary")

| # | Action | Expected |
|---|---|---|
| 1 | Dashboard → Create resume; rename it `F1 Test - Temporary` | Opens the editor |
| 2 | Work Experience: add 3 entries with job titles `A`, `B`, `C` | Order A, B, C |
| 3 | Drag **C** above **A**; wait for Saved | Order C, A, B |
| 4 | Reload | **C, A, B** |
| 5 | Change `A` to `A2`; wait for Saved; reload | **C, A2, B** |
| 6 | Delete `B`; add an entry titled `D`; wait for Saved; reload | **C, A2, D** |
| 7 | Sign out; sign in again on the Preview; open the resume | **C, A2, D** |

### 8.2 Seeded scenarios

| # | Action | Expected |
|---|---|---|
| 8 | Open **F1 Seed - Ordering** | A, B, C, E (delete me) |
| 9 | Drag **E** to the top; Saved; reload | E, A, B, C |
| 10 | Delete **E**; add `F`; Saved; reload | A, B, C, F |
| 11 | Open **F1 Seed - Duplicate positions**; reload 3 times | Always **P, Q** (stable; P is older) |
| 12 | Drag **Q** above **P**; Saved; reload | Q, P |

### 8.3 Database confirmation (staging SQL Editor, read-only)

```sql
SELECT r.title, e.position, e.content->>'job_title' AS job_title
FROM resumes r
JOIN resume_sections s ON s.resume_id = r.id AND s.section_type = 'experience'
JOIN resume_entries e ON e.section_id = s.id
WHERE r.title IN ('F1 Test - Temporary', 'F1 Seed - Ordering', 'F1 Seed - Duplicate positions')
ORDER BY r.title, e.position, e.created_at;
```

Expected:

- **F1 Test - Temporary:** C 0, A2 1, D 2
- **F1 Seed - Ordering:** A 1, B 2, C 3, F 4. Position 0 belonged to the deleted E; gaps are fine, and only the order matters.
- **F1 Seed - Duplicate positions:** Q 0, P 1, with no duplicate positions left

### 8.4 Ownership in the app

1. Staging SQL Editor: `SELECT id FROM resumes WHERE title = 'RLS Other User - Private';`
2. On the Preview, open `https://<PREVIEW_HOST>/resume/<that id>/edit`. **Expected:** redirected to `/dashboard`, and the resume never appears.
3. Run `supabase/tests/rls_isolation.sql` again. **Expected:** PASS.

**Report back:** the result of each numbered step (pass or what you saw), the Part 6 address-bar check, and the two schema CSVs. When everything passes, I'll prepare the merge to `main`, but only after you approve it.

## Part 9 — Reset and cleanup

- **Reset staging data:** delete the test resumes in the app, or rerun the seed (it only adds what's missing).
- **Rebuild staging from scratch:** create a new staging project and repeat Parts 1–7. Don't drop tables by hand.
- **Undo the Vercel change:** delete the three Preview/Development entries (ENVIRONMENT_CONFIGURATION §3 rollback).

## Part 10 — Version 1.2.0: import, transactional create (staging)

### 10.1 Migration (required before testing 1.2.0)

1. Supabase → project **ordalincv-staging** → **SQL Editor** → **New query**.
2. Paste all of `supabase/migrations/20261205000000_v1_2_import_and_safe_create.sql` → **Run**. Expect "Success. No rows returned".
3. Check: **Storage** shows a bucket `resume-imports` marked **Private**; **Table Editor** shows `import_jobs`.

The file is idempotent (safe to run twice) and adds objects only. Without it, Create New Resume and Import fail on 1.2.0 code.

### 10.2 Scheduled sweeper (deletes leftover original files)

1. Supabase → **Edge Functions** → **Deploy a new function** → **Via Editor**.
2. Name: `import-sweeper`. Replace the code with `supabase/functions/import-sweeper/index.ts` → **Deploy function**.
3. Supabase → **Integrations** → **Cron** (enable it if asked) → **Create job**: name `import-sweeper`, schedule `*/10 * * * *` (every 10 minutes), type **Supabase Edge Function**, method POST, function `import-sweeper` → **Create**.
4. Check after 10 minutes: **Edge Functions → import-sweeper → Logs** shows a line like `{"timedOut":0,"deleted":0,...}`.

Even without the sweeper, each user's next import deletes their own leftover files; the sweeper covers users who never come back.

### 10.3 AI reading and OCR (optional)

Import works without AI (rule-based reading; scanned PDFs refused). To test AI reading and OCR with Google Gemini:

1. Create a key at aistudio.google.com → **Get API key** (free tier is fine for staging).
2. Local: add `GEMINI_API_KEY=<key>` to `.env.local` (never commit it), restart `npm run dev`.
3. Preview: Vercel → Settings → Environment Variables → `GEMINI_API_KEY`, **Preview** only, **Sensitive** → redeploy `staging`.
4. Browser test with AI: `E2E_AI=1 npm run test:e2e -- --project=signed-in` (with the key in `.env.local`).
5. Accuracy check on the synthetic corpus: `npm run eval:import` (uses the key from `.env.local`, costs a few cents at most).

**Free tier = test mode.** Google's unpaid-tier terms say not to send personal information and allow human review of inputs. Use only the synthetic CVs in `tests/fixtures/import` while `GEMINI_PAID_TIER` is unset. Production keeps AI off until billing is enabled and `GEMINI_PAID_TIER=true` is set (owner decision).

The staging database also needs migration `20261209000000_v1_3_2_ai_usage_and_import_review.sql` (SQL Editor → paste → Run). Without it import still works but skips the review step and AI quotas (AI calls are refused).
