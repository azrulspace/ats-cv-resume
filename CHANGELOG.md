# Changelog

All notable changes to ResumeATS (ordalincv) are recorded here.
Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow [Semantic Versioning](https://semver.org/).

**Release flow:** `feature/*` → `staging` (tagged `vX.Y.Z-alpha.N`, `-beta.N`, `-rc.N`, tested on the staging Supabase project) → approval → `main` (tagged `vX.Y.Z`, deployed to production).

## [Unreleased]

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
