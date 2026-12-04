# Changelog

All notable changes to ResumeATS (ordalincv) are recorded here.
Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow [Semantic Versioning](https://semver.org/).

**Release flow:** `feature/*` → `staging` (tagged `vX.Y.Z-alpha.N`, `-beta.N`, `-rc.N`, tested on the staging Supabase project) → approval → `main` (tagged `vX.Y.Z`, deployed to production).

## [Unreleased]

### Planned — 1.2.0
Resume import (PDF/DOCX, OCR for scanned PDFs, AI-assisted extraction with temporary file storage), three-level drag and drop (sections, entries, bullets), and writing guidance for Summary and Work Experience. See [PLANS.md](PLANS.md).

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
