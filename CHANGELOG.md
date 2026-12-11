# Changelog

All notable changes to ResumeATS (ordalincv) are recorded here.
Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow [Semantic Versioning](https://semver.org/).

**Release flow:** `feature/*` → `staging` (tagged `vX.Y.Z-alpha.N`, `-beta.N`, `-rc.N`, tested on the staging Supabase project) → approval → `main` (tagged `vX.Y.Z`, deployed to production).

## [Unreleased]

## [1.4.1] — 2026-12-11 (production) — Resume improvement workflow

**Released to production on 2026-12-11** together with 1.3.2–1.4.0, which had only been on staging. Before the release the owner took a full production backup (verified by restoring it) and applied migrations `20261209000000` to `20261212000000`. Uploaded files are never stored: they are read into the Resume Builder and deleted. New helper scripts: `scripts/db/backup-production.sh`, `scripts/db/copy-release-sql.sh`. In production the AI features stay off until `GEMINI_API_KEY` and `GEMINI_PAID_TIER=true` are set; uploads are then read with the rule-based reader.

Turns the analysis report into a workflow connected to the Resume Library and the Resume Builder. Needs one new, additive migration: `supabase/migrations/20261212000000_v1_4_1_analysis_versions.sql` (the app also works without it, minus version tracking). Prompt `analysis-v4.1-2026-12-10`, report schema v4. Details: [docs/DATA_MODEL.md](docs/DATA_MODEL.md), [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md), [docs/SALARY_DATA.md](docs/SALARY_DATA.md).

### Added
- **Professional Summary assessment** against the Builder's own Writing tips formula (five parts), with quotes from the resume, word/sentence/character counts against the Builder range (computed in code) and a grounded suggested summary.
- **Work experience assessment:** relevance, type and suggested action per role; PRAQ review of every bullet with grounded rewrites; dates and durations from code; improvement plan. **Resume length** from the PDF, Word's saved page count or the builder preview.
- **Career level** (entry to manager) with evidence, confidence, limitations and next level. The salary section is now **Career Level & Market Salary Insights** and starts from the inferred role and level.
- **Singapore (MOM) and Malaysia (DOSM) salary benchmarks**, local and international, with SGD and MYR ECB rates; experience levels Junior and Manager.
- **Analysis page:** Resume Library list with last analysis and "edited since" notes; upload with an explicit **save to Resume Library** choice (no duplicates, original file never kept); **real progress** streamed from the server; retry and recovery.
- **Report versions:** fingerprint of the analyzed text; **Analysis outdated** on the report and in the builder; report history per resume; Analyze again / the latest version.
- **Resume Builder report panel:** latest score, freshness, what to fix first with Go to section, summary review and bullet rewrites with confirmed **Apply** and **Undo**, history, analyze from the builder.
- Report PDF includes the new sections. Shared writing standards module (`src/lib/writing/standards.ts`) used by the summary meter, ATS check and analysis.

### Fixed
- **"Future date" / "typo" remarks about recent dates** (seen in the owner's report: "Correct future dates (2026)…"): dates are now checked in code against today and the result is given to the model; when no date is in the future, such remarks are removed and the report says so. Found again by the live eval before the fix.
- Singapore and Malaysia showed *Insufficient data*: there was no data source for them (by design), now added.

### Completed in 1.4.1 (workflow and recommendations, 2026-12-10)
- **One workflow:** an upload on the Analysis page now always becomes a normal Resume Library item through the existing import pipeline (validated, read with AI when consent is ticked, safe to retry by job id), is selected, and is analyzed like any library resume. If the analysis fails, the resume stays in the library and can be analyzed again without uploading.
- **Report page:** exactly one **Open Editor** button (to the analyzed resume, report panel open); the per-section "Open in the builder" links are gone.
- **Builder report panel ("AI report")** with tabs: Overview, Summary, Experience, Skills, Sections, Salary. Copy with visual feedback for the improved summary, each recommended bullet (or all of them), each skills category (or all); Apply stays separate and needs confirmation.
- **Professional Summary:** statuses Complete / Needs improvement / Missing, and for each incomplete part what is missing, why it matters and how to improve it. Length guide in characters (300–500 recommended; under 250 too short; over 600 too long; 250–299 and 501–600 contextual), shared with the Builder's summary meter and Writing tips.
- **Work Experience (PRAQ):** per role, original vs recommended bullet count, why bullets were merged or cut, and concise recommended bullets with what P, R, A and Q are in each (or "not in your resume yet"). The Writing tips' Q is now "Quantitative / Qualitative Result" in the Builder and the analysis alike.
- **Skills:** categories with skills listed by the candidate, skills shown elsewhere in the resume, and suggested skills to develop (never claimed), ready to copy.
- **Salary:** the standalone Salary page and its menu link are removed (`/salary` redirects to Analysis). Each report has a **Career Level & Salary Snapshot**: detected level, country selector, monthly min–median–max range in local currency from official statistics (single value where only a median or average is published), source and date, disclaimer. No AI salary figures.
- **Upload retries never duplicate a resume:** a retry of the same file continues its import job (or returns the resume that job already created) instead of starting a new one, so a lost response can't leave two copies in the library.
- Report schema v5, prompt `analysis-v5-2026-12-10`. No database migration.

### Changed
- Analysis uses two Gemini calls in parallel (main report; summary and experience), one quota use. About 3,000 extra tokens per analysis (live: ~4 s). `POST /api/analyses` streams progress (`Accept: application/x-ndjson`) and still answers plain JSON otherwise.
- ECB exchange-rate snapshot refreshed (9 Dec 2026).

## [1.4.0] — 2026-12-09 (staging, release candidate) — Consolidation, QA and release readiness

Consolidates 1.3.2–1.3.5. Needs the three migrations listed in [docs/RELEASE_1.4.0.md](docs/RELEASE_1.4.0.md) (none new in 1.4.0). Not released to production: see the release blockers in the final release report.

### Fixed (found by the first live Gemini run)
- **Analysis was rejected by Gemini** ("too many states for serving"): the response schema carried many length, count and range limits. The limits are no longer sent to Gemini (`toGeminiSchema` strips them) and no longer live in the analysis schema; `normalizeAnalysis` already truncates and caps every field, and now also clamps scores to 0 to 100. The prompt asks for short output instead (rule 14, prompt version `analysis-v2-2026-12-13`).
- Live evals (`npm run eval:import`) retry on the provider's temporary 503, and a new live analysis eval checks the full path on fictional CVs.

- **Analysis failed on staging** ("The AI couldn't complete the analysis"): `gemini-3.5-flash-lite` answered 503 "high demand" to every request, and the app gave up after one retry. Overloaded or rate-limited calls now switch to a fallback model (`GEMINI_FALLBACK_MODEL`, default `gemini-3.5-flash`) for up to two more tries. A live end-to-end analysis test (`E2E_AI=1`) covers the whole path.

### Changed (owner review of the first real report)
- **Analysis knows today's date.** The model called recent dates ("May 2025 – Present", 2026) future dates or typos; the prompt now carries the server's date and the rule that only dates after today are future.
- **"What to fix first"** replaces the action plan near the top of the report: each item names the resume section, quotes the exact text to find (kept only if it is in the resume) and gives the replacement with a copy button. Report schema v3, prompt `analysis-v3-2026-12-15`; the PDF shows the same. Rewrites name their section and can be copied.
- **Recruiter rules** in the prompt: length for the career stage, consistent target title, results-first bullets, field keywords; the uploaded file name is passed as a fact.
- **Report layout:** one primary action (Edit this resume, or Import into the builder, which opens the import dialog directly), Download PDF as secondary, Delete beside "All reports"; every block is a filled card.
- **Salary role search:** a searchable role field (names and keywords, both languages). Roles not listed can pick an occupation group for the Indonesian estimate. New role **UI/UX or product designer** with BLS May 2025 data (15-1255, median US$104,000) and ONS 2141.
- **Analysis speed and reliability:** shorter lists in the answer, and a 270 s budget in which a timed-out attempt is retried.

### Added (open source)
- **MIT License** (`LICENSE`), the `license` field in `package.json` and a License section in the README (including the terms of the salary data sources). `/docs` is in `.gitignore`: already tracked documents stay tracked, new files there need `git add -f`.

### Changed
- **Header:** the main links (Resumes, Analysis, Salary) are centred, with the active page highlighted; logo left, account menu right.
- **Analysis page:** wider form column and a "How it works" panel that says where reports are saved. The report page says it is saved under Your reports and stays until deleted (downloading the PDF keeps it).
- **No free-tier notice** in the analysis and import dialogs (the owner's decision). Production stays protected: AI is off there without `GEMINI_PAID_TIER=true`.
### Added
- **Security headers** on every response: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, CSP `frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`. `X-Powered-By` removed. An e2e test checks pages and API routes.
- **Quota rollover tests** (`ai_usage_quota.sql` Q17–Q19): a success from last month no longer counts; `resets_at` is the first of next month (UTC); an unfinished reservation expires after 10 minutes and stops blocking.
- **`.env.example`** with every variable name and placeholder (no values).
- **Release guide** [docs/RELEASE_1.4.0.md](docs/RELEASE_1.4.0.md): migrations and rollback, environment variables, AI provider configuration, quota policy, privacy and data handling, security notes, known limitations, deployment checklist.

### Changed
- Dev tooling: vitest 3 → 5.1.2 and `@types/node` 20 → 22 (clears 2 critical and 1 moderate advisories in dev dependencies; `npm audit` reports 0). The Vitest configs are now `.mts`.

### Verified (2026-12-09)
- Checks: lint, typecheck, 233 unit tests, production build.
- e2e: 49 passed, 4 skipped (they need Gemini or the staging migrations).
- No key, SDK or prompt in the client bundle; no secrets in the git history.
- Migrations: apply, re-apply, roll back and roll forward on a local rehearsal database.
- Import parsing: 4–7 ms per resume (median).

## [1.3.5] — 2026-12-09 (staging) — Salary and career insights

No migration. Analysis reports from this version use report schema 2 and prompt `analysis-v2-2026-12-12`; older reports load unchanged.

### Added
- **Salary** page (`/salary`, in the top navigation) and a salary section on every analysis report: separate **Local market estimate** (Indonesia, by province, optional industry comparison) and **International market estimate** (United States or United Kingdom, national) cards. Role (27 job families, pre-filled from the resume title or the analysis), experience level, employment type, target country and relocation or remote work are chosen by the user.
- **Official data only**, calculated in code (no AI, no network call when viewing):
  - BPS Sakernas, average net monthly wage by province and occupation group (February 2026) and by industry (August 2025);
  - US BLS OEWS national annual percentiles (May 2025);
  - UK ONS ASHE Table 14.7a annual gross percentiles for full-time employees (2025 revised).

  Every number shows its source and link, period, retrieval date, geography, occupation, currency, pay period, net/gross, population, licence, confidence and caveats.
- **Insufficient data** instead of a number for other countries, contractors, unmatched roles and cells the source doesn't publish. US figures are never shown as a universal international salary.
- **Currency conversion** to IDR with the ECB euro reference rates of 8 December 2026, cross-converted in code. The rate, its date and source are shown, labelled indicative.
- **Freshness flags:** benchmarks older than 18 months (BPS) or 30 months (BLS, ONS) and exchange rates older than 14 days show a warning.
- **Career positioning** in analysis reports, from the same AI call:
  - what the resume shows today, with CV quotes;
  - up to three possible next roles with the gaps to close;
  - the missing context that would sharpen the guidance.

  Labelled as guidance, not a prediction. Dropped when it can't be backed by quotes from the CV.
- **What could strengthen market positioning?**: up to five concrete actions with reasons. AI text mentioning pay figures is removed (`salary_removed`).
- Career and market positioning in the report PDF.
- `npm run salary:refresh` (BLS, ECB, BPS) and `scripts/salary/ashe_extract.py` (ONS) to refresh the data by pull request; `docs/SALARY_DATA.md` documents the sources, licences, coverage gaps, refresh cadence and data owner.
- Tests: data contract, estimates, insufficient data, conversion, freshness, role suggestion, grounded career guidance, old reports, salary cards in both languages, report order, PDF, and an e2e for the salary page (desktop and 375 px).

### Changed
- Navigation: **Resumes**, **Analysis**, **Salary**. On phones the top bar shows only the logo mark so the links fit at 375 px.
- `/salary` is protected in the proxy.

### Data coverage gaps
Indonesia only by broad occupation group and only as an average (no range published). International: the US and UK nationally only; Singapore, Australia, Malaysia, Japan, Germany, the Netherlands, Canada and the UAE show insufficient data. No source splits pay by experience level or covers contractors.

## [1.3.4] — 2026-12-09 (staging) — AI resume analysis

Needs migration `20261211000000_v1_3_4_resume_analyses.sql` (new table; idempotent; rollback in its header) and the 1.3.2 AI quota migration. Without them the Analysis page says the feature isn't set up; nothing else changes.

### Added
- **Analysis** page (`/analysis`): a general AI review of one of your resumes or an uploaded PDF/DOCX, without a job description. Choose the report language (English or Indonesian); consent to send the text to Google Gemini is required. Also from *Analyze with AI* on each dashboard card.
- **Rubric `rubric-v1-2026-12`** (Ordalincv's own, not an official ATS score): ATS compatibility 20 %, Professional summary 15 %, Work experience 20 %, Skills 10 %, Education and certifications 10 %, Grammar 10 %, Visual structure 10 %, Career positioning 5 %. The model scores each category with evidence or marks it not assessable; **the app computes the overall score** (weighted mean of assessable categories, coverage shown, no overall score below 60 % coverage). Labels: Excellent, Very good, Good, Needs improvement, Weak.
- **Report** (`/analysis/[id]`): overall score, coverage and limitations, eight category scores with rationale, evidence, strengths, issues and recommendations, strengths and weaknesses, fact-preserving rewrites (missing numbers as `[placeholders]`; rewrites not grounded in the CV or adding numbers are removed), a prioritized action plan with links into the builder section, score definitions. Saved in `resume_analyses` (no raw CV text); reopening never calls the AI or uses quota; reports can be deleted.
- **Report PDF** generated in the browser from the saved report, in the report's language, with date, rubric version, limitations and score definitions. Uses the standard Helvetica font: characters outside Western European text (e.g. emoji, arrows) are replaced.
- **Quota:** 3 successful analyses per user per month (`AI_ANALYSIS_MONTHLY_LIMIT`), reserved atomically; failed runs are recorded but not charged; a repeated request returns the saved report.
- Builder deep links: `/resume/<id>/edit?section=<type>` opens that section.
- Tests: rubric, output validation, prompt rules, service flow (consent, quota, idempotency, commit-before-keep, ownership, upload deletion), report view in both languages, PDF in both languages, SQL RLS test, e2e for the page and a saved report.

### Changed
- App navigation shows **Resumes** and **Analysis**.
- `/analysis` is protected in the proxy like the other signed-in pages.
- The editor's loading text is translated.

### Report schema
`resume_analyses.report` (schema version 1): `overview`, `categories[8]` (`id`, `assessable`, `score|null`, `confidence`, `rationale`, `evidence[]`, `strengths[]`, `issues[]`, `recommendations[]`, `limitations`), `strengths[]`, `weaknesses[]`, `rewrites[]`, `actionPlan[]`, `limitations[]`, `checks[]`.

## [1.3.3] — 2026-12-09 (staging) — English and Indonesian

Needs migration `20261210000000_v1_3_3_locale_preferences.sql` (idempotent, additive; rollback in its header). Without it the app works in both languages, but the account doesn't remember the language and resumes stay English documents.

### Added
- **Bahasa Indonesia** for the whole app: landing page, login, dashboard, new-resume and import dialogs, import review, editor (navigation, sidebar, section forms, entries, drag and drop, ATS checks, writing tips), settings and error messages. English stays the default and the fallback.
- **Language switch** on the landing page, the login page and in *Settings → Language*. Signed-in users' choice is saved to their account (`profiles.locale`) and restored at sign-in on any device.
- **Static Indonesian landing page** at `/id`; visitors who chose Indonesian are sent there from `/`. `<html lang>` follows the page language.
- **Resume document language** (`resumes.language`, English or Indonesian), chosen when creating or importing and in the editor's Document menu. It sets the default section titles and the words the document adds (Present/Sekarang, months, employment types, language levels) in the preview, PDF and DOCX. The app language never changes resume content; switching the resume language renames only sections that still have their default title.
- Locale-aware dates, numbers and currency (`en-GB`, `id-ID`).
- i18n checks in the unit suite: both languages have the same keys, the same `{placeholders}`, non-empty values and untranslated brand names; every key is used; client components never import the message files; formatting and document-language helpers.

### Changed
- Messages live in typed per-namespace dictionaries (`src/lib/i18n/messages/`). The server picks the language and sends the browser only that language's messages; landing and login copy never ships as client data.
- Dashboard errors from server actions are shown as translated messages instead of raw error text.
- The Google sign-in error shows our own sentence instead of the provider's English message.
- Removed the unused `date-fns` dependency.

### Not translated (by design)
User-entered text; Ordalincv, Google, Gemini, LinkedIn, GitHub; PDF, DOCX, Word; A4, US Letter; ATS; fictional sample names in the landing demos.

## [1.3.2] — 2026-12-09 (staging) — AI foundation and better import

Needs migration `20261209000000_v1_3_2_ai_usage_and_import_review.sql` on the database (idempotent, additive; rollback in its header). Without it the app still works: import skips the review step and AI calls are refused.

### Added
- **Google Gemini as the AI provider** (server only, `@google/genai`): structured JSON output checked against the same Zod schema, explicit timeout, one bounded retry for rate limits and server errors, safety blocks and truncated answers handled as errors, logs with model, status, latency and token counts only (never resume text or the key). Default model `gemini-3.5-flash-lite`, configurable with `GEMINI_MODEL`.
- **Review before saving:** after reading the file the user sees what was found, can correct personal details and the summary, untick entries to leave them out, and then creates the resume or cancels. Empty fields say "Not found in your file"; fields the AI marked as uncertain say "Please check". Nothing is saved until the user confirms; the original file is deleted before the review starts.
- **Fair-use AI quotas** in a new `ai_usage` ledger: 5 AI imports and 3 AI analyses per user per month (only successes count), one AI task at a time, 10 attempts per day per user, 200 AI calls per day for the whole app. Reservations are atomic in the database (`reserve_ai_usage`, `finish_ai_usage`); users can read but not change their own rows. The import dialog shows the remaining AI imports and the reset date.
- **Free-tier safety switch:** AI stays off in production until billing is enabled (`GEMINI_PAID_TIER=true`), because the Gemini free-tier terms forbid personal data. Elsewhere the free tier runs in test mode with a notice to use sample CVs only.
- Synthetic CV corpus (`tests/fixtures/import/corpus`, 10 cases) with expected values, a unit test for the rule-based reader and `npm run eval:import` for a live accuracy check with Gemini.

### Fixed
- Rule-based import reader: `Title | Company` with `Date | City` no longer puts the city in the company; `Bachelor of Science in X` keeps degree and field apart; a third school is no longer merged into the second; certificate issuers after a comma are kept; a dated job written as one line in the header is imported as experience instead of becoming the professional title.

### Changed
- AI reading and OCR use Gemini instead of Claude (`ANTHROPIC_API_KEY` is no longer read; `@anthropic-ai/sdk` removed). The consent text names Google Gemini.
- Import warnings are stored as codes so they can be translated (older text warnings still show).
- Review jobs time out after 60 minutes (sweeper and the user's next import).

## [1.3.1] — 2026-12-06 (production) — Owner test fixes

### Fixed
- Login always shows Google's account chooser (`prompt=select_account`), also with a single signed-in account.
- Dashboard: one way to create. The dashed card and the "New resume" button both open the same chooser (start blank or import a file); the card was creating a blank resume directly.
- Leaving a resume that is still completely empty (no text anywhere, default title) asks first and discards it if confirmed, so the dashboard isn't filled with empty resumes.
- Blank resumes nobody typed into are also hidden from the dashboard, and deleted after 24 hours, so leaving with the browser's Back button or closing the tab doesn't leave empty resumes behind.
- The dashboard list refreshes after creating, deleting, duplicating or renaming, and when returning from the editor (it showed the old list until a reload).
- ATS score on resume cards is a neutral chip with a status dot under the title (it overlapped the page edge and was hard to read in dark mode). The new-resume card has a surface background and a stronger border in both themes.

### Changed
- The theme switch is back in the editor header (icon menu: System, Light, Dark), so the theme can be changed without leaving the resume.

## [1.3.0] — 2026-12-06 (production) — Visual, UX & hierarchy overhaul

Also ships 1.2.2 (design refresh and PDF layout refinement, below). No database changes since 1.2.0.

### Phase 1 — Foundation
- Vercel-style tokens for light and dark: canvas, surface, surface-subtle (state only), border default/strong, text primary/secondary/tertiary, preview canvas, success/warning/danger. Components use tokens only.
- Field typography: labels 13px medium secondary, input text 14px (16px on phones, so iOS doesn't zoom), tertiary placeholders; inputs get a strong border on hover.

### Phase 2 — Editor shell
- Header in two zones: back, inline-editable title and save status on the left; ATS score pill, Document popover (font, paper size) and Export (the only primary button) on the right. The theme switch left the editor.
- The Resume Score card is gone from every section. The ATS pill opens a popover with the score and the checks; a check links to its section. A section shows an inline alert only when it has issues.
- One section header for every section: title, one-line description, Writing tips in the same place. Redundant labels hidden visually.
- Sidebar: aligned icon slot (filled check, empty circle, lock), drag handle on hover or focus, item counts, active rail, sticky Add Section. The Next.js dev badge moved to the bottom right (development only).

### Phase 3 — Form patterns
- Entry cards: one surface with a border; collapsed header shows the title and a meta line (company · place · dates · bullets); overflow menu with Duplicate, Move up, Move down and Delete (with confirmation). Accordion: one card open, a new entry opens with its first field focused.
- Bullets read like text until hovered or focused; Enter adds a bullet below, Backspace in an empty bullet removes it; Add bullet below the list; empty state.
- Skills: inline-editable category title and a single tag field with chips inside.
- Personal Information grouped into Identity, Contact and Links, with icons and a gentle link-format hint. Summary shows words and sentences against the ideal 2–4 sentences, 40–90 words (UI only).
- "Present" replaces the disabled end-date pickers for current roles; example placeholders start with "e.g.".

### Phase 4 — Writing tips
- A side sheet from the right instead of a modal: no blur, non-modal, so the form stays visible and editable. Numbered formula steps, Do / Don't cards, examples by persona (Fresh graduate, Mid level, Senior, Career switcher) with Annotated / Concise; highlights also carry the step number.

### Phase 5 — Preview
- Preview canvas so the sheet reads as paper; two-layer paper shadow; "Page N of M" under every page; toolbar with zoom, percentage (click to reset) and Fit width; a gentle warning above two pages. Between 768 and 1280 px the preview hides behind a Preview toggle.

### Phase 6 — Dashboard
- Header: logo only; Theme (System / Light / Dark) in the user menu.
- "Your resumes" with a count, search, sort (Last edited, Name, Created) and a primary New resume button.
- A4 cards with the real first page as thumbnail, "Edited … · A4", an ATS badge, and a menu with Rename, Duplicate, Download PDF and Delete (with confirmation). Blank resume card, responsive auto-fill grid, empty state, gentle hover lift (respects reduced motion).

### Phase 7 — QA
- Light and dark checked on every screen; browser tests updated for the new patterns (accordion, theme in the user menu, New resume).

### Changed — 1.2.2 Layout Refinement (PDF export and preview)
- **Header:** the name, professional title and contact details are now three clearly separated levels (name-to-title baseline 21 pt, was 10 pt). Cause: the page's 1.4 line height became a fixed 14 pt line box in React-PDF and was inherited by the 18 pt name. Every text level now sets its own line height.
- **Contact line** shows GitHub and other links, as the preview always did. When it doesn't fit on one line, personal details and links get a line each.
- **Page breaks:** a section heading stays with its first entry; an entry title stays with its company line and first bullet; a bullet is never split; the last two bullets of an entry stay together. This fills pages more evenly (the reference resume's page 3 no longer ends with a large gap).
- **No hyphenation:** words wrap whole ("development", not "develop-ment").
- **One spacing system** (`src/lib/export/documentLayout.ts`) used by both the PDF and the preview: 13 pt between sections, 6 pt under headings, 8 pt between entries, 2.5 pt between bullets, 1.35 line height.

### Added — 1.2.2 design refresh (`feature/1.2.2-design-refresh`)
- **Light, Dark and System themes** for the whole app (landing, login, dashboard, settings, builder). Switch from the top bar, the phone builder's settings sheet or *Settings → Appearance*. The choice is stored on the device and applied before the first paint (no flash); switching never reloads the page or loses edits.
- **The resume is always paper:** preview pages and dashboard thumbnails stay white with dark text and a light color scheme in every theme. PDF and DOCX exports don't depend on the theme.
- **New landing page** from the 1.2.2 package: original structured-page illustration with a blueprint fold, product demonstrations built from the real app's wording (fictional data), workflow, feature grid, a dark privacy chapter, FAQ and a footer with real links only.
- **Ordalincv design tokens** (canvas, ink, graphite, fine edges, blueprint blue) and a new original logo; the product is now called Ordalincv everywhere.
- Import dialog: **Try again** with the same file after a failure, and **Remove** a chosen file.

### Changed — 1.2.2
- Desktop builder: the sections column is narrower (~15 %, 192–256 px) and the editor gets the extra width (~45 %); the preview stays at 40 %.
- Status colors (score, warnings, save state) use theme tokens, readable in both themes.
- Small-text colors darkened slightly from the reference values to reach 4.5:1 contrast.
- The import dialog no longer promises deletion "within 1 hour" (that needs the scheduled sweeper, not yet deployed); it says the file is deleted when the import finishes.
- Login no longer mentions Terms of Service or a Privacy Policy, which don't exist yet.

### Fixed — 1.2.2
- Signed-in pages logged a Next.js warning about data loaded outside `<Suspense>`; they now render per request (`instant = false`).


## [1.2.0] — 2026-12-06 (production)

### Planned — 1.2.0 (tag `v1.2.0-alpha.1` on `staging` = Phase 1 + Phase 3 part 1)
Resume import (PDF/DOCX, OCR for scanned PDFs, AI-assisted extraction with temporary file storage), three-level drag and drop (sections, entries, bullets), and writing guidance for Summary and Work Experience. See [PLANS.md](docs/PLANS.md).

### Added — phone layout for the builder (`feature/1.2-mobile-cleanup-readme`)
- **The resume builder works on phones.** One full-width view at a time with a bottom bar (Sections · Edit · Preview) within thumb reach; it steps aside while you type so the keyboard leaves room.
- A section switcher at the top of the editor ("Work Experience 3/5") with ‹ › buttons, and *Previous / Next: {section}* buttons at the end of each form, so a resume can be filled in order. The last section offers *Preview resume*.
- A **Sections** sheet: tap to edit, hold the handle to reorder, show/hide, add a section.
- **Document settings** sheet for font and page size; Export is an icon button.

### Changed — phone layout and editor
- Form rows switch between one and two columns by the editor's own width, so they also fit the narrow editor column on small laptops.
- Touch screens get 40 px inputs and selects, larger drag handles and buttons, and 16 px text (iPhones no longer zoom in when a field is tapped). The show/hide button no longer depends on hover.
- Bullet fields grow with their text, so a long bullet can be read and edited whole. Enter moves to the next bullet (or adds one after the last); pasted line breaks become spaces.
- The editor loads every section and its entries in one database query instead of one per section (F14).

### Fixed — builder
- The font and page size pickers showed stored values ("calibri", "US_LETTER") instead of their names.
- On phones the browser's address bar could hide the bottom of the builder (`h-dvh`).

### Removed — code cleanup
- Unused packages (`react-hook-form`, `@hookform/resolvers`, `clsx`, `tailwind-merge`), unused UI components (tabs, scroll area, separator, skeleton), the Next.js starter images, an unused profile query on the editor page, and dead helpers and types.
- Planning and setup documents moved to [`docs/`](docs/); the two hand-run SQL files from version 1.0 moved to `supabase/legacy/` (history only).

### Added — 1.2.0 Import, writing tips, autosave v2 (`feature/1.2-import-guidance-autosave`)
- **Import Existing Resume (PDF or DOCX).** "Create New Resume" now offers *Start from scratch* or *Import existing resume*. Files up to 10 MB and 10 pages go straight from the browser to private storage, are checked by their real content (not just the name), read, and turned into a new resume that opens in the editor with a review banner.
- **Hybrid reading:** a rule-based reader (English and Indonesian headings) always runs. With the user's consent ("Use AI to read my resume", off by default), Claude (`claude-opus-5-5`, server-side, structured output validated with Zod) extracts the details, and reads scanned PDFs (OCR). Providers sit behind adapters, so another OCR engine or vendor can be added.
- **Never fabricate:** anything the AI returns that isn't in the file is removed, and the user is told how many values were left out. Text is kept in its original language. Missing information stays empty, with warnings listing what to add.
- **Real progress:** the import screen shows the step the server reports (upload, check, read, OCR, find, create) and clear messages for damaged, password-protected, scanned-without-AI, too-long, too-large and unsupported files.
- **Temporary files only:** the original is deleted as soon as the import ends (success or failure) and the deletion is verified. Stalled jobs are stopped after 15 minutes; a scheduled Supabase function removes anything left after 60 minutes. Only the resume data is kept. 10 imports per hour per user.
- **Writing tips** beside Professional Summary (Identity + Experience + Expertise + Impact + Leadership) and in Work Experience (PRAQ: Problem, Role, Action, Qualitative result), with detailed and concise examples for fresh graduates. Read-only: nothing is inserted into the resume.
- Database (staging first): `import_jobs` table with owner-only RLS, private `resume-imports` bucket with per-user folders, and `create_resume_with_sections()`.

### Fixed — import progress list
- When the server refused a file, "Upload file" was marked as failed whatever the cause. The step that actually failed (check, read, OCR, find or create) is now marked.

### Changed — builder layout and preview pages
- Desktop builder columns are now 20 % sections · 40 % editor · 40 % preview (was 224 px · flexible · 480 px), and the preview fits the page to its column by default.
- The preview is split into real A4 / US Letter sheets ("Page 2 of 3", and "3 pages · A4" in the toolbar). Content that doesn't fit moves to the next sheet; lines are never cut in half, and a section heading or job title moves together with its first line (F9, preview part).
- The preview now uses the PDF's type sizes and margins (10 pt text, 54 pt margins), so it looks like the downloaded file and shows the same number of pages. Languages are one per line, as in the PDF.

### Fixed — import reading (rule-based reader)
- Resumes exported from resume builders (dates and cities right-aligned on the same line, bullets drawn as shapes) are now read correctly: company and city are separated, list items are recognised by their indentation, wrapped lines are joined back, and products or clients listed inside one job stay in that job instead of becoming separate jobs.
- Combined headings such as "ORGANIZATIONAL & VOLUNTEER EXPERIENCE" are recognised, so that section no longer ends up in Education.
- Education: program/degree and institution land in the right fields ("Bootcamp", "Training", "Certification" count as programs; STIKOM added as an institution); "Major in …" fills the field when it's empty and is kept otherwise; a leftover "GPA:" label is removed.
- Skills keep commas inside parentheses ("Figma (Variables, Auto-layout)"); certificates and awards understand "Name by Issuer" and "(Credential ID: …)"; award dates like "Dec 2023" are no longer removed by the grounding check; the first line of an unlabelled summary is kept.
- When the import database update hasn't been applied, the import screen says so instead of "Something went wrong" (only the database error code is logged).

### Fixed — local development
- Opening the dev server through `127.0.0.1` or the computer's network IP showed a page that looked fine but never became interactive (the Google button did nothing, changes didn't appear), because Next.js blocked its dev resources. `allowedDevOrigins` now allows this computer's own addresses. Development only; no effect on deployed builds. Google sign-in locally still needs `http://localhost:3000`.

### Changed — 1.2.0
- **Autosave v2:** saves only what changed (one edit = one request instead of every section and entry), one save at a time, retries automatically, shows "Not saved · Retry", saves immediately when the tab is hidden or closed, and asks before leaving with unsaved changes. A save that changes 0 rows counts as failed (F4).
- Creating and duplicating a resume happen in one database transaction, so a failure can't leave half a resume (F3).
- One section registry with Zod schemas defines every section's content; older rows with missing fields load with defaults.
- The editor is rendered once (desktop or mobile), not twice (F19).

### Fixed — 1.2.0
- Button-styled links are real links for screen readers (F18).
- The sign-in callback only redirects to paths on this site (F13).
- Removed `/resume/new`, which created a resume when the URL was merely visited or prefetched (F7).

### Security — 1.2.0
- Removed `TRUNCATE`, `TRIGGER` and `REFERENCES` from the public API roles (unused; RLS doesn't cover `TRUNCATE`).
- The Anthropic key is server-only. Resume content is never written to logs.

### Added — Phase 1 Foundation (`feature/1.2-foundation`, for `v1.2.0-alpha.1`)
- Unit tests (Vitest + Testing Library) with an F1 regression test.
- Browser tests (Playwright, desktop and mobile Chrome) against the staging database; they refuse to run against production and build into a separate `.next-e2e` folder.
- GitHub Actions CI: lint, type check, unit tests, build; browser tests when staging variables are configured.
- npm scripts: `lint`, `typecheck`, `test`, `test:watch`, `test:e2e`.

### Changed — Phase 1
- ESLint pinned to 9 (the Next.js plugins don't support 10 yet), removing install warnings.
- Geist font is bundled with the app (`geist` package) instead of downloaded from Google Fonts at build time, so builds no longer fail on a flaky network. Same font and look.

### Added — Phase 3 part 1 (`feature/1.2-drag-and-drop`)
- Signed-in browser tests for the editor against the staging database.
- **Bullet points can be reordered** in Work Experience, Volunteer, Project contributions and Education achievements. Bullets are still stored as a plain list, so existing resumes, the preview, PDF and DOCX work unchanged.
- **Drag and drop works with mouse, touch and keyboard** on all three levels (sections, entries, bullets) and for skill categories. Mouse drags start after 5 px, touch after a 0.2 s hold (normal swipes still scroll), keyboard with Space, arrow keys, Space (Escape cancels). Screen readers announce the position.
- Items can only move within their own list; a bullet can never land in another entry.

### Changed — Phase 3 part 1
- **Personal Information is locked first** in the section list (no handle, no hide button).
- Entry order is saved the moment you drop, not after the autosave delay.
- Section names in the sidebar are buttons, so they can be selected with the keyboard. Drag handles, delete and expand buttons have accessible names.

### Fixed — Phase 3 part 1
- Deleting or reordering a bullet could show the wrong text in an input, because lines were tracked by position. Each line now keeps a stable identity while editing.

### Security — Phase 2 (`feature/1.2-safe-data-layer`)
- Creating, duplicating, renaming and deleting resumes now use the signed-in user's own session, so database security rules (RLS) enforce ownership. The admin (service-role) key, which bypassed those rules, is no longer used anywhere in the app, and a test fails if it comes back (F2, RLS7). Local development no longer needs any secret key.
- Rename and delete report "Resume not found" when nothing was changed, instead of silently succeeding.

### Fixed — Phase 1
- All ESLint errors and warnings (6 errors, 7 warnings → 0). The certifications date pickers no longer re-create themselves on every keystroke.

### Fixed — on `staging`, not yet in production
- **Entry order is kept after reload (F1).** Autosave now saves each entry's position. New entries take the next free position, so deleting and adding no longer creates duplicate positions. Verified on staging 2026-12-04 (TEST_CASES ST1–ST4).

### Added — on `staging`
- Isolated staging environment: separate Supabase project, Vercel Preview variables, version-controlled baseline schema, synthetic seed data, RLS isolation test and a read-only schema report ([STAGING_SETUP.md](docs/STAGING_SETUP.md)).

## [1.0.0] — 2026-12-04 (production, `main` at `38f6f08`)

### Added
- Google sign-in, dashboard (create, rename, duplicate, delete), resume builder with 14 section types, live preview, PDF and DOCX export, autosave, ATS checks, landing page.

### Fixed
- Landing page replaced the Next.js starter page.
- Sign-out returns to the landing page; login logo links home.
