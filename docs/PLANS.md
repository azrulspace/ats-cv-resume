# ResumeATS — Architecture & Implementation Plan

> Last updated: 2026-12-04 · Status: **V1.0 live · V1.2.0 approved, Phase 1 (Foundation) in progress on `feature/1.2-foundation`** · Plan: §8
> Related: [PRODUCT_SPEC.md](PRODUCT_SPEC.md) · [DATA_MODEL.md](DATA_MODEL.md) · [TEST_CASES.md](TEST_CASES.md) · [AGENTS.md](../AGENTS.md)

No phase starts until the owner approves it. The V1.2.0 plan in §8 is the active plan; it absorbs the V1.1 phases in §7.

---

## 1. Repository audit (2026-12-04)

### Stack

| Area | Choice | Version |
|---|---|---|
| Framework | Next.js App Router, Turbopack, `cacheComponents` + `partialPrefetching` on | 16.5.0 |
| UI runtime | React | 19.3.1 |
| Language | TypeScript (strict) | 5.9 |
| Styling | Tailwind CSS v4, shadcn/ui on **Base UI** (`render` prop, not `asChild`) | 4.3.3 |
| State | Zustand (one global store) | 5.1 |
| Drag and drop | @dnd-kit core + sortable | 6.3 / 10.0 |
| Auth + DB | Supabase (`@supabase/ssr`, `@supabase/supabase-js`) | 0.12 / 2.120 |
| PDF | @react-pdf/renderer (built-in Helvetica / Times only) | 4.9 |
| DOCX | docx + file-saver | 9.16 |
| Hosting | Vercel; `main` auto-deploys to https://ordalincv.vercel.app | |

Request interception uses `src/proxy.ts` (Next 16's replacement for `middleware.ts`).

### Supabase status

Production is configured and live. URL, publishable key and secret key (stored under the names `NEXT_PUBLIC_SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY`) are in `.env.local` and Vercel. The schema from `supabase/legacy/supabase-migration.sql` + `supabase-grants-fix.sql` was applied by hand, the Google provider is on, and the Site URL and redirect allow-list point to the production domain plus localhost. There's no generated-types script (`src/types/database.ts` was hand-maintained).

**Staging (2026-12-04, being set up by the owner):** a separate project `ordalincv-staging` for Vercel Preview and local development. Version-controlled SQL now lives in `supabase/`: baseline migration, synthetic seed, RLS isolation test, read-only schema report. Production policies, triggers, indexes and grants are still unverified against the baseline until the schema reports are compared. See [STAGING_SETUP.md](STAGING_SETUP.md), [ENVIRONMENT_CONFIGURATION.md](ENVIRONMENT_CONFIGURATION.md) and [DATABASE_SETUP.md](DATABASE_SETUP.md).

### Reusable pieces

- `components/ui/*`: 19 shadcn primitives (button, dialog, sheet, dropdown, select, tabs, tooltip, …)
- `components/layout/AppNav`
- `components/resume/builder/EntryCard`: sortable, collapsible card shell used by every multi-entry form
- `lib/resumeHelpers`: `getVisibleSections`, `formatDateRange`, `calculateCompletion`
- `lib/fonts`: font catalog with CSS stacks and PDF mapping
- `hooks/useAtsValidation`

### Dependency hygiene

| Package | Status |
|---|---|
| `zod`, `react-hook-form`, `@hookform/resolvers` | Installed, **unused**. Keep zod (V1.1 uses it); drop RHF unless forms move to it |
| `cn` (npm) | **Used** by several `components/ui/*` files (`import { cn } from "cn"`), alongside `@/lib/utils` `cn()`. Keep; unify in Phase G |
| `shadcn` | CLI; move to devDependencies |
| `eslint@10` vs `eslint-config-next` plugins (peer ≤9) | Peer warnings on every install; pin eslint 9 until the plugins support 10 |
| `node_modules/.bin/eslint` | Broken shim locally; run `node node_modules/eslint/bin/eslint.js` |

**Missing:** `server-only`, `@dnd-kit/modifiers`, a test stack (Vitest, Testing Library, Playwright), Supabase CLI, font files for PDF embedding.

---

## 2. Architecture

### 2.1 Current

```
Browser                                         Server (Vercel)                 Supabase
───────                                         ───────────────                 ────────
Landing/Login (static)
Dashboard client ── server actions ───────────▶ actions.ts (service role!) ───▶ Postgres (RLS bypassed)
Builder
  Zustand store (whole Resume)
  ├─ forms → store.updateEntry
  ├─ preview  ← store (HTML, one tall page)
  ├─ export   ← store (react-pdf / docx, in-browser)
  └─ useAutosave: on any change, 800 ms →
       UPDATE every section + every entry ─────────────────────────────────▶ Postgres (RLS, anon key + JWT)
edit page.tsx (server) ── 1+1+N queries ──────▶ initial Resume
proxy.ts: refresh session, gate /dashboard /resume /settings
```

### 2.2 Target (V1.1)

```
Builder
  ResumeStoreProvider (store created per resume, initialized synchronously)
  ├─ Section registry (lib/sections/*) ── one definition per type: schema, Form, toBlocks, rules
  ├─ Forms ──▶ store mutations ──▶ dirty set {resume fields, section ids, entry ids}
  ├─ Document model: toDocument(resume) → DocumentBlock[]      (pure, unit-tested)
  │     ├─ HTML preview renderer (+ measured page-break markers)
  │     ├─ PDF renderer  (lazy import, embedded fonts)
  │     └─ DOCX renderer (lazy import)
  └─ Save queue: debounce 800 ms · one request in flight · coalesce · retry with backoff
        └─▶ rpc save_resume_patch(id, revision, patch)  ──▶ one transaction, revision check
Structural ops ──▶ rpc reorder_* / create_resume / duplicate_resume, or single-row table calls
All DB access uses the user's JWT under RLS. No service-role key at runtime.
```

### 2.3 Key decisions

| Decision | Choice | Why |
|---|---|---|
| Source of truth while editing | Client store, persisted by a patch queue | Instant preview; a server round-trip per keystroke is too slow |
| Write path | Postgres RPC functions, `SECURITY INVOKER` | Atomic multi-row writes and RLS still enforced |
| Concurrency | `resumes.revision` optimistic lock | Detects a second tab or device instead of silently overwriting |
| Section extensibility | Registry + JSONB + Zod | New type = one file + one constraint value |
| Preview vs export | One `DocumentBlock[]` model, three renderers | Preview, PDF and DOCX can't drift on content or order |
| PDF engine | Keep @react-pdf, embed TTF fonts | Text-based, selectable, ATS-safe, runs in the browser (no server cost) |
| Export location | Client-side, lazy-loaded | Keeps ~1 MB of PDF/DOCX code out of the builder's first load |
| Drag and drop | dnd-kit, one `DndContext` per list | Lists aren't nested in one context; avoids collision bugs |
| Forms | Controlled inputs → store (keep); Zod for parse/validate | RHF adds a second state copy that must be synced with the store |

### 2.4 Component hierarchy (target)

```
app/
  layout.tsx                         fonts, TooltipProvider, Toaster
  (public)/page.tsx                  Landing
  (public)/login/page.tsx            Login
  auth/callback/route.ts             OAuth exchange (validates `next`)
  (auth)/layout.tsx                  session gate
  (auth)/dashboard/page.tsx          → DashboardClient
  (auth)/settings/page.tsx           → SettingsClient
  (auth)/resume/[id]/edit/page.tsx   → ResumeStoreProvider → ResumeBuilder

components/resume/builder/
  ResumeBuilder        layout switch (desktop panels / mobile tabs)
  BuilderNav           back, title, SaveStatus, font/page, ExportMenu
  SectionSidebar       sortable SectionNavItem list, AddSectionSheet
  SectionPicker        mobile replacement for the sidebar
  EditorPanel          CompletionCard, AtsChecks, SectionHeader (rename/delete), registry Form
  EntryList            generic sortable list of EntryCard for 'many' sections
  EntryCard            drag handle, label, collapse, delete (undo)
components/resume/preview/
  ResumePreview        zoom, page size, page-break markers
  HtmlDocument         renders DocumentBlock[]
lib/
  sections/registry.ts, sections/<type>.ts
  document/toDocument.ts, document/blocks.ts
  export/pdf.tsx, export/docx.ts   (dynamic import only)
  save/saveQueue.ts
  supabase/{client,server}.ts, supabase/resumeRepo.ts
```

---

## 3. Audit findings

| ID | Severity | Finding | Where |
|---|---|---|---|
| F1 | **High: data loss**, **fixed 2026-12-04 (hotfix)** | Entry reorder changed the store only. Autosave wrote `content` but never `position`, so entry order reset on reload. Also, a new entry used `entries.length` as its position, which reuses a number after a delete. Fix: autosave writes `position`; new entries use max+1; loads tie-break on `created_at`. | `useAutosave.ts`, `resumeApi.saveEntry`, `*Form.handleAdd` |
| F2 | High: security | Create, duplicate, rename and delete use the **service-role key**. Ownership depends on manual `.eq('user_id')`. | `dashboard/actions.ts`, `lib/supabase/admin.ts` (no `server-only` guard) |
| F3 | High: integrity, **fixed in 1.2.0** (`create_resume_with_sections`, one transaction) | Create and duplicate are 10–100 separate inserts without a transaction. | same |
| F4 | Medium, **fixed in 1.2.0** (autosave v2: changed rows only, one save at a time, retry, flush on hide) | Autosave sends 2 + S + E UPDATE requests (every section and entry) on **every** change. Overlapping saves can land out of order; nothing is flushed on tab close; no retry. | `useAutosave.ts` |
| F5 | Medium | `resumes.updated_at` isn't touched by edits, so the dashboard order and "last edited" time are wrong. | DB / API |
| F6 | Medium | No way to delete or rename a section. Only one custom section is allowed. Entry delete is instant with no confirmation or undo. | `AddSectionSheet`, `EntryCard` |
| F7 | Medium, **fixed in 1.2.0** (route removed) | `GET /resume/new` creates a resume as a side effect (prefetch or crawler can create data). | `resume/new/page.tsx` |
| F8 | Medium | The PDF uses Helvetica or Times even when the preview shows Calibri, Arial or Georgia. Built-in PDF fonts can't encode non-Latin-1 characters (e.g. "ł", "ğ", CJK). | `lib/fonts.ts`, `pdfExport.tsx` |
| F9 | Medium | The preview is one tall page with no page-break markers. The PDF has no break rules, so headings can be orphaned and entries split. **Preview part fixed (1.2.0):** the preview is split into real A4/Letter sheets with a page count, using the PDF's sizes; **PDF part fixed (1.2.2 Layout Refinement):** headings stay with their first entry, entry headers with their first bullet, bullets never split, last two bullets kept together. | `ResumePreview`, `pdfExport.tsx` |
| F10 | Low | `@react-pdf` and `docx` are statically imported into the builder bundle. | `BuilderNav.tsx` |
| F11 | Low | Drag and drop has no keyboard or touch sensor and no activation distance. | `SectionSidebar`, forms |
| F12 | Low | The global store isn't reset between resumes. On open, the previous resume renders for one frame, and autosave can fire for it. | `ResumeBuilder.tsx` |
| F13 | Low, **fixed in 1.2.0** (`safeNextPath`) | `/auth/callback` concatenates `next` without validation (`?next=@evil.com` makes `https://host@evil.com`, an open redirect). | `auth/callback/route.ts` |
| F14 | Low, **fixed (1.2.0)** | The editor load ran 1 + 1 + N queries; the load logic and `getEmptyContent` were duplicated. Now one nested query (`resume_sections` with `resume_entries`), one load path, defaults from the section registry. | `edit/page.tsx` |
| F15 | Low, **fixed (1.2.0)** | The mobile Edit tab squeezed the 224 px sidebar beside the form. Now a phone layout: full-width editor, section switcher with Previous/Next, Sections sheet, bottom bar, Document settings sheet, touch-sized controls. | `ResumeBuilder.tsx`, `BuilderNav.tsx` |
| F16 | Low, **fixed in Phase 1** | ESLint reported 6 errors and 7 warnings (set-state-in-effect, a component created during render, unused code). Now 0. | login, dashboard, builder nav, certifications form |
| F17 | Info, **mostly fixed in Phase 1** | No automated tests or CI. Now: Vitest unit tests, Playwright browser tests against staging, GitHub Actions CI. Remaining: README is still the template; Supabase CLI not linked. | |
| F19 | Low, **fixed in 1.2.0** (one layout mounted, `useMediaQuery`) | The builder renders the whole editor twice (desktop and mobile layouts, one hidden by CSS), so forms and drag contexts exist twice in the page. | `ResumeBuilder.tsx` |
| F18 | Low (accessibility), **fixed in 1.2.0** (`LinkButton`) | Button-styled links (`<Button render={<Link/>} nativeButton={false}>`) expose `role="button"`, so screen readers announce navigation links as buttons. | landing page, `AppNav`, `BuilderNav` |

---

## 4. Technical risk assessment

| Risk | Why it's hard | Recommendation |
|---|---|---|
| **Complex drag and drop** | Click-to-select and drag share the same row; touch scroll vs drag | `PointerSensor {distance: 5}`, `TouchSensor {delay: 200, tolerance: 5}`, `KeyboardSensor` + `sortableKeyboardCoordinates`; `restrictToVerticalAxis` + `restrictToParentElement`; drag only from the handle; `DragOverlay` for a stable ghost |
| **Nested sortables** | Skill categories sit inside an entry card, which sits inside a sortable list | Never nest lists in one `DndContext`: one context per list (sections, entries, categories), with ids prefixed by list (`entry:<id>`, `cat:<id>`). The inner handle stops propagation. Persist each list through its own RPC. |
| **PDF pagination** | react-pdf flows text itself; the HTML preview doesn't know where pages break | Break rules in the PDF: `wrap={false}` on each entry header group; `minPresenceAhead` on section headings; bullets may split between lines. Preview: measure rendered block heights against the page content height and draw dashed break lines, labelled "approximate". An optional "Exact preview" renders the real PDF into an `<iframe>` on demand. Golden tests: snapshot the page count and text order for 1-, 2- and 3-page fixtures. |
| **DOCX consistency** | Word, Google Docs and LibreOffice treat tabs, spacing and fonts differently | Define named paragraph styles (`Name`, `SectionHeading`, `EntryHeader`, `Body`, `Bullet`) once; right-align dates with a right tab stop at the content width (not a table); use real numbering for bullets; set the document's default font to the chosen font; use `ExternalHyperlink` for links. Manually check in Word, Google Docs and LibreOffice for each release (TEST_CASES W-series). |
| **Autosave race conditions** | Fast typing plus slow network gives overlapping saves; two tabs; tab close mid-debounce; delete racing an update | Save queue: a single in-flight request; changes made meanwhile merge into the next patch; `revision` check makes conflicts explicit; `pagehide`/`visibilitychange` flush with `keepalive`; `beforeunload` prompt only while dirty; skip patches for entities deleted locally; exponential backoff (1 s, 2 s, 4 s, max 30 s) and an "Error · Retry" state. |
| **Supabase RLS** | Hidden 0-row results instead of errors; policy performance; the service-role key hides policy bugs | Remove the service role so policies are actually exercised. Write a policy test suite (pgTAP or SQL scripts in CI) with two users trying to cross-read and cross-write each table. Treat "update affected 0 rows" as an error in the repo layer. Use the `(select auth.uid())` form. |
| **Responsive editor** | Three panels don't fit below ~1100 px; forms are long on phones | ≥ 1280: three panels. 768–1279: two panels with the preview as a toggleable side sheet. < 768: tabs, a section picker dropdown instead of the sidebar, a sticky "Add entry" button, inputs ≥ 16 px (prevents iOS zoom). Test at 375, 768, 1024 and 1440. |
| **Session and OAuth domain** | The Vercel project alias vs the production domain broke login before | Keep the Supabase Site URL set to the production domain; document it in AGENTS.md; add a preview-domain wildcard only if preview logins are needed. |

---

## 5. Required environment variables

| Name | Where | Scope | Notes |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Vercel: production value for Production; **staging** value for Preview + Development. `.env.local`: staging | Public | Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | same split | Public | Publishable key; safe only because of RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | same split, marked Sensitive | **Server secret** | Secret key, used today by `dashboard/actions.ts`. **Remove from runtime after Phase B**; keep only for CI or admin scripts |

Preview must never receive production values. Full matrix and steps: [ENVIRONMENT_CONFIGURATION.md](ENVIRONMENT_CONFIGURATION.md).

Configured outside the app:

- **Supabase → Auth → URL Configuration:** Site URL `https://ordalincv.vercel.app`; redirects `https://ordalincv.vercel.app/auth/callback`, `http://localhost:3000/auth/callback`
- **Supabase → Auth → Providers → Google:** client ID and secret from Google Cloud
- **Google Cloud → OAuth client:** authorized redirect URI `https://<project>.supabase.co/auth/v1/callback`

## 6. Third-party integrations

| Service | Use | Failure impact |
|---|---|---|
| Supabase Auth (Google provider) | Sign-in, sessions | Nobody can sign in |
| Supabase Postgres | All persistence | Editing works locally but can't save (offline state) |
| Google Cloud OAuth | Identity provider | Sign-in fails |
| Vercel | Hosting, CI deploy from `main` | Site down |
| Google Fonts via `next/font` (Geist) | App UI font, self-hosted at build | None at runtime |

---

## 7. Development phases (V1.1)

Each phase ends with a green build, lint, tests and a production deploy. The phases are ordered by risk to user data first.

| Phase | Goal | Contents | Fixes |
|---|---|---|---|
| **A. Safety net** | Make change safe | Prerequisite: staging project live and baseline verified against production (STAGING_SETUP); Supabase CLI linked to **staging only**, adopting `supabase/migrations/20261204000000_baseline_v1_0.sql`; generated DB types script; Vitest + Testing Library; Playwright with the seeded test users against staging; GitHub Actions running lint, typecheck, unit and e2e; fix the eslint peer pin and F16 | F17, F16 |
| **B. Data layer** | Correct and secure persistence | V1.1 migration (DATA_MODEL §5); RPCs; `resumeRepo.ts` as the only DB access module; switch dashboard actions to RPC; delete `admin.ts` and the service-role usage; single-query load; validate callback `next`; remove `/resume/new`; RLS test suite | F2, F3, F5, F7, F13, F14, D1–D10 |
| **C. Section registry** | One definition per section type | `lib/sections/*` with Zod schemas, defaults, labels and rules; generic `EntryList`; forms read from the registry; parse content on load | F14, groundwork for F6 |
| **D. Autosave v2** | No lost or overwritten work | Save queue, dirty tracking, revision conflicts, flush on hide, retry, offline, status states; reorder through RPC with rollback; per-resume store provider | **F1**, F4, F12 |
| **E. Builder UX** | Complete editing model | Section rename and delete with undo; multiple custom sections; entry delete with undo; keyboard and touch DnD; per-section completion dots; mobile section picker; tablet layout | F6, F11, F15 |
| **F. Document parity** | Preview = PDF = DOCX | `toDocument` block model; embedded fonts (Carlito, Arimo, Tinos, Gelasio, all OFL/Apache licensed, served from `/public/fonts`); PDF break rules; preview break markers; DOCX styles; lazy-loaded exporters; golden-file tests | F8, F9, F10 |
| **G. Polish** | Release quality | Accessibility pass (focus order, labels, contrast), error boundaries, empty and loading states, README, dependency cleanup, performance check (builder JS budget) | — |

**Hotfix option:** F1 (entry order lost) can ship on its own before Phase A as a small change: save `position` for reordered entries. That would also need approval.

### Estimated size

A ≈ 1 day · B ≈ 2 days · C ≈ 1.5 days · D ≈ 2 days · E ≈ 2 days · F ≈ 2.5 days · G ≈ 1 day.

---

## 8. Version 1.2.0 plan (approved 2026-12-04)

**Scope:** resume import (PDF/DOCX, OCR for scanned PDFs, AI-assisted extraction, temporary file storage), three-level drag and drop (sections, entries, bullets), writing guidance for Summary and Work Experience. Architecture and decisions are in the 1.2.0 audit (summary below).

### Approved decisions

| # | Decision |
|---|---|
| D1 | OCR: Claude reads scanned PDFs directly, behind an `OcrProvider` adapter (self-hosted Tesseract can be added later) |
| D2 | Extraction provider: Claude (`claude-opus-5-5`), server-side only, structured output validated with Zod. Safeguards: consent checkbox before upload, updated privacy text, no resume content in logs, Anthropic data-retention terms checked before launch |
| D3 | Writing-guidance examples: drafted by the agent, approved by the owner |
| D4 | Phase order as below |
| D5 | Limits: 10 MB, 10 pages, PDF/DOCX only; original files kept at most 1 hour |
| D6 | Sweeper runs as a scheduled job in Supabase; processing steps kept short; Vercel limits tested in Phase 5 |
| D7 | `ordalincv.com` custom domain is out of scope for 1.2.0 |

### Branch and release flow

`feature/*` (from `staging`) → pull request → `staging` (Vercel Preview, staging Supabase; tags `v1.2.0-alpha.N` → `-beta.N` → `-rc.N`) → owner approval → `main` (production; tag `v1.2.0`). Nothing reaches `main` without the owner's approval.

| Tag | Reached when |
|---|---|
| `v1.2.0-alpha.N` | After each completed phase 1–4 merges into `staging` |
| `v1.2.0-beta.N` | Import works end to end on staging (phases 5–7) |
| `v1.2.0-rc.N` | Phase 8: extraction quality targets met, all P0 tests green |
| `v1.2.0` | Merged to `main` after a verified production backup and owner approval |

### Phases

| # | Phase | Contents | Status |
|---|---|---|---|
| 0 | Close F1 | Tests ST1–ST4 on staging; merge `staging` → `main` with approval | ✅ verified on staging · ⏳ production merge awaiting approval |
| 1 | Foundation | Vitest, Playwright (against staging, refuses production), CI, `CHANGELOG.md`, ESLint 9, lint to zero (F16) | 🔄 in progress (`feature/1.2-foundation`) |
| 2 | Safe data layer | Section registry + Zod schemas, transactional resume creation, no service-role key in user requests (V1.1 B/C) | ✅ code done (`feature/1.2-import-guidance-autosave`): F2 admin key removed; section registry with Zod (`src/lib/sections/registry.ts`); create and duplicate in one transaction (RPC `create_resume_with_sections`, F3); anon/authenticated TRUNCATE/TRIGGER/REFERENCES revoked; callback `next` validated (F13); `/resume/new` removed (F7). ⏳ migration `20261205000000` on staging, then e2e |
| 3 | Three-level drag and drop | Shared `SortableList` (pointer, touch, keyboard), stable bullet IDs (storage stays `string[]`), personal info locked first, autosave v2 (V1.1 D, part of E), F18 | ✅ part 1 (`v1.2.0-alpha.1`) + part 2: autosave v2 (only changed rows, one save at a time, retries, Retry button, flush on hide/close, leave warning, 0 rows = failure), F18, F19. ⏳ real-phone touch check |
| 4 | Writing guidance | Accessible popovers; formulas and beginner examples; read-only, never inserted | ✅ code done: "Writing tips" dialog beside Professional Summary (5-part formula) and in Work Experience (PRAQ), detailed + concise fresh-graduate examples, never inserted. ⏳ owner approval of example wording (D3) |
| 5 | Import infrastructure | `import_jobs` table, private bucket, signed uploads, validation, status UI, cleanup + sweeper, placeholder extractor | ✅ code done: `import_jobs` + RLS, private bucket `resume-imports` (10 MB, PDF/DOCX, per-user folders), browser uploads straight to storage (no 4.5 MB Vercel body limit), magic-byte/size/page checks, step-by-step processing with real status (`/api/imports`), deletion verified after success and failure, own-job sweep, scheduled sweeper (`supabase/functions/import-sweeper`), 10 imports/hour. ⏳ migration + sweeper deploy on staging |
| 6 | Extraction | PDF/DOCX parsers, Claude adapter, normalization, grounding check, section mapping, review mode | ✅ code done: `unpdf` (line rebuild from positions) and `mammoth` parsers, rule-based extractor (English + Indonesian headings) as the always-available half of the hybrid, Claude adapter (`claude-opus-5-5`, structured output validated with Zod) only with consent, normalization, grounding check (values not in the file are removed), mapping to existing sections, review banner. ⏳ `ANTHROPIC_API_KEY` on staging; quality check on real resumes (Phase 8) |
| 7 | OCR | Scanned-page detection, OCR adapter | ✅ code done: scanned detection (< 40 letters/digits per page), `OcrProvider` adapter (Claude reads the PDF), only with consent. ⏳ live test with `ANTHROPIC_API_KEY` |
| 8 | Release | Quality targets, failure cases, docs; production migration after a verified backup and approval | ⏳ |

After 1.2.0: remaining V1.1 items (PDF fonts and page breaks, F8–F10; accessibility polish).

## 9. Version 1.2.2 plan (design refresh, 2026-12-06)

Source: `docs/version 1.2.2/` (owner package). Most of its scope (import, OCR/AI behind consent, three-level drag and drop, writing tips, autosave) shipped in 1.2.0, so 1.2.2 covers the visual refresh and the remaining gaps.

| Part | Scope | Status |
|---|---|---|
| 1 | Design tokens, Light/Dark/System theme, pre-paint script, `.resume-paper` exception | ✅ `feature/1.2.2-design-refresh` |
| 2 | App shell: logo and rebrand, theme switch in navs and Settings, status colors as tokens, thumbnails as paper | ✅ |
| 3 | Landing page and original illustrations (copy adjusted to shipped behavior) | ✅ |
| 4 | Import dialog: Try again, Remove; honest deletion wording | ✅ |
| 5 | Audit: checks, contrast, keyboard, unused code, docs | ✅ · ⏳ owner test on localhost, then staging |

Decisions and open items for the owner:
- **Skills** from the package (`vercel-labs/agent-skills`, `anthropics/skills`) were not installed: the package requires reviewing each skill's source and the owner's approval first. The work followed the package documents directly.
- **No new dependencies**: the theme uses a small in-house hook (no theme library); illustrations are inline SVG.
- **Wording**: the app keeps "resume" in the editor; the landing page uses "CV" as in the approved copy.
- **Scheduled sweeper** not deployed on staging or production, so no "within 1 hour" promise is shown.
- **Terms and Privacy pages** are needed before linking them; none are linked now.

## 10. Versions 1.3.2 → 1.4.0 plan (AI roadmap, 2026-12-09)

Source: `docs/ordalincv-v1.3.2-to-v1.4.0/` (owner package, approved for execution on 2026-12-09). Audit: `AUDIT-REPORT.md`; live progress: `EXECUTION-STATUS.md`; final verdict: `FINAL-RELEASE-REPORT.md` (same folder). Branch `feature/1.4.0-ai-roadmap` → `staging`; nothing goes to `main` without approval.

| Version | Scope | Status |
|---|---|---|
| 1.3.2 | Gemini provider (server only, schema-validated), AI usage ledger and quotas, review step before saving, rule-based reader fixes, synthetic corpus and eval | ✅ code done · ⏳ migration on staging, `GEMINI_API_KEY`, paid-tier decision |
| 1.3.3 | English and Indonesian UI (English default), locale preference | ✅ code done · ⏳ migration on staging |
| 1.3.4 | AI resume analysis: 8-category weighted rubric (scores computed in code), report history, PDF | ✅ code done · ⏳ migration on staging, live Gemini run |
| 1.3.5 | Salary insights from traceable public sources, dated currency conversion, career positioning | ✅ code done (no migration) · ⏳ live career guidance |
| 1.4.0 | QA, security, performance and migration review, docs, final release report | ✅ done · release blockers in `FINAL-RELEASE-REPORT.md`; setup in [RELEASE_1.4.0.md](RELEASE_1.4.0.md) |

Decisions:
- **G1 Provider:** Google Gemini Developer API, default model `gemini-3.5-flash-lite` (stable, lowest cost), configurable. Replaces Claude for import (D1, D2 above).
- **G2 Free tier:** the unpaid-tier terms (effective 2026-03-23) forbid personal information and allow human review, and EEA/UK/CH users may only be served through paid services. So AI is off in production until billing is approved (`GEMINI_PAID_TIER=true`); the free tier runs only as test mode on staging and locally with synthetic CVs.
- **G3 Quotas without the service-role key:** a SECURITY DEFINER ledger (`reserve_ai_usage` / `finish_ai_usage`) with a per-user advisory lock; the server uses AI output only after the success is committed.
- **G4 Limits:** upload limits stay 10 MB and 10 pages (already promised in the product); AI input is capped at 40,000 characters.
