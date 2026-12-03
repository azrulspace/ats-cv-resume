# ATS Resume Builder — Product Specification V1.0

## Product Overview

An ATS-first CV/Resume Builder that helps users create professional, recruiter-friendly, Harvard-inspired resumes. The app is designed for job seekers who want clean, ATS-compatible documents without sacrificing a modern editing experience.

## Target Users

- Job seekers applying to corporate or academic positions
- Professionals updating their CV for new opportunities
- Recent graduates entering the workforce
- Career changers needing a fresh resume

## Product Positioning

A modern, intuitive, and visually engaging resume-building experience that produces clean, professional, ATS-friendly documents.

---

## Core Design Philosophy

### A. Application Interface (SaaS)
- Modern SaaS design language
- Minimal, clean, professional
- Subtle animations and transitions
- Strong information hierarchy
- Comfortable editing workspace
- Neutral palette with one restrained accent

### B. Generated Resume (Document)
- Harvard-inspired professional resume
- Conservative black-and-white typography
- Single-column ATS-friendly layout
- No decorative elements or icons
- Recruiter-ready formatting

These two design systems must NEVER be confused.

---

## V1.0 Feature Scope

### Priority 1 — Core Resume Builder
- Complete resume editor with all sections
- Dynamic section and entry management
- Section and entry drag-and-drop reordering
- Live document preview
- Autosave with status indicators
- PDF export
- DOCX export

### Priority 2 — Authentication & Persistence
- Google OAuth via Supabase
- User profile management
- Resume dashboard (multiple resumes)
- Supabase PostgreSQL persistence
- Row Level Security

### Priority 3 — Landing Page
- Simple, functional landing page
- Primary CTA leading to sign-in
- Product introduction

---

## Application Routes

| Route | Description | Auth Required |
|-------|-------------|---------------|
| `/` | Landing page | No |
| `/login` | Google OAuth sign-in | No |
| `/dashboard` | Resume management dashboard | Yes |
| `/resume/new` | Create new resume (redirects to edit) | Yes |
| `/resume/[id]/edit` | Resume builder workspace | Yes |
| `/settings` | Account settings | Yes |

---

## Supported Resume Sections

| # | Section | Default | Notes |
|---|---------|---------|-------|
| 1 | Personal Information | Required | Always first |
| 2 | Professional Summary | Yes | |
| 3 | Work Experience | Yes | Multiple entries |
| 4 | Education | Yes | Multiple entries |
| 5 | Projects | Yes | With URL support |
| 6 | Skills | Yes | Categorized |
| 7 | Certifications | Optional | |
| 8 | Awards & Honors | Optional | |
| 9 | Volunteer Experience | Optional | |
| 10 | Leadership & Activities | Optional | |
| 11 | Publications | Optional | |
| 12 | Languages | Optional | |
| 13 | References | Optional | Hidden by default |
| 14 | Custom Section | User-created | Flexible schema |

---

## Resume Builder Layout (Desktop)

```
┌─────────────────────────────────────────────────────────────────┐
│  NAV BAR — Resume title | Save status | Export buttons           │
├──────────────┬──────────────────────────┬───────────────────────┤
│  LEFT PANEL  │    CENTER EDITOR          │   RIGHT PREVIEW       │
│  280px       │    flex-1                 │   420px               │
│              │                           │                       │
│  Section     │  Dynamic form panels      │  Live Harvard-style   │
│  navigation  │  for active section       │  document preview     │
│              │                           │                       │
│  Drag        │  Entry cards with         │  Zoom controls        │
│  handles     │  CRUD actions             │  Page navigation      │
│              │                           │  Download buttons     │
│  Completion  │  Add entry button         │                       │
│  badges      │                           │                       │
└──────────────┴──────────────────────────┴───────────────────────┘
```

---

## Document Specifications (Harvard Style)

- Single-column layout
- Black text on white background
- Font: Arial or Calibri, 10–11pt body
- Name: 16–20pt
- Section headings: 11–12pt, bold, with horizontal rule
- Consistent margins (1 inch standard)
- Reverse chronological ordering
- Standard bullet points (•)
- No images, icons, graphics, or color

---

## ATS Readiness Checks

Rule-based validation checks:
- Missing contact information fields
- Invalid email format
- Invalid URL format
- Missing job titles or company names
- Missing experience date ranges
- Empty descriptions
- Duplicate entries
- Overly long bullet points (>200 chars)
- Empty visible sections

---

## Definition of Done — V1.0

A user can:
- [ ] Visit landing page and sign in with Google
- [ ] Access their personal resume dashboard
- [ ] Create multiple resumes
- [ ] Add all 14 supported section types
- [ ] Add, edit, delete, and reorder entries
- [ ] Reorder sections via drag-and-drop
- [ ] Hide/show sections in the preview
- [ ] See a live-updating resume preview
- [ ] Download a valid PDF
- [ ] Download an editable DOCX
- [ ] Resume data persists after logout/login
- [ ] Interface works on desktop, tablet, and mobile
