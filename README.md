<div align="center">

# Ordalincv

**Build a CV that moves you forward. Start from a blank page or import the CV you already have, edit every detail, and export a clean, ATS-friendly document.**

[**Open the app →**](https://ordalincv.vercel.app)

![Version](https://img.shields.io/badge/version-1.4.1-171717)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Auth-3ecf8e?logo=supabase&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4-38bdf8?logo=tailwindcss&logoColor=white)

![The resume builder: sections, editor and live preview](docs/images/builder-desktop.png)

</div>

---

## Contents

- [What it does](#what-it-does)
- [Screenshots](#screenshots)
- [Features](#features)
- [How it works](#how-it-works)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Scripts](#scripts)
- [Testing](#testing)
- [Project structure](#project-structure)
- [Environments and releases](#environments-and-releases)
- [Privacy and security](#privacy-and-security)
- [Version history](#version-history)
- [Known limitations and roadmap](#known-limitations-and-roadmap)
- [Documentation](#documentation)

---

## What it does

Most companies screen CVs with an **Applicant Tracking System (ATS)** before a person reads them. Fancy layouts with columns, icons, tables and images often come out scrambled. Ordalincv produces a single-column, Harvard-style document that ATS software reads correctly and recruiters can scan quickly.

1. **Sign in with Google.**
2. **Create a resume:** start from scratch, or import an existing PDF or Word file.
3. **Fill in the sections.** A live preview shows the real A4 or US Letter pages, and the resume score lists what's missing.
4. **Download** a PDF or DOCX file.

## Screenshots

| Landing page | Import an existing resume |
|---|---|
| ![Landing page](docs/images/landing.png) | ![Import dialog: PDF or Word up to 10 MB](docs/images/import-dialog.png) |

**Dark mode:** the app turns dark, the CV stays a white sheet of paper.

![The builder in dark mode with the resume preview still on white paper](docs/images/builder-dark.png)

**On a phone:** a full-width editor, a Sections sheet and the page preview.

<p align="center">
  <img src="docs/images/phone-edit.png" width="240" alt="Phone: editing Work Experience, with a section switcher and a bottom bar" />
  &nbsp;
  <img src="docs/images/phone-sections.png" width="240" alt="Phone: Sections sheet with drag handles and show/hide buttons" />
  &nbsp;
  <img src="docs/images/phone-preview.png" width="240" alt="Phone: preview of the resume page" />
</p>

## Features

### Create
| | |
|---|---|
| **Start from scratch** | A new resume with the core sections, ready to fill in. |
| **Import PDF or DOCX** | Upload a file up to 10 MB and 10 pages. The app reads it, fills the editor and shows what to review. It never invents content: empty fields mean the information wasn't in the file. |
| **AI reading (optional)** | With your consent, Google Gemini reads the file more accurately and can read scanned PDFs (OCR). Off by default, needs a server key, limited to 5 AI imports a month. You review the result before the resume is created. |

### Edit
- **14 section types:** Personal Information, Professional Summary, Work Experience, Education, Projects, Skills, Certifications, Awards, Volunteer, Leadership, Publications, Languages, References and Custom.
- **Drag and drop on three levels** (sections, entries and bullet points) with a mouse, touch (hold the handle) or the keyboard (Space, then the arrow keys). Personal Information always stays first.
- **Show or hide** any section without deleting it.
- **Writing tips** for the Professional Summary and Work Experience, with formulas and examples. They are read-only: nothing is inserted into your resume.
- **Resume score and ATS checks**, with errors, warnings and tips as you type.
- **Autosave:** saves only what changed, retries on its own, shows "Not saved · Retry" when offline, and saves before you leave the page.

### Preview and export
- **Real pages:** the preview splits content into A4 or US Letter sheets ("Page 2 of 3") using the same sizes and margins as the PDF. Lines are never cut at a page edge.
- **Fonts:** Calibri, Arial, Helvetica, Georgia and Times New Roman.
- **PDF and DOCX export.** The preview, PDF and DOCX show the same sections in the same order.

### Analyze and plan
- **AI resume analysis** (optional, with consent): a general review of a resume or an uploaded PDF/DOCX against Ordalincv's own rubric: eight category scores with evidence, an overall score computed by the app, fact-preserving rewrites, an action plan with links into the editor, career positioning grounded in quotes from the CV, and what could strengthen your market position. Saved reports reopen without AI and download as PDF. Not an official ATS score.
- **Career Level & Salary Snapshot** (in each analysis report): the detected career level and a monthly pay range for Indonesia, the United States, the United Kingdom, Singapore and Malaysia from official statistics (BPS, BLS, ONS, MOM, DOSM), calculated in code, never by AI. Each number shows its source and date; the rupiah conversion uses a dated ECB rate. Where no reliable data exists, the card says *Insufficient data*. Sources: [docs/SALARY_DATA.md](docs/SALARY_DATA.md).

### English and Indonesian
- The whole app in **English or Bahasa Indonesia**, remembered on your account. Each resume has its own document language, separate from the app language.

### Works on any screen
| Screen | Layout |
|---|---|
| Desktop (≥ 768 px) | Three columns: sections ~15 % · editor ~45 % · preview 40 % |
| Phone (< 768 px) | One full-width view at a time, a bottom bar (Sections · Edit · Preview), a section switcher with Previous/Next, and large touch targets |

### Light and dark themes
- **System, Light or Dark**, switchable from the top bar or *Settings → Appearance*. The choice is remembered on the device and applied before the page appears, so there's no flash of the wrong theme.
- **The CV is always paper:** preview pages and dashboard thumbnails stay white with dark text in every theme, and PDF and DOCX files never depend on the theme.

## How it works

### Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI["Next.js pages<br/>(React 19, Zustand store)"]
    EXP["PDF / DOCX export<br/>(@react-pdf, docx)"]
  end
  subgraph Vercel["Vercel (Next.js server)"]
    PROXY["proxy.ts<br/>session refresh"]
    API["/api/imports<br/>import pipeline"]
  end
  subgraph Supabase
    AUTH["Auth<br/>(Google)"]
    DB[("Postgres<br/>Row Level Security")]
    ST[("Storage<br/>private 'resume-imports'")]
    SW["Edge Function<br/>import-sweeper"]
  end
  AI["Google Gemini API<br/>(optional, with consent)"]

  UI -- "signed-in user's session" --> DB
  UI --> AUTH
  UI -- "upload original" --> ST
  UI --> API
  API --> ST
  API --> DB
  API -. "only if the user ticks AI" .-> AI
  SW -- "deletes leftovers after 60 min" --> ST
  UI --> EXP
```

Every database request runs as the signed-in user, so Row Level Security makes sure users only ever see and change their own resumes. The app has no admin key.

### Importing a resume

```mermaid
flowchart TD
  A[Choose a PDF or DOCX] --> B[Upload to private storage]
  B --> C[Check the real file type, size and page count]
  C --> D{Text in the file?}
  D -- yes --> E[Extract text and layout]
  D -- "no, scanned" --> F{AI allowed and set up?}
  F -- yes --> G[OCR with Gemini]
  F -- no --> X[Stop with a clear message]
  G --> E
  E --> H[Find sections: rule-based reader,<br/>or Gemini when allowed]
  H --> I[Grounding check: drop anything not in the file]
  I --> K[Delete the original file and verify it's gone]
  K --> R[Review: correct, leave out, confirm]
  R --> J[Create the resume in one transaction]
  K --> L[Open the editor with a review banner]
```

The screen shows the step the server is actually on. If anything fails, the original file is still deleted.

## Tech stack

| Area | Technology |
|---|---|
| Framework | [Next.js 16](https://nextjs.org) (App Router, Turbopack, Cache Components), [React 19](https://react.dev), TypeScript |
| UI | [Tailwind CSS 4](https://tailwindcss.com), [shadcn/ui](https://ui.shadcn.com) on [Base UI](https://base-ui.com), [lucide](https://lucide.dev) icons, Geist font |
| State and validation | [Zustand](https://zustand.docs.pmnd.rs), [Zod 4](https://zod.dev) |
| Drag and drop | [dnd-kit](https://dndkit.com) |
| Backend | [Supabase](https://supabase.com): Postgres with RLS, Auth (Google), Storage, Edge Functions |
| Import | [unpdf](https://github.com/unjs/unpdf) (PDF), [mammoth](https://github.com/mwilliamson/mammoth.js) (DOCX), [Google Gen AI SDK](https://github.com/googleapis/js-genai) (optional AI and OCR) |
| Export | [@react-pdf/renderer](https://react-pdf.org), [docx](https://docx.js.org) |
| Tests | [Vitest](https://vitest.dev) + Testing Library, [Playwright](https://playwright.dev) |
| Hosting and CI | [Vercel](https://vercel.com), GitHub Actions |

## Getting started

### Requirements
- Node.js 20 or newer, and npm
- A Supabase project for development. **Use a staging project, never production.**
- Optional: a Google Gemini API key for AI reading and OCR during import

### 1. Install

```bash
git clone https://github.com/azrulspace/ats-cv-resume.git
cd ats-cv-resume
npm install
```

### 2. Set up the database

In the Supabase dashboard of your **staging** project, open **SQL Editor** and run these files in order:

1. `supabase/migrations/20261204000000_baseline_v1_0.sql`
2. `supabase/migrations/20261205000000_v1_2_import_and_safe_create.sql`

Then turn on Google sign-in and add `http://localhost:3000/auth/callback` to the redirect URLs. The full guide is [docs/STAGING_SETUP.md](docs/STAGING_SETUP.md).

### 3. Add environment variables

Copy [`.env.example`](.env.example) to `.env.local` (names and placeholders only) and fill in the staging values:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<your-staging-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<staging publishable key>
# Optional: AI reading and OCR for imports (free tier = test mode, sample CVs only)
GEMINI_API_KEY=<your key>
```

`.env*` files are git-ignored. Never commit keys. All variables are explained in [docs/ENVIRONMENT_CONFIGURATION.md](docs/ENVIRONMENT_CONFIGURATION.md).

### 4. Run

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Use `localhost` rather than `127.0.0.1` so Google sign-in returns to the right address.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` / `npm start` | Make a production build and run it |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, without output |
| `npm test` | Unit and component tests (Vitest) |
| `npm run test:e2e` | Browser tests (Playwright) on desktop and phone, against the staging database |

## Testing

- **Unit and component tests** (`tests/unit`) cover entry order, drag and drop on all three levels, autosave, preview order and page breaks, import parsing and grounding, the import pipeline, the section registry and safe redirects. One test fails if the admin key is ever used again.
- **Browser tests** (`tests/e2e`) build the app into `.next-e2e` and run it against the staging database. They refuse to run against production. Signed-in tests need a staging test user in `.env.e2e.local`:

  ```bash
  E2E_SUPABASE_URL=...            # staging
  E2E_SUPABASE_PUBLISHABLE_KEY=...
  E2E_USER_EMAIL=...              # staging test user
  E2E_USER_PASSWORD=...
  ```

  They cover the editor (create, edit, reorder, reload, export), import (DOCX and PDF, file deletion verified), writing tips, and the phone builder (Pixel 7, real touch events).
- **CI** (`.github/workflows/ci.yml`) runs lint, typecheck, unit tests and the build on every push and pull request.

Every test case and its current status is listed in [docs/TEST_CASES.md](docs/TEST_CASES.md).

## Project structure

```text
.
├── src/
│   ├── app/                  Routes
│   │   ├── (public)/         Landing page, login
│   │   ├── (auth)/           Dashboard, resume editor, settings (signed in)
│   │   ├── api/imports/      Import pipeline (create job, process, status)
│   │   └── auth/callback/    Google sign-in callback
│   ├── components/
│   │   ├── brand/            Ordalincv logo
│   │   ├── landing/          Landing page illustrations and product demos
│   │   ├── theme/            Theme switch and hook
│   │   ├── dashboard/        Resume list, new-resume and import dialogs
│   │   ├── resume/
│   │   │   ├── builder/      Builder layout (desktop + phone), sidebar, editor
│   │   │   ├── forms/        One form per section type
│   │   │   ├── dnd/          Sortable lists (sections, entries, bullets)
│   │   │   ├── preview/      Paginated live preview
│   │   │   └── guidance/     Writing tips
│   │   └── ui/               shadcn components on Base UI
│   ├── hooks/                Autosave, ATS checks, media query
│   ├── lib/
│   │   ├── sections/         Section registry with Zod schemas
│   │   ├── supabase/         Browser/server clients, resume API
│   │   ├── resumes/          Transactional resume creation
│   │   ├── import/           Parsers, rule-based reader, AI providers, pipeline
│   │   ├── export/           PDF and DOCX
│   │   ├── store/            Zustand store
│   │   └── theme.ts          Theme preference and the pre-paint script
│   ├── types/                Resume and database types
│   └── proxy.ts              Session refresh and route protection
├── supabase/
│   ├── migrations/           Database schema, applied in order
│   ├── functions/            import-sweeper (scheduled cleanup)
│   ├── seed/ tests/ introspection/   Staging-only data, RLS tests, read-only schema report
│   └── legacy/               SQL from version 1.0 (history, never run)
├── tests/                    unit/, e2e/, fixtures/ (fictional sample resumes)
├── docs/                     Product spec, plans, data model, test cases, setup guides, images,
│                             and each version's planning package (docs/version 1.2.2/)
├── AGENTS.md                 Rules for AI coding agents working on this repo
└── CHANGELOG.md              Detailed change log
```

## Environments and releases

| Environment | URL | Branch | Database |
|---|---|---|---|
| Production | [ordalincv.vercel.app](https://ordalincv.vercel.app) | `main` | Production Supabase project |
| Staging | Vercel preview of `staging` | `staging` | Separate staging Supabase project |
| Local | http://localhost:3000 | any | Staging Supabase project |

```mermaid
flowchart LR
  F["feature/*"] -- "lint · types · tests · build · e2e" --> S["staging<br/>tag v1.2.0-beta.N"]
  S -- "owner tests the preview" --> A{Approved?}
  A -- yes --> M["main<br/>tag v1.2.0"]
  M --> P[Production deploy]
```

Database changes are new files in `supabase/migrations/`. They're applied on staging first, and on production only after a verified full backup ([docs/DATABASE_SETUP.md](docs/DATABASE_SETUP.md)).

## Privacy and security

- **Your data is yours:** Row Level Security on every table and on storage folders. Requests always run as the signed-in user.
- **Imported files are temporary:** originals go to a private bucket and are deleted, with the deletion verified, as soon as the import ends. A scheduled job removes anything left after 60 minutes. Only the resume details are kept.
- **AI only with consent:** resume content goes to the AI provider only when you tick "Use AI to read my resume". Resume content is never written to logs.
- **No secrets in the browser:** the Gemini key is server-only and AI usage is limited per user in the database. The app doesn't use the Supabase admin key.

## Version history

The full details are in [CHANGELOG.md](CHANGELOG.md).

| Version | Date | Highlights |
|---|---|---|
| **1.4.1** | 2026-12-11 | **Resume improvement workflow:** summary and PRAQ experience review against the Builder's Writing tips, resume length, career level with salary benchmarks (Singapore and Malaysia added), Resume Library and save-on-upload, real progress, outdated-report detection and history, report panel in the Resume Builder with confirmed apply and undo. |
| **1.4.0** | 2026-12-09 | **Release consolidation:** regression, security, performance and migration review of 1.3.2–1.3.5; security headers; quota rollover tests; `.env.example`; release guide ([docs/RELEASE_1.4.0.md](docs/RELEASE_1.4.0.md)). |
| **1.3.5** | 2026-12-09 | **Salary and career insights:** local and international pay benchmarks from official statistics with sources, dates and an ECB rupiah conversion, honest "insufficient data", and AI career positioning grounded in CV quotes. |
| **1.3.4** | 2026-12-09 | **AI resume analysis:** rubric scores with evidence, an overall score computed by the app, rewrites, an action plan, saved reports and a PDF. |
| **1.3.3** | 2026-12-09 | **English and Indonesian:** the whole app in both languages, a static Indonesian landing page, and a separate resume document language. |
| **1.3.2** | 2026-12-09 | **AI foundation and better import:** Google Gemini for AI reading and OCR, a review step before the resume is created, monthly AI limits per user, a safety switch that keeps AI off in production on the free tier, and fixes to the rule-based reader (company vs city, degree vs field, third school, certificate issuer). |
| **1.3.1** | 2026-12-06 | **Fixes from owner testing:** Google account chooser on every sign-in, one "New resume" chooser on the dashboard, empty resumes are not kept, dashboard list always fresh, clearer ATS chip and new-resume card, theme switch back in the editor. |
| **1.3.0** | 2026-12-06 | **Visual and UX overhaul:** calmer editor header with an ATS score popover, section headers, entry cards with menus, lighter bullet editing, skill tags, writing tips in a side sheet, a real preview canvas, and a dashboard with real page thumbnails, search and sort. |
| **1.2.2** | 2026-12-06 | **Layout refinement:** clearer PDF header, page breaks that keep headings and entries together, no hyphenation, GitHub and other links in the PDF, one spacing system for preview and PDF. **New look:** Ordalincv design system (Vercel-inspired, original artwork), **Light / Dark / System themes** with the CV paper always white, a redesigned landing page (illustrations, product demos, FAQ), new logo and name. Import: *Try again* and *Remove*. Accessibility: contrast and keyboard fixes. |
| **1.2.0** | 2026-12-06 | **Import** existing PDF/DOCX resumes (rule-based reader, optional AI and OCR, never invents content, original files deleted). **Writing tips** for Summary and Work Experience. **Drag and drop** for sections, entries and bullets (mouse, touch, keyboard). **Autosave v2** (only changes, retry, offline state). **Paginated preview** that matches the PDF, 20/40/40 desktop layout. **Phone layout** for the builder. Security: no admin key, transactional creation, safe redirects. Faster editor loading and a code cleanup. |
| 1.2.0-beta.1 | 2026-12-05 | Staging test build: import, writing tips, drag and drop, autosave v2, paginated preview. |
| 1.2.0-alpha.1 | 2026-12-05 | Staging test build: test suites and CI, admin key removed, three-level drag and drop. |
| **1.0.0** | 2026-12-04 | First public release: Google sign-in, dashboard (create, rename, duplicate, delete), builder with 14 section types, live preview, PDF and DOCX export, autosave, ATS checks, landing page. |

## Known limitations and roadmap

- **PDF font:** the PDF uses built-in Helvetica or Times, so its page count can differ slightly from the preview.
- **AI reading and OCR** need `GEMINI_API_KEY` on the server. Without it, scanned PDFs are refused with a clear message. In production AI stays off until Gemini billing is enabled (`GEMINI_PAID_TIER=true`): the free tier must not receive personal data.
- **Scheduled cleanup** of leftover import files (`supabase/functions/import-sweeper`) isn't deployed yet; files are still deleted at the end of every import.
- **Terms and Privacy pages** don't exist yet, so the site doesn't link to any.
- Planned: deleting and renaming sections, multiple custom sections, undo for deletes, more templates.

## License

The code is released under the [MIT License](LICENSE).

The salary data in `src/lib/salary/data/` comes from official statistics and keeps its own terms, which the MIT License does not change:
- **BLS OEWS** (United States): public domain; cite BLS as the source.
- **ONS ASHE** (United Kingdom): [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).
- **ECB euro reference rates**: free to reuse with attribution; published for information only.
- **BPS Sakernas** (Indonesia): attribute Badan Pusat Statistik (bps.go.id) as the source.

The name and logo "Ordalincv" are not licensed for use as the name of a derived product.

## Documentation

| Document | What's inside |
|---|---|
| [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md) | What the product does, UX behavior and scope |
| [docs/PLANS.md](docs/PLANS.md) | Architecture, audit findings, risks, phases |
| [docs/DATA_MODEL.md](docs/DATA_MODEL.md) | Schema, RLS, RPCs, section content, adding a section type |
| [docs/TEST_CASES.md](docs/TEST_CASES.md) | Every test case and its status |
| [docs/STAGING_SETUP.md](docs/STAGING_SETUP.md) | Set up the staging Supabase project and Vercel preview |
| [docs/ENVIRONMENT_CONFIGURATION.md](docs/ENVIRONMENT_CONFIGURATION.md) | Environment variables per environment |
| [docs/DATABASE_SETUP.md](docs/DATABASE_SETUP.md) | Migrations, backups, production rules |
| [docs/RELEASE_1.4.0.md](docs/RELEASE_1.4.0.md) | 1.4.0 migrations, AI configuration, quota policy, privacy, known limitations, deployment checklist, rollback |
| [docs/SALARY_DATA.md](docs/SALARY_DATA.md) | Salary data sources, coverage and refresh |
| [AGENTS.md](AGENTS.md) | Working rules for AI coding agents |

---

<div align="center">
<sub>Built with Next.js and Supabase · © 2026 Ordalincv · MIT License</sub>
</div>
