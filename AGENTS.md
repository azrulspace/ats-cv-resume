<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# ResumeATS — Agent Guide

Read before changing code. The source of truth for each topic:

| Topic | Document |
|---|---|
| What the product does, UX behavior, scope | [PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md) |
| Architecture, audit findings (F#), risks, phases | [PLANS.md](docs/PLANS.md) |
| Schema, RLS, RPCs, JSONB content, adding section types | [DATA_MODEL.md](docs/DATA_MODEL.md) |
| Test IDs and current pass/fail status | [TEST_CASES.md](docs/TEST_CASES.md) |
| Salary data sources, coverage, refresh | [SALARY_DATA.md](docs/SALARY_DATA.md) |

When a change alters behavior, schema or a test's status, update the matching document in the same commit. User-facing overview and version history: [README.md](README.md) and [CHANGELOG.md](CHANGELOG.md).

## Repository layout

| Path | What lives there |
|---|---|
| `src/app/` | Routes: `(public)` landing and login, `(auth)` dashboard, editor and settings, `api/imports` import pipeline, `auth/callback` |
| `src/components/` | `dashboard/`, `resume/builder` (layout, sidebar, editor), `resume/forms` (one form per section), `resume/dnd`, `resume/preview`, `resume/guidance`, `ui/` (shadcn on Base UI) |
| `src/lib/` | `sections/registry.ts` (Zod schemas), `supabase/` (clients, `resumeApi.ts`), `resumes/create.ts`, `import/` (parsers, reader, AI providers, pipeline), `ai/` (Gemini adapter, quotas), `analysis/` (rubric, report schema), `salary/` (curated benchmarks in `data/`, estimates), `i18n/`, `export/` (PDF, DOCX), `store/` (Zustand) |
| `supabase/` | `migrations/` (schema, applied in order), `functions/import-sweeper`, `seed/`, `tests/`, `introspection/`, `legacy/` (history, never run) |
| `tests/` | `unit/` (Vitest), `e2e/` (Playwright; `authed/` needs a staging test user), `fixtures/` (fictional sample resumes) |
| `docs/` | Product spec, plans, data model, test cases, setup guides |

## Working agreement

- **Approval gate:** don't start a phase in PLANS.md §8 without explicit approval from the owner. Bug fixes the owner asks for are fine.
- **Branches:** work on `feature/*` branched from `staging`; merge into `staging` after checks pass. **Never push, merge or force-push to `main`** without the owner's explicit approval: a push to `main` deploys to production (https://ordalincv.vercel.app). Never delete or rename branches.
- **Versions:** tag `staging` with `v1.2.0-alpha.N` / `-beta.N` / `-rc.N` and `main` with `v1.2.0` (PLANS §8). Record every change in `CHANGELOG.md`.
- **Checks before every merge:** `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, and `npm run test:e2e` (builds into `.next-e2e` against staging; refuses the production project). CI (`.github/workflows/ci.yml`) runs the same.
- **Local `.env.local` must point to staging** before running `npm run dev` or `npm start`. Check the project ref, never the keys.

## Stack rules

- **Next.js 16:** request interception lives in `src/proxy.ts` (not `middleware.ts`). `cacheComponents` is on, so dynamic data in server components needs `await connection()` or a `<Suspense>` boundary. Check `node_modules/next/dist/docs/` before using an API.
- **UI primitives are shadcn on Base UI:** use the `render` prop, not `asChild`. A link that looks like a button is `<LinkButton href="…">` (`components/ui/link-button.tsx`), so it stays a real link (F18).
- **Sign out** must do a full page load (`window.location.assign('/')`), so no previous user's state stays in memory.

## Environments

| Environment | URL | Supabase |
|---|---|---|
| Production | https://ordalincv.vercel.app (`main`) | production project. Read-only for agents |
| Preview | `ordalincv-git-<branch>-azrulspace-7235s-projects.vercel.app` | `ordalincv-staging` |
| Local | http://localhost:3000 | `ordalincv-staging` |

- Test, seed and migrate on **staging only**. Never run anything in `supabase/migrations`, `supabase/seed` or `supabase/tests` against production; the files contain guards, but don't rely on them.
- Never print, log or commit keys, database passwords or connection strings. Use `supabase/introspection/schema_report.sql` (read-only) to compare schemas.
- No production migration without a verified full backup and explicit owner approval (DATABASE_SETUP §5–6).
- New schema changes are new files in `supabase/migrations/`; never edit an applied migration.

Setup and details: [STAGING_SETUP.md](docs/STAGING_SETUP.md), [ENVIRONMENT_CONFIGURATION.md](docs/ENVIRONMENT_CONFIGURATION.md), [DATABASE_SETUP.md](docs/DATABASE_SETUP.md).

## Data rules

- The app never uses the service-role (admin) key: every request runs as the signed-in user, so RLS enforces ownership (F2). `tests/unit/no-admin-key.test.ts` fails if it comes back.
- Browser-side resume reads and writes go through `src/lib/supabase/resumeApi.ts`; components never query tables directly (the only direct call is the import file upload to Storage in `ImportResume.tsx`).
- Treat "0 rows affected" as an error: under RLS it means "not yours" or "not found".
- Entry `content` is JSONB validated by the section's Zod schema in `src/lib/sections/registry.ts`. Don't add fields without updating it.
- New resumes (from scratch, duplicate, import) are created with `createResumeWithSections()` (one transaction, RPC `create_resume_with_sections`).
- Import: original files live only in the private `resume-imports` bucket and are deleted (and the deletion verified) when the job ends; never store them with the resume. Resume content never goes to logs, and never to an AI provider without the user's consent checkbox.

## Product rules

- The app UI and the generated resume are separate design systems (PRODUCT_SPEC §2). The resume document has no icons, colors, tables, columns or images.
- Preview, PDF and DOCX must show the same visible sections in the same order with the same titles.
- Personal Information is always first and always visible.
- The resume paper (`.resume-paper`: preview pages, thumbnails) stays white with dark text in every app theme. Never let theme tokens, `color-scheme: dark`, filters or blend modes reach it; exports never read the theme. `tests/e2e/authed/theme.spec.ts` guards this.
- App UI uses the semantic tokens in `src/app/globals.css` (`background`, `foreground`, `muted-foreground`, `border`, `success`, `warning`, `destructive`, `status`, …), not fixed palette colors, so both themes work.

## Auth configuration (outside the code)

Supabase Site URL must be `https://ordalincv.vercel.app` with `/auth/callback` on the redirect allow-list. If Site URL points at another domain, Google login lands on the wrong domain and users must sign in twice.
