# ResumeATS — Environment Configuration

> Last updated: 2026-12-09
> Related: [STAGING_SETUP.md](STAGING_SETUP.md) · [DATABASE_SETUP.md](DATABASE_SETUP.md)

No secret values belong in this file, in the repo, in chat or in issue trackers. Values are entered only in the Vercel dashboard, the Supabase dashboard, Google Cloud Console and the local `.env.local` (ignored by git through `.env*`).

## 1. Variables the app reads

A template with every name and placeholder (no values) is in [`.env.example`](../.env.example).

Checked against the code on 2026-12-04: `grep process.env src`.

| Variable | Read by | Public? | Value type in production |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Browser client, server client, `proxy.ts`, auth callback | Yes (inlined into browser JS at **build** time) | `https://<ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser client, server client, `proxy.ts`, auth callback | Yes (inlined at build time) | **Publishable** key (`sb_publishable_…`) |
| `SUPABASE_SERVICE_ROLE_KEY` | **No longer read by the app** from Phase 2 (`feature/1.2-safe-data-layer`). Production still uses it until that change reaches `main`; remove it from Vercel only after that. | **No, server secret** | **Secret** key (`sb_secret_…`); bypasses RLS |

The names stay as they are. The name "ANON_KEY" now holds a publishable key, and "SERVICE_ROLE_KEY" holds a secret key. Both work with the installed `@supabase/supabase-js` 2.120 and `@supabase/ssr` 0.12, so no code change is needed. Staging uses the **same key types** as production for parity.


### AI variables (since 1.3.2, server only, read in `src/lib/ai/config.ts`)

| Variable | Purpose | Public? | Default / value |
|---|---|---|---|
| `GEMINI_API_KEY` | Google Gemini Developer API key: AI reading and OCR at import (only with the user's consent), AI analysis (1.3.4) | **No, server secret** | none. Without it every AI feature is off and import uses the rule-based reader; scanned PDFs are refused with a clear message |
| `GEMINI_PAID_TIER` | `true` once billing is on for the Gemini project | No | unset = free tier. The free-tier terms forbid personal data, so **AI stays off in production** (`VERCEL_ENV=production`) unless this is `true`; elsewhere it runs in *test mode* (sample CVs only; from 1.4.0 no notice is shown to users, so testers must use sample CVs) |
| `GEMINI_MODEL` | Model id | No | `gemini-3.5-flash-lite` |
| `GEMINI_FALLBACK_MODEL` | Model used when the main model stays overloaded (503) or out of quota (429) after one retry; `none` turns it off | No | `gemini-3.5-flash` |
| `GEMINI_THINKING_LEVEL` | `MINIMAL`, `LOW`, `MEDIUM` or `HIGH` | No | model default |
| `AI_FEATURES_ENABLED` | `false` switches every AI feature off (kill switch) | No | on |
| `AI_IMPORT_MONTHLY_LIMIT` | Successful AI imports per user per calendar month (UTC) | No | `5` |
| `AI_ANALYSIS_MONTHLY_LIMIT` | Successful AI analyses per user per month | No | `3` |
| `AI_USER_DAILY_ATTEMPTS` | AI attempts (any outcome) per user per day | No | `10` |
| `AI_GLOBAL_DAILY_LIMIT` | AI calls per day for the whole app (cost cap) | No | `200` |
| `GEMINI_PRICE_INPUT_PER_M`, `GEMINI_PRICE_OUTPUT_PER_M` | USD per 1M tokens, for the cost estimate stored in `ai_usage` | No | `0.30`, `2.50` (published paid prices, checked 2026-12-09) |

`ANTHROPIC_API_KEY` is no longer read (1.3.2 replaced Claude with Gemini). Remove it from Vercel after 1.3.2 reaches production.

Google OAuth credentials live in Supabase, not in the app. The import sweeper (Supabase Edge Function) uses the service-role key that Supabase gives Edge Functions automatically; it is never stored in Vercel or the app.

## 2. Target scope matrix

| Variable | Production | Preview | Development |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | production URL (unchanged) | **staging** URL | **staging** URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | production publishable key (unchanged) | **staging** publishable key | **staging** publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | production secret key (unchanged), Sensitive | **staging** secret key, Sensitive | **staging** secret key |
| `GEMINI_API_KEY` | added at release, Sensitive (needs `GEMINI_PAID_TIER=true` to be used) | key for staging tests, Sensitive | optional, in `.env.local` |
| `GEMINI_PAID_TIER` | `true` only after billing is approved | unset (test mode) | unset (test mode) |

Rules:

- Production entries keep their **values**. Only their environment checkboxes change: Production only.
- Preview must **never** have a production value. The safe failure mode is a Preview with no Supabase variables at all: it shows an error page and can't touch any data.
- Mark both secret-key entries as **Sensitive** in Vercel (write-only after saving).

## 3. Vercel steps

Vercel → project **ordalincv** → Settings → Environment Variables.

**A. Record the current state first** (no changes yet). For each of the three variables, note which boxes are ticked: Production, Preview, Development. Also note whether any entry is limited to a specific Git branch.

**B. Narrow the production entries.** For each of the three variables:

1. Open the entry → Edit.
2. **Don't touch the value.**
3. Untick **Preview** and **Development**, leave **Production** ticked, then Save.

This doesn't redeploy production, and production keeps working.

**C. Add the staging entries.** For each variable, click **Add New**:

1. Use the same name, and the staging value from the staging Supabase dashboard → Project Settings → API Keys / Data API.
2. Tick **Preview** and **Development** only (all Preview branches), and tick **Sensitive** for `SUPABASE_SERVICE_ROLE_KEY`.
3. Save.

**D. Rebuild the preview.** Environment variables are fixed into a deployment when it's built, so **existing preview deployments keep whatever they were built with**, possibly production values. Go to Deployments → the latest `fix/f1-entry-order` deployment → ⋯ → **Redeploy**, untick "Use existing Build Cache", then Redeploy.

**Don't sign in on any preview built before step D.**

**E. Check the result.** Back in Environment Variables, each name should appear twice: one entry for Production, one for Preview + Development. No entry should have both Production and Preview ticked.

**Rollback:** delete the three Preview/Development entries. Preview then has no Supabase access, which is the safe failure. Production isn't affected by any step here.

## 4. Local development

`npm run dev` reads `.env.local`. **That file currently holds production values, including the secret key.** Recommended:

1. Replace the three values in `.env.local` with the staging values (edit the file yourself; don't paste values into chat).
2. Keep the production secret key only in Vercel and your password manager, not on disk.
3. Add `http://localhost:3000/**` to the staging redirect URLs (STAGING_SETUP Part 4) so Google sign-in works locally against staging.

After this, local runs can never write to production by accident.

**Which address to use:** `http://localhost:3000`. `127.0.0.1` and the "Network" IP also load (`allowedDevOrigins` in `next.config.ts`), but Google sign-in only returns to addresses on the staging redirect list, which has `localhost`.

## 5. How to tell which database a deployment uses

Without revealing any key:

- On the deployment's `/login` page, click **Continue with Google** and watch the address bar. It passes through `https://<ref>.supabase.co/auth/v1/authorize…`. The ref must be `<STAGING_REF>` on Preview and localhost, and `bkwqokhkftonodszqsoy` only on https://ordalincv.vercel.app.
- After signing in on Preview, the user must appear in **staging** → Authentication → Users and must **not** gain a new "last sign in" time in production.
