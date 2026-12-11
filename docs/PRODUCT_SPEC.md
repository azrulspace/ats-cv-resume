# ResumeATS — Product Specification

> Version: V1.0 (shipped) → V1.1 (hardening, pending approval)
> Last updated: 2026-12-04
> Related: [PLANS.md](PLANS.md) · [DATA_MODEL.md](DATA_MODEL.md) · [TEST_CASES.md](TEST_CASES.md) · [AGENTS.md](../AGENTS.md) · [STAGING_SETUP.md](STAGING_SETUP.md)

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
| Style | Ordalincv design system (1.2.2): neutral canvas/ink, fine edges, blueprint-blue accent; Light, Dark or System theme | Harvard style, black on white |
| Theme | Follows the user's choice | **Always light paper** (white page, dark text, `color-scheme: light`) in every app theme, including thumbnails; PDF/DOCX never depend on the theme |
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

### V1.2.0 (in progress on staging; see PLANS.md §8)

- **Two ways to create a resume.** "Create New Resume" asks: **Start from scratch** (six default sections) or **Import existing resume**.
- **Import (PDF or DOCX, up to 10 MB and 10 pages).** The user picks or drops a file and may tick **"Use AI to read my resume"** (off by default). The privacy text says what is sent to the AI provider (Google Gemini since 1.3.2) and that the original is deleted when the import ends, whether it succeeds or fails. The file goes straight from the browser to private storage. A progress list shows the step the server reports: Upload file, Check the file, Read the text, Read scanned pages (OCR, only for scanned PDFs), Find your information, Create your resume. Errors name the problem and what to do (password-protected, damaged, scanned without AI, too many pages, too large, wrong type, nothing found, too many imports in an hour).
- **Hybrid reading:** a rule-based reader (English and Indonesian headings) always runs; with consent, the AI (Google Gemini since 1.3.2) extracts structured data and reads scanned PDFs. Only text found in the file is kept: anything the AI returns that isn't in the file is dropped and the user is told. Nothing is translated, rewritten or guessed; missing data stays empty.
- **Review:** the new resume opens in the editor with a banner listing what to check (missing name or contact, entries without dates, OCR used, values left out) and confirming the original file was deleted. Everything is editable as usual.
- **Writing tips:** a "Writing tips" button beside Professional Summary and in Work Experience opens a dialog with the formula, tips and examples for beginners and fresh graduates (detailed with each part marked, and concise). Summary: Professional Identity + Years/Scope of Experience + Core Expertise + Business/User Impact + Leadership. Work Experience: PRAQ, Problem + Role/Responsibility + Action + Qualitative Result. Examples are never inserted into the resume.
- **Three-level drag and drop** (sections, entries, bullets) with mouse, touch and keyboard; autosave v2.

### V1.4.1 (resume improvement workflow)

**Final workflow (supersedes the points below where they differ):**
- *Use case A:* choose a resume in the Resume Library list on Analysis → tick consent → Analyze → progress → report → one **Open Editor** button → the editor with the **AI report** panel open beside the resume.
- *Use case B:* on Analysis, upload a PDF or Word file → it is imported into the Resume Library (a normal resume with its own id; AI reading if consent is ticked first) and selected → tick consent → Analyze → same as A. A failed analysis leaves the resume in the library for another try; the original file is deleted after reading (unchanged privacy rule).
- The standalone Salary page is removed; salary is the **Career Level & Salary Snapshot** in each report (detected level, country selector, monthly min–median–max from official statistics, or a single published value, or "no reliable data").
- Summary length guide: 300–500 characters recommended (under 250 too short, over 600 too long). PRAQ Q = Quantitative / Qualitative Result. Skills grouped into categories (listed / shown in experience / suggested to develop).
- Builder panel tabs: Overview, Summary, Experience, Skills, Sections, Salary; Copy everywhere, Apply only with confirmation.


- **Two clear entry points** on Analysis: *Analyze from Resume Library* (a searchable list with each resume's last edit, last analysis and an "edited since its last analysis" note; nothing is copied) and *Upload CV / Resume (PDF or Word)*. An upload asks, with no default, whether to **save it to the Resume Library** (an editable resume made from the file's text with basic reading; the original file is never kept) or **only analyze it** (the file is deleted right after reading; only the report is saved).
- **Real progress:** the server streams each step (checking, reading the text, structure, saving to the library, summary and experience, scores and career level, salary matching, building and saving the report). A step is marked done only when it has finished; the percentage counts finished steps. Errors stop at the step that failed with Try again; a retry after a lost connection can't charge twice; if an upload was saved but the analysis failed, the user can analyze the saved resume (not counted). Double submission is blocked.
- **Professional Summary** is checked against the Builder's own Writing tips formula (Professional Identity, Years / Scope of Experience, Core Expertise, Business / User Impact, Leadership): status, quotes found in the resume, explanation and a recommendation for each; words, sentences and characters against the Builder's range (2–4 sentences, 40–90 words; the Builder has no character limit, so characters are shown for information); a suggested summary built only from facts in the resume.
- **Resume length:** page count from the PDF itself, from the page count Word saved in a DOCX, or from the builder preview (analysis started in the builder); otherwise "not measured". Guideline: 1–2 pages recommended, 3 review, 4–5 optimize, longer by context (academic CVs and executive profiles judged by context).
- **Work experience:** every role with dates and duration (code), type, relevance, a suggested action (keep, shorten, consolidate, move, consider removing: only a suggestion, nothing is removed), repetition and impact notes; every bullet against PRAQ (Problem, Role / Responsibility, Action, Qualitative Result) with what is missing, a rewrite that adds no facts (placeholders in brackets) and why it is better; a prioritised plan and ways to cut unnecessary content.
- **Career Level & Market Salary Insights** (replaces "Salary estimates" in the report): the estimated level (entry, junior, mid, senior, lead, manager) with confidence, reasoning, quotes, limitations, the possible next level and gaps; total experience from the dates (overlaps counted once) is context, never the only criterion. The salary cards start from the inferred role and level (an *Adjust* button reveals the pickers); the user only switches countries.
- **Salary coverage:** Singapore (MOM Occupational Wage Survey, monthly gross percentiles) and Malaysia (DOSM Salaries & Wages Survey, median and mean by major group) added to Indonesia, the US and the UK, for the local and international cards. Other countries show *Insufficient data* with the list of countries that have data; never another country's figure. Experience levels gain Junior and Manager.
- **Report versions:** every report records which resume version it read. The report page and the builder say **Analysis outdated** when the resume changed, keep the report in history, and offer *Analyze the latest version*. Reports of the same resume are listed on the report page and in the builder.
- **Resume Builder panel:** an *Analysis* button (with the latest score) opens the report beside the editor, non-modal and closable: freshness, *Open full report*, analyze again (consent first), what to fix first with *Go to section*, key issues, the summary review and bullet rewrites. *Apply* replaces the text only after a confirmation that shows both versions, and *Undo* restores it; a suggestion whose text is no longer in the resume can only be copied.
- **Dates checked in code:** the app finds every date in the resume and tells the model which (if any) are after today. When none is, AI remarks calling a date "future" or a "typo" are removed and the report says so.
- Reports from before 1.4.1 show their sections as before and explain that the new ones need a new analysis.

### V1.3.2 (AI foundation and import review)

- **Review before saving.** After the file is read, the dialog shows what was found: personal details and summary (editable), one line per entry with a checkbox to leave it out, skills count, warnings. Empty fields say "Not found in your file"; fields the AI marked as uncertain say "Please check: …". **Create resume** saves; **Cancel import** saves nothing. The original file is already deleted at this point. A review left open for 60 minutes expires.
- **AI limits.** 5 AI imports and 3 AI analyses per user per calendar month (UTC; only successful runs count), one AI task at a time, 10 attempts per day. The import dialog shows "AI readings left this month: n of 5 (resets <date>)". When the limit is reached the file is still imported with basic reading and the user is told why.
- **Free tier.** Without Gemini billing, AI is off in production; on staging and locally it runs in test mode: testers use sample CVs only. From 1.4.0 the app shows no free-tier notice to users (the owner's decision: users don't need to know the billing tier); production stays protected because AI is off there without `GEMINI_PAID_TIER=true`.

### V1.3.5 (salary and career insights)

- **Salary** (top navigation, and on every analysis report): a **Local market estimate** (Indonesia, by province, with an optional industry comparison) and an **International market estimate** (United States or United Kingdom, national), shown as separate cards. The user confirms the role (27 job families, pre-filled from the resume title or the analysis), experience level and employment type; for international, the target country and whether they'd relocate or work remotely from Indonesia.
- **Numbers only from official statistics** (BPS Sakernas, US BLS OEWS, UK ONS ASHE), calculated in code; never from AI. Next to every number: source and link, data period and retrieval date, geography, benchmark occupation, currency, pay period, net or gross, population covered, licence, confidence and caveats. Indonesia shows an average (no range is published); the US and UK show the median, the middle 50 % and the 10th–90th percentile.
- **Insufficient data** instead of a number when a country, role, employment type or cell isn't covered (other countries, contractors, suppressed cells). US figures are never shown as a universal international salary.
- **Currency conversion** to IDR with a dated ECB reference rate, computed in code; the rate, its date and source are shown, and the conversion is labelled indicative (not a cost-of-living or market adjustment).
- **Experience level** is context only: the sources don't split pay by experience, so the card gives a rule of thumb, never an adjusted number.
- **Freshness:** stale benchmarks (older than the refresh window) and stale exchange rates (older than 14 days) show a warning. Sources, coverage and refresh cadence: [SALARY_DATA.md](SALARY_DATA.md).
- **Career positioning** (analysis reports from 1.3.5, same AI call, no extra request): what the resume shows today, the CV quotes it is based on, up to three possible next roles with the gaps to close, and the context that would sharpen the guidance. Labelled as guidance, not a prediction; no promises of roles, promotions or pay. Kept only when backed by quotes found in the CV.
- **What could strengthen market positioning?** Up to five concrete changes, each with a reason. AI text that mentions pay figures is removed.
- Reports saved before 1.3.5 show the salary cards and a note to run a new analysis for career guidance. The report PDF includes career positioning and market positioning; it doesn't include salary estimates.

### V1.3.4 (AI resume analysis)

- **Analysis** (top navigation, or *Analyze with AI* on a resume card): a general review of one of the user's resumes or an uploaded PDF/DOCX (up to 10 MB). No job description. The user picks the report language (English or Indonesian) and must tick consent to send the text to Google Gemini. 3 successful analyses per month (`AI_ANALYSIS_MONTHLY_LIMIT`); failures aren't counted.
- **Report:** overall score and label, assessment coverage and limitations, eight category scores with rationale, evidence, strengths, issues and recommendations, overall strengths and weaknesses, fact-preserving rewrites (missing numbers as `[placeholders]`), a prioritized action plan, links to the matching builder section (resume sources), and score label definitions. Ordalincv's own rubric: never presented as an official ATS score or a hiring guarantee.
- **History:** saved reports are listed newest first; opening one reads the database only (no AI, no quota). Reports can be deleted. **Download PDF** builds a print-friendly PDF from the saved report in the report's language (standard Helvetica font; characters outside Western European text are replaced).
- Score labels: 90–100 Excellent, 80–89 Very good, 70–79 Good, 60–69 Needs improvement, 0–59 Weak.
- Not available when AI is off (no key, kill switch, free tier in production) or before the 1.3.4 migration; the page says so.

### V1.3.3 (English and Indonesian)

- **App language:** English (default and fallback) or Bahasa Indonesia. Switch on the landing page header, the login page, or *Settings → Language*. Signed in, the choice is saved to the account (`profiles.locale`) and follows the user to other devices at the next sign-in; signed out, it is remembered on the device (cookie `ordalincv-locale`).
- **Landing page** is static in both languages: `/` (English) and `/id` (Indonesian). Visitors who chose Indonesian are sent from `/` to `/id`; `/id` is never redirected. `<html lang>` follows the page.
- **Resume language is separate:** each resume has its own document language (English or Indonesian), chosen when creating or importing and in the editor's Document menu. The app language never changes resume content. Switching the resume language renames only sections that still have their default title, and changes the words the document adds (Present/Sekarang, month names, employment types, language levels).
- **Not translated:** user text, brand and product names (Ordalincv, Google, Gemini, LinkedIn, GitHub), file formats (PDF, DOCX, Word), paper sizes (A4, US Letter), the ATS abbreviation, and fictional sample names in demos.
- Dates, numbers and money use the app language's format (`en-GB`, `id-ID`).

### V1.2.2 (design refresh; see docs/version 1.2.2/)

- **Themes:** System (default), Light, Dark. Switch in the top bar (landing, login, dashboard, desktop builder), the phone builder's *Document settings* sheet, or *Settings → Appearance*. Stored in `localStorage` (`ordalincv-theme`) on the device and applied before first paint. Tokens live in `src/app/globals.css`.
- **Resume paper exception:** `.resume-paper` (preview pages, dashboard thumbnails) is white with dark text in every theme.
- **Landing page:** hero (promise, structured-page illustration, three utility lines), three demonstration chapters (import, reorder, writing tips), workflow, features, a dark privacy chapter, FAQ, closing call, footer. Claims must match shipped behavior; no invented metrics, customers, pricing or legal links.
- **Import dialog:** *Try again* with the same file after a failure; *Remove* a chosen file before importing.
- **Brand:** Ordalincv, with an original paper-sheet logo.

### Out of scope (V1.x)

Multiple visual templates, AI writing into the resume (analysis rewrites are suggestions the user copies; nothing is written automatically), public share links, cover letters, payments, team accounts, import from LinkedIn.

## 4. Routes

| Route | Purpose | Auth | Rendering |
|---|---|---|---|
| `/` | Landing page (English) | Public | Static |
| `/id` | Landing page (Indonesian) | Public | Static |
| `/login` | Google sign-in in the visitor's language; logo links to the landing page in that language | Public; signed-in users are redirected to `/dashboard` | Dynamic (reads the language cookie) |
| `/auth/callback` | OAuth code exchange | Public | Dynamic route handler |
| `/dashboard` | Resume list and management | Required | Partial prerender |
| `/resume/[id]/edit` | Builder | Required, owner only | Partial prerender |
| `/settings` | Profile, appearance, language, AI usage, sign out | Required | Partial prerender |
| `/analysis` | New AI analysis and saved reports | Required | Partial prerender |
| `/analysis/[id]` | One saved report (no AI call), PDF, delete | Required, owner only | Partial prerender |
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
| ≥ 768 px | Sidebar ~15 % (192–256 px) · Editor the rest (~45 %) · Preview 40 %. The preview fits the page to its column (zoom buttons override; reset returns to fit), shows one sheet per A4/Letter page and the page count. |
| < 768 px | Phone layout, one full-width view at a time. **Top bar:** back, title, save icon, *Document settings* (font, page size in a bottom sheet), Export icon. **Edit view:** section switcher ("Work Experience 3/5", opens the *Sections* sheet) with ‹ › buttons, the form (rows stack to one column), and *Previous / Next: {section}* at the end (the last section offers *Preview resume*). **Sections sheet:** tap to edit, hold the handle to reorder, eye button to show/hide (always visible on touch), Add Section. **Bottom bar:** Sections · Edit · Preview; it hides while a field has focus so the keyboard leaves room. Touch targets ≥ 40 px, 16 px input text (no iOS zoom), bullets grow with their text. |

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
- **Bullets:** drag inside their own entry (Work Experience, Volunteer, Project contributions, Education achievements).
- The order updates immediately. If the save fails, the new order is kept and shown as "Not saved · Retry" (1.2.0: the change is retried rather than rolled back, so no work is lost).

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
- **Built in 1.2.0:** Saving, Saved, and Error ("Not saved · Retry", after automatic retries at 2 s, 5 s and 15 s). Only changed rows are sent, one save at a time. Offline and Conflict states are still planned (V1.1 D).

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
- [x] Usable on a 375 px wide phone (1.2.0; checked at 320 and 412 px)
