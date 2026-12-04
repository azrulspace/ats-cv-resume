# ResumeATS — Product Specification

> Version: V1.0 (shipped) → V1.1 (hardening, pending approval)
> Last updated: 2026-12-04
> Related: [PLANS.md](PLANS.md) · [DATA_MODEL.md](DATA_MODEL.md) · [TEST_CASES.md](TEST_CASES.md) · [AGENTS.md](AGENTS.md) · [STAGING_SETUP.md](STAGING_SETUP.md)

## 1. Product overview

ResumeATS is an ATS-first resume builder. Users sign in with Google, build one or more resumes in a structured editor, see a live Harvard-style preview, and export a text-based PDF or an editable DOCX.

**Live:** https://ordalincv.vercel.app

### Target users

- Job seekers applying to corporate or academic roles
- Professionals updating a CV
- Recent graduates and career changers

### Positioning

A modern editing experience that produces a conservative, recruiter-ready, machine-readable document.

## 2. Two design systems (never mix them)

| | Application UI | Generated document |
|---|---|---|
| Purpose | Editing comfort | Recruiter + ATS readability |
| Style | Modern SaaS, neutral palette, one accent, subtle motion | Harvard style, black on white |
| Layout | Multi-panel, responsive | Single column |
| Decoration | Icons, badges, color allowed | No icons, images, color, tables or columns |
| Fonts | Geist | Calibri, Arial, Helvetica, Georgia or Times New Roman |

## 3. Scope

### V1.0 (shipped)

- Google sign-in via Supabase, protected routes
- Dashboard: create, open, rename, duplicate and delete resumes
- Builder with 6 default and 8 optional section types
- Entry add, edit and delete, plus drag-and-drop for sections and entries
- Section show/hide
- Live HTML preview with zoom, A4 or US Letter, 5 fonts
- Autosave with status indicator
- Completion score and rule-based ATS checks
- PDF export (@react-pdf/renderer) and DOCX export (docx)
- Landing page

### V1.1 (hardening, proposed; see PLANS.md)

Fixes and gaps found in the 2026-12-04 audit:

- Entry order persists after reload (currently lost, see `PLANS.md` §3, finding F1)
- Delete and rename sections; allow more than one custom section
- Keyboard-accessible drag and drop
- Undo for deletes
- PDF matches the preview: embedded fonts, sensible page breaks, page-break markers in the preview
- Transactional, conflict-safe autosave that doesn't rewrite the whole resume on every keystroke
- No service-role key in the request path

### Out of scope (V1.x)

Multiple visual templates, AI writing, public share links, cover letters, payments, team accounts, resume import from PDF or LinkedIn.

## 4. Routes

| Route | Purpose | Auth | Rendering |
|---|---|---|---|
| `/` | Landing page | Public | Static |
| `/login` | Google sign-in; logo links to `/` | Public; signed-in users are redirected to `/dashboard` | Static |
| `/auth/callback` | OAuth code exchange | Public | Dynamic route handler |
| `/dashboard` | Resume list and management | Required | Partial prerender |
| `/resume/[id]/edit` | Builder | Required, owner only | Partial prerender |
| `/settings` | Profile and sign out | Required | Partial prerender |
| `/resume/new` | **Remove in V1.1** (creates data on GET, see finding F7) | Required | — |

Unauthenticated access to a protected route redirects to `/login` (in `src/proxy.ts` and again in the `(auth)` layout). Sign out does a full page load to `/`.

## 5. User journey

```
Landing ──Get Started──▶ /login ──Google──▶ Google consent ──▶ /auth/callback
                                                                    │
                                   ┌────────────────────────────────┘
                                   ▼
                              /dashboard ──Create resume──▶ /resume/[id]/edit
                                   ▲                              │
                                   │                       edit · reorder · preview
                                   │                              │
                                   └──────── back ◀─────── export PDF / DOCX
```

1. **Landing:** value proposition and "Get Started" (goes to `/login`).
2. **Login:** a single "Continue with Google" button. Errors (`?error=auth_failed`) show inline.
3. **Dashboard:** empty state with a create button for new users; otherwise cards sorted by last edit. Card actions: open, rename, duplicate, delete (with confirmation).
4. **Create resume:** a server action creates the resume with default sections in one transaction, then navigates to the editor.
5. **Builder:** sidebar, editor and preview (§6).
6. **Export:** dropdown in the builder nav with "Download PDF" and "Download DOCX". The file name is based on the resume title.

## 6. Builder behavior

### Layout

| Breakpoint | Layout |
|---|---|
| ≥ 1280 px | Sidebar (224 px) · Editor (flex) · Preview (480 px) |
| 768–1279 px | Sidebar · Editor · Preview (narrower; preview zoom defaults lower) |
| < 768 px | Tabs "Edit" / "Preview"; V1.1 replaces the sidebar with a section picker at the top of the Edit tab |

### Section navigation

- Clicking a section in the sidebar shows its form in the editor. One section is shown at a time.
- Each row has a drag handle, the title, a show/hide toggle and (V1.1) a completion dot: empty, partial or complete.
- Personal Information is always first and can't be hidden, moved or deleted (V1.1 enforces this).

### Add section

"Add section" opens a sheet listing optional section types that aren't in the resume yet. **V1.1:** Custom can be added several times, and each custom section asks for a title.

### Rename and delete section (V1.1)

- Section titles can be edited inline in the editor header. The preview and exports use the custom title.
- Any section except Personal Information can be deleted. Delete removes it immediately and shows an "Undo" toast for 6 seconds; the server delete happens when the toast closes.

### Entries

| Action | Behavior |
|---|---|
| Add | Appends an empty entry, expanded and focused on its first field. Saved immediately so it has a server ID. |
| Edit | Inline fields; every keystroke updates the store, and the preview updates immediately. Autosave persists it. |
| Delete | Removes the entry with an Undo toast (V1.1; currently it deletes immediately with no confirmation). |
| Collapse | The card header toggles the body. The collapsed card shows a label such as "Job title · Company". |
| Reorder | Drag handle, or keyboard (V1.1). The order is reflected in the preview, PDF and DOCX, and persisted. |

Singleton sections (Personal Information, Summary, Skills) have exactly one entry and no add or delete. Skills holds categories, which can be reordered inside the entry.

### Reordering

- **Sections:** drag in the sidebar.
- **Entries:** drag inside the active section's list.
- **Skill categories:** drag inside the Skills entry.
- Each list has its own drag context, and the lists never nest in one context.
- Pointer drag starts after 5 px movement; touch drag after a 200 ms press. Keyboard: focus the handle, Space to pick up, arrow keys to move, Space to drop, Esc to cancel.
- The order updates optimistically. If the save fails, the order rolls back and an error toast appears.

### Autosave

- Changes save 800 ms after the last edit. Structural actions (add, delete, reorder) save immediately.
- Status in the builder nav:

| State | Shown as | When |
|---|---|---|
| Saved | "Saved" | Nothing pending |
| Unsaved | "Unsaved changes" | Edit made, debounce running |
| Saving | Spinner "Saving…" | Request in flight |
| Offline | "Offline — changes kept on this device" | `navigator.onLine` is false |
| Error | "Couldn't save · Retry" | Request failed after retries |
| Conflict | "Edited in another tab · Reload" | Server revision is newer |

- Pending changes are flushed when the tab is hidden or closed. If there are unsaved changes, leaving the page asks for confirmation.

### Completion indicator

A 0–100% score shown in the editor and the nav, based on required fields (DATA_MODEL.md §7). Empty optional sections don't reduce the score.

### ATS checks

A collapsible list grouped by severity:

| Severity | Rules |
|---|---|
| Error | Missing full name; missing or invalid email |
| Warning | Missing phone; invalid URL; experience entry missing title, company or start date; visible section with no entries |
| Tip | Experience entry with no bullets; bullet over 200 characters |

V1.1 adds: duplicate entries, an end date before the start date, and a summary over 1,000 characters.

### Export

- Exports use the same ordered, visible sections and the same title as the preview.
- Hidden sections and empty fields are omitted.
- The PDF is text-based and selectable, with embedded fonts (V1.1) and clickable links.
- The DOCX is editable in Word and Google Docs, uses real heading and bullet styles, and has clickable links.

## 7. Supported sections

| Type | Default | Cardinality | Notes |
|---|---|---|---|
| `personal_info` | Yes | Singleton, fixed first | Name, title, contact, links |
| `summary` | Yes | Singleton | Paragraph and optional highlights |
| `experience` | Yes | Many | Bullets, current-role flag |
| `education` | Yes | Many | GPA, achievements |
| `projects` | Yes | Many | URL, technologies |
| `skills` | Yes | Singleton (categories inside) | Rendered as "Category: a, b, c" |
| `certifications` | Optional | Many | Credential ID, URL |
| `awards` | Optional | Many | |
| `volunteer` | Optional | Many | Bullets |
| `leadership` | Optional | Many | |
| `publications` | Optional | Many | URL |
| `languages` | Optional | Many | Proficiency |
| `references` | Optional | Many | |
| `custom` | Optional | Many entries; **many sections in V1.1** | Heading, subheading, date range, description |

## 8. Document specification (Harvard style)

- Single column, black on white, no graphics
- Margins 0.75–1 in; A4 or US Letter
- Name 18 pt bold, centered; contact line 10 pt, separated by " • "
- Section heading 11 pt bold uppercase with a thin rule below
- Body 10–11 pt; entry header row: role or title left, dates right; organization and location on the next line
- Bullets "•", hanging indent
- Dates "Jan 2022 – Present"
- A section heading never ends a page alone; an entry header is never split from its first line (V1.1)

## 9. Definition of done

### V1.0

- [x] Sign in with Google and reach the dashboard
- [x] Create, rename, duplicate and delete resumes
- [x] Add all 14 section types
- [x] Add, edit and delete entries
- [x] Reorder sections (persisted)
- [x] Show and hide sections
- [x] Live preview
- [x] Download PDF and DOCX
- [x] Data persists across sign out and sign in

### V1.1

- [ ] Entry order persists after reload (F1)
- [ ] Section delete and rename; multiple custom sections
- [ ] Keyboard drag and drop
- [ ] Undo on deletes
- [ ] Conflict-safe, transactional autosave with offline and retry states
- [ ] The PDF uses the same font as the preview, and page breaks follow §8
- [ ] No service-role key used for user requests
- [ ] Automated tests for the critical paths in TEST_CASES.md pass in CI
- [ ] Usable on a 375 px wide phone
