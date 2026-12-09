# Release 1.4.0: setup, policies and deployment checklist

Version 1.4.0 consolidates 1.3.2–1.3.5:
- Gemini AI foundation and import review;
- English and Indonesian;
- AI resume analysis;
- salary and career insights.

What changed in each version: [CHANGELOG.md](../CHANGELOG.md). Release verdict and test evidence: `docs/ordalincv-v1.3.2-to-v1.4.0/FINAL-RELEASE-REPORT.md` (owner package).

## 1. Database migrations

Three new files, all **additive and idempotent** (safe to run twice). Rollback statements are in each file's header. All three were rehearsed on a local Postgres with a Supabase stand-in on 2026-12-09:
- they apply in order and a second time;
- they roll back;
- they apply again after the rollback;
- `ai_usage_quota.sql` and `resume_analyses_rls.sql` pass after each step.

| # | File | Adds | Rollback (loses the new data) |
|---|---|---|---|
| 1 | `supabase/migrations/20261209000000_v1_3_2_ai_usage_and_import_review.sql` | `ai_usage` ledger (RLS: read own rows; no direct writes), `reserve_ai_usage` / `finish_ai_usage` (SECURITY DEFINER, bound to `auth.uid()`), import status `review` (the CHECK is widened, never narrowed) | Drop both functions and `ai_usage`; restore the old `import_jobs` status CHECK after making sure no row is in `review` |
| 2 | `supabase/migrations/20261210000000_v1_3_3_locale_preferences.sql` | `profiles.locale` (nullable, `en`/`id`), `resumes.language` (default `en`) | Drop both columns |
| 3 | `supabase/migrations/20261211000000_v1_3_4_resume_analyses.sql` | `resume_analyses` (RLS: read, insert and delete own rows; insert checks resume ownership; no update; nothing for `anon`), indexes on `(user_id, created_at)` and `resume_id` | Drop the table |

1.3.5 and 1.4.0 need no migration. The app works before the migrations run: the AI features say they aren't set up, the language is remembered only on the device, and import skips the review step.

**Staging:** run 1 → 2 → 3 in the staging SQL Editor, then `supabase/tests/ai_usage_quota.sql`, `supabase/tests/resume_analyses_rls.sql` (each ends with a `PASS` notice) and `supabase/tests/rls_isolation.sql` (edit the email first).

**Production:** only with a verified full backup ([DATABASE_SETUP.md §6](DATABASE_SETUP.md)) and explicit owner approval for each file. Before a rollback, export `ai_usage` and `resume_analyses` if their data must be kept.

## 2. Environment variables (names only)

Template: [.env.example](../.env.example). Full reference: [ENVIRONMENT_CONFIGURATION.md](ENVIRONMENT_CONFIGURATION.md).

| Variable | Production | Preview (staging) | Local |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | production project | staging project | staging project |
| `GEMINI_API_KEY` | only if AI is approved (Sensitive) | test key (Sensitive) | optional |
| `GEMINI_PAID_TIER` | `true` only after billing is enabled | unset (test mode) | unset |
| `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL`, `GEMINI_THINKING_LEVEL` | optional | optional | optional |
| `AI_FEATURES_ENABLED` | `false` to switch all AI off | optional | optional |
| `AI_IMPORT_MONTHLY_LIMIT`, `AI_ANALYSIS_MONTHLY_LIMIT`, `AI_USER_DAILY_ATTEMPTS`, `AI_GLOBAL_DAILY_LIMIT` | optional (defaults below) | optional | optional |
| `GEMINI_PRICE_INPUT_PER_M`, `GEMINI_PRICE_OUTPUT_PER_M` | optional (cost estimate only) | optional | optional |
| `SUPABASE_SERVICE_ROLE_KEY` | not read by the app; remove from Vercel once this release is on `main` | not read | not read |

## 3. AI provider configuration

- **Provider:** Google Gemini Developer API through `@google/genai`, server only (`import 'server-only'`). The key never reaches the browser: every build is grepped for the key name, the SDK and the prompts.
- **Model:** `gemini-3.5-flash-lite` by default (`GEMINI_MODEL` overrides it). Fallback `gemini-3.5-flash` (`GEMINI_FALLBACK_MODEL`, `none` = off) when the main model stays overloaded or out of quota. Structured JSON output, validated again with Zod.
- **Limits per call:**
  - import extraction: 90 s timeout, 16,000 output tokens;
  - OCR: 90 s, 16,000 tokens;
  - analysis: 120 s, 16,000 tokens.

  Inputs are capped at 40,000 characters (import) and 30,000 characters (analysis).
- **Failures:** for rate limits (429) and server errors (5xx), one retry on the main model, then up to two tries on the fallback model (at most 4 attempts; no retry for timeouts or bad requests). On 2026-12-09 the main model answered "high demand" (503) to every request for a while, and the fallback answered 3 of 3. Fallback calls are slower (about 20–90 s for an analysis). An analysis has a 270 s budget for all attempts (the route allows 300 s): a timed-out attempt is retried while at least 45 s are left. The prompt asks for shorter lists to keep answers fast and their cost is estimated with the main model's prices (`ai_usage.model` shows which model answered). Timeouts, safety blocks, truncated or invalid output end the request with a clear message. Failed calls are recorded but never charged to the user.
- **Switches:**
  - `AI_FEATURES_ENABLED=false` turns every AI feature off (kill switch for an outage or quota exhaustion);
  - without `GEMINI_API_KEY`, AI is off;
  - in production AI stays off unless `GEMINI_PAID_TIER=true`, because the free-tier terms forbid personal data.
- **Logs:** feature, model, status, latency and token counts only. Never CV text, prompts, outputs or the key.

## 4. Quota policy

| Limit | Default | Enforced |
|---|---|---|
| Successful AI imports per user per calendar month (UTC) | 5 | In the database (`reserve_ai_usage`, advisory lock per user) |
| Successful AI analyses per user per month | 3 | Same |
| AI attempts of any outcome per user per day | 10 | Same |
| AI calls per day for the whole app | 200 | Same |
| AI tasks at a time per user | 1 (an unfinished reservation stops blocking after 10 minutes) | Same |
| Imports per user per hour (with or without AI) | 10 | Import pipeline |

- Only successes count against the monthly limits.
- A repeated request (same import job or analysis request id) never reserves twice.
- AI output is used only after its success is committed to the ledger.
- The client can't change any of this: the ledger has no insert, update or delete grant for users.

## 5. Privacy and data handling

| Data | Where it goes | How long |
|---|---|---|
| Uploaded file (import or analysis) | Private `resume-imports` bucket, under the user's own folder | Deleted, and the deletion verified, when the job ends (import) or before the AI call (analysis). The `import-sweeper` function removes leftovers |
| CV text sent to Gemini | Only with the user's consent checkbox, for that request | Not stored by Ordalincv. Google's retention depends on the tier: the paid tier is required for real users |
| Resumes | `resumes`, `resume_sections`, `resume_entries` (RLS: owner only) | Until the user deletes them or their account |
| Analysis reports | `resume_analyses` (RLS: owner only). No raw CV text, only short evidence quotes | Until the user deletes the report or their account |
| AI usage ledger | `ai_usage` (RLS: read own rows). Feature, status, model, token counts, cost estimate; no content | Kept for cost tracking; deleted with the account |
| Salary inputs | Not sent anywhere; estimates are computed in the browser and not stored | – |
| Language preference | `profiles.locale` and a device cookie | Until changed |

- Account deletion cascades to every table above.
- The app never uses the service-role key; every query runs as the signed-in user.

## 6. Security notes (1.4.0 review)

- Security headers on every response: `X-Content-Type-Options`, `X-Frame-Options: DENY`, CSP `frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`, `Referrer-Policy`, `Permissions-Policy`. `X-Powered-By` is removed. A full script CSP is not set yet (the inline theme and locale scripts would need nonces).
- Uploads are checked on the server by content (magic bytes), size and page count, not only by name.
- API errors return fixed codes and messages, never stack traces.
- `npm audit`: 0 vulnerabilities (dev tooling moved to vitest 5).
- No secrets in the working tree or in the git history (pattern scan on 2026-12-09); test CVs are synthetic.

## 7. Known limitations

- **AI is not verified live:** the AI features (AI import, OCR, analysis, career guidance) are tested with fakes only until a `GEMINI_API_KEY` is configured.
- **AI is off in production** until billing is enabled (`GEMINI_PAID_TIER=true`).
- **Salary coverage:**
  - Indonesia: broad occupation groups and averages only.
  - Abroad: the US and UK nationally only.
  - Not covered: experience-level splits and contractor rates. See [SALARY_DATA.md](SALARY_DATA.md).
- **Report PDF fonts:** the report PDF uses Helvetica; characters outside Western European text are replaced.
- **Indonesian copy** was written without a native-speaker review.
- **Sign-out has no automated test:** it signs out every session of the user (global scope), which would break the parallel signed-in tests. Check it by hand.
- **No full script CSP** (see §6).
- **Production has no verified full backup yet** ([DATABASE_SETUP.md §6](DATABASE_SETUP.md)).

## 8. Deployment checklist

**Staging (`feature/1.4.0-ai-roadmap` → `staging`)**
1. `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e` pass locally (they do on 2026-12-09) and in CI.
2. Run the three migrations and the SQL tests on staging (§1).
3. Add `GEMINI_API_KEY` to `.env.local` and to Vercel Preview (Sensitive); leave `GEMINI_PAID_TIER` unset.
4. Re-run `npm run test:e2e` (the review-step and saved-report tests stop skipping), `E2E_AI=1 npm run test:e2e` for OCR, and `npm run eval:import` on the synthetic corpus.
5. Run one analysis on a synthetic CV on the Preview URL. Check:
   - report;
   - career positioning;
   - PDF;
   - deletion;
   - quota count.
6. Merge to `staging` and tag `v1.4.0-rc.1`.

**Production (`staging` → `main`, owner approval required)**
1. Verified full production backup (DATABASE_SETUP §6).
2. Owner approval for each migration; run 1 → 2 → 3 on production; run `supabase/introspection/schema_report.sql` (read-only) to compare with staging.
3. Decide on AI: either enable Gemini billing and set `GEMINI_API_KEY` + `GEMINI_PAID_TIER=true` (Production, Sensitive), or leave AI off (the app works without it).
4. Merge to `main`, tag `v1.4.0`. Smoke-test production:
   - landing in both languages;
   - sign-in;
   - dashboard;
   - edit and export;
   - salary page;
   - analysis page (form or "not available").
5. Remove `SUPABASE_SERVICE_ROLE_KEY` from Vercel Production once the release is live.

## 9. Rollback

- **App:** Vercel → Deployments → promote the previous production deployment (instant). The 1.4.0 code works with or without the migrations, and the previous code ignores the new tables and columns, so an app rollback needs no database change.
- **Database:** only if a migration itself causes harm. Roll back in reverse order (3 → 2 → 1) with the statements in each file's header, after exporting `resume_analyses` and `ai_usage` if their data must be kept.
- **AI only:** set `AI_FEATURES_ENABLED=false` and redeploy; everything else keeps working.
