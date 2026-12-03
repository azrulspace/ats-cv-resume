# ATS Resume Builder — Implementation Plan

## Phase Status

| Phase | Description | Status |
|-------|-------------|--------|
| 1 | Repository Audit & Architecture | ✅ Complete |
| 2 | Project Init, Design System & App Shell | 🔄 In Progress |
| 3 | Authentication & Database | ⏳ Pending |
| 4 | Resume Builder — Sections & Forms | ⏳ Pending |
| 5 | Live Preview & Export | ⏳ Pending |
| 6 | Autosave & Validation | ⏳ Pending |
| 7 | Testing & Polish | ⏳ Pending |
| 8 | Landing Page | ⏳ Pending |

---

## Phase 2: Project Init, Design System & App Shell

### Tasks
- [x] Initialize Next.js 14 with App Router, TypeScript, Tailwind
- [x] Install all core dependencies
- [ ] Configure Tailwind design tokens (colors, fonts, spacing)
- [ ] Initialize shadcn/ui and add all required components
- [ ] Create global CSS variables and typography
- [ ] Build app shell layouts (public + authenticated)
- [ ] Build navigation bar component
- [ ] Build responsive sidebar
- [ ] Build resume editor three-panel layout
- [ ] Create TypeScript type definitions
- [ ] Configure path aliases and utilities

### Key Files
```
src/
  app/
    layout.tsx
    (public)/layout.tsx
    (auth)/layout.tsx
  components/
    ui/          # shadcn auto-generated
    layout/
      Navbar.tsx
      Sidebar.tsx
      ResumeEditorLayout.tsx
  lib/
    utils.ts
  types/
    resume.ts
    database.ts
```

---

## Phase 3: Authentication & Database

### Tasks
- [ ] Create Supabase project (manual step — user provides credentials)
- [ ] Configure environment variables
- [ ] Set up Supabase client (browser + server)
- [ ] Configure Supabase SSR middleware
- [ ] Run database migration (SQL from DATA_MODEL.md)
- [ ] Implement Google OAuth flow
- [ ] Build /login page
- [ ] Build auth callback handler
- [ ] Protect authenticated routes in middleware
- [ ] Build user profile hooks
- [ ] Build /dashboard page
- [ ] Resume CRUD operations (create, read, update, delete)
- [ ] Duplicate resume functionality
- [ ] Resume cards with metadata

### Key Files
```
src/
  app/
    login/page.tsx
    auth/callback/route.ts
    (auth)/
      dashboard/page.tsx
      settings/page.tsx
  lib/
    supabase/
      client.ts
      server.ts
      middleware.ts
  middleware.ts
```

---

## Phase 4: Resume Builder

### Tasks
- [ ] Resume store with Zustand
- [ ] Resume editor layout (3 panels)
- [ ] Section navigation sidebar
- [ ] Section list with drag-and-drop (dnd-kit)
- [ ] Add/remove sections
- [ ] Section visibility toggle
- [ ] Section collapse/expand
- [ ] Personal Information form
- [ ] Professional Summary form
- [ ] Work Experience form + entry management
- [ ] Education form + entry management
- [ ] Projects form + entry management (with URL)
- [ ] Skills form + category management
- [ ] Certifications form
- [ ] Awards & Honors form
- [ ] Volunteer Experience form
- [ ] Leadership & Activities form
- [ ] Publications form
- [ ] Languages form
- [ ] References form
- [ ] Custom Section form
- [ ] Entry-level drag-and-drop
- [ ] Entry CRUD (add, edit, delete, duplicate)
- [ ] Expandable/collapsible entry cards
- [ ] Form validation with Zod + React Hook Form

### Key Files
```
src/
  app/(auth)/resume/[id]/edit/page.tsx
  components/resume/
    builder/
      ResumeBuilder.tsx
      SectionSidebar.tsx
      SectionNavItem.tsx
      EditorPanel.tsx
      SectionEditor.tsx
      EntryList.tsx
      EntryCard.tsx
      forms/
        PersonalInfoForm.tsx
        SummaryForm.tsx
        ExperienceForm.tsx
        ExperienceEntryForm.tsx
        EducationForm.tsx
        ProjectsForm.tsx
        SkillsForm.tsx
        CertificationsForm.tsx
        AwardsForm.tsx
        VolunteerForm.tsx
        LeadershipForm.tsx
        PublicationsForm.tsx
        LanguagesForm.tsx
        ReferencesForm.tsx
        CustomSectionForm.tsx
  lib/store/
    resumeStore.ts
  lib/validations/
    sections.ts
```

---

## Phase 5: Live Preview & Export

### Tasks
- [ ] Resume document renderer (Harvard style)
- [ ] Section renderers for all 14 section types
- [ ] Live preview panel with Zoom controls
- [ ] Page boundary visualization
- [ ] A4 / US Letter support
- [ ] PDF export using @react-pdf/renderer
- [ ] DOCX export using docx package
- [ ] Project URL hyperlinks in PDF and DOCX
- [ ] Multi-page handling

### Key Files
```
src/
  components/resume/
    preview/
      ResumePreview.tsx
      PreviewControls.tsx
      DocumentPage.tsx
      sections/
        PersonalInfoSection.tsx
        SummarySection.tsx
        ExperienceSection.tsx
        ... (one per section type)
  lib/export/
    pdfExport.ts
    docxExport.ts
    documentHelpers.ts
```

---

## Phase 6: Autosave & Validation

### Tasks
- [ ] Debounced autosave hook (800ms)
- [ ] Save status indicator (Saving... / Saved / Error)
- [ ] Retry logic on save failure
- [ ] Completion indicator calculation
- [ ] ATS readiness checker (rule-based)
- [ ] ATS warnings display
- [ ] Error boundaries
- [ ] Offline detection

---

## Phase 7: Testing & Polish

### Tasks
- [ ] Test all CRUD flows
- [ ] Test drag-and-drop section and entry ordering
- [ ] Test PDF export with long resumes
- [ ] Test DOCX export
- [ ] Test responsive layouts (mobile, tablet, desktop)
- [ ] Test authentication edge cases
- [ ] Fix visual bugs
- [ ] Performance optimization (memoization, lazy loading)

---

## Phase 8: Landing Page

### Tasks
- [ ] Hero section with CTA
- [ ] Feature highlights
- [ ] Sign in with Google button
- [ ] Footer

---

## Technical Decisions

| Decision | Choice | Reason |
|----------|--------|--------|
| PDF Generation | @react-pdf/renderer | Proper text-based PDF, ATS-safe |
| State Management | Zustand | Simple, TypeScript-friendly, no boilerplate |
| Drag & Drop | dnd-kit | Accessible, performant, works with shadcn |
| Form Management | React Hook Form + Zod | Performance, validation, TypeScript |
| Auth | Supabase Google OAuth | Simple, integrated with DB |
| ORM | Supabase JS Client | Direct, typed, no extra layer needed |

---

## Risk Register

| Risk | Impact | Mitigation |
|------|--------|-----------|
| PDF formatting inconsistencies | High | Use @react-pdf/renderer, test extensively |
| dnd-kit conflicts in nested lists | Medium | Separate DndContext per level |
| Autosave race conditions | Medium | Debounce + optimistic updates + server timestamps |
| Supabase RLS blocking legitimate queries | Medium | Test all policies in dev |
| DOCX hyperlink rendering | Low-Medium | Use docx ExternalHyperlink type |
| Large resumes causing layout overflow | Medium | CSS page-break utilities, preview pagination |

---

## Environment Variables Required

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
# Server-side only (never expose to client):
SUPABASE_SERVICE_ROLE_KEY=
```
