# Changelog

All notable changes to ResumeATS (ordalincv) are recorded here.
Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow [Semantic Versioning](https://semver.org/).

**Release flow:** `feature/*` → `staging` (tagged `vX.Y.Z-alpha.N`, `-beta.N`, `-rc.N`, tested on the staging Supabase project) → approval → `main` (tagged `vX.Y.Z`, deployed to production).

## [Unreleased]

### Planned — 1.2.0
Resume import (PDF/DOCX, OCR for scanned PDFs, AI-assisted extraction with temporary file storage), three-level drag and drop (sections, entries, bullets), and writing guidance for Summary and Work Experience. See [PLANS.md](PLANS.md).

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
- Isolated staging environment: separate Supabase project, Vercel Preview variables, version-controlled baseline schema, synthetic seed data, RLS isolation test and a read-only schema report ([STAGING_SETUP.md](STAGING_SETUP.md)).

## [1.0.0] — 2026-12-04 (production, `main` at `38f6f08`)

### Added
- Google sign-in, dashboard (create, rename, duplicate, delete), resume builder with 14 section types, live preview, PDF and DOCX export, autosave, ATS checks, landing page.

### Fixed
- Landing page replaced the Next.js starter page.
- Sign-out returns to the landing page; login logo links home.
