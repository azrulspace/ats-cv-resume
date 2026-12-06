# Ordalincv.com — Plan 1.2.0
## Product, UX and engineering implementation plan

- **Project:** Ordalincv.com
- **Plan:** Plan 1.2.0
- **Release target:** `1.2.0`
- **Current status:** Planning package prepared; implementation requires repository/environment audit and owner approval
- **Target environment:** Staging only
- **Baseline:** Completed Version 1.0, after its final baseline verification

---

## 1. Product vision

Plan 1.2.0 evolves Ordalincv.com from a manually completed resume builder into a more capable resume creation and editing experience.

The release combines four workstreams:

1. **Resume import:** upload an existing PDF or DOCX and extract structured resume information.
2. **Editing ergonomics:** reliable drag-and-drop at section, entry, and bullet-point levels.
3. **Writing guidance:** contextual tips for Professional Summary and Work Experience.
4. **Visual refresh:** apply the supplied Vercel-inspired visual direction to Ordalincv, including Light and Dark application themes, a responsive landing page, and original blueprint/sketch illustrations.

The Vercel reference is a design-language reference only. Ordalincv must retain its own identity, content, product behavior, and visual assets.

## 2. Non-negotiable product and safety rules

- Version 1.0 is the stable baseline. Do not regress or casually rewrite it.
- All implementation and validation happens in Staging.
- Production code, data, storage, environment variables and deployment must remain untouched.
- Verify actual branch and deployment configuration; never assume `main` or `staging` maps to a particular environment.
- Preserve existing resume data and backward compatibility.
- No destructive migration without a separately reviewed migration plan and explicit approval.
- Never fabricate imported resume information, career achievements, numbers, dates, employers, qualifications or skills.
- Show real processing states; never fake upload/extraction progress.
- Uploaded source files are temporary only, with defined deletion and failure-cleanup behavior.
- Keep privileged keys and AI/OCR provider credentials server-side.
- Resume/CV preview paper stays light in both app themes (see `03-DESIGN-SYSTEM-IMPLEMENTATION.md`).
- Accessibility, keyboard use, touch use, responsive behavior and reduced-motion preferences are part of acceptance, not optional polish.

## 3. Workstream A — Create New CV method selection

When a user chooses **Create New CV**, present a method-selection dialog with:

### Start from Blank
- Continue using the existing Version 1.0 creation flow.
- Do not fork or duplicate the existing creation logic unnecessarily.
- Preserve current validation, autosave and navigation behavior.

### Upload Existing CV
Open a dedicated upload dialog with:
- Back navigation to the method selector.
- PDF and DOCX file selection.
- Browse and drag-and-drop input.
- Clear accepted file types and size limit, derived from the chosen parser/provider constraints.
- Client-side convenience checks plus authoritative server-side validation.
- Uploading, queued, parsing, OCR, extraction, mapping, review-ready, failed and cancelled states as applicable.
- Real progress from actual upload/processing events; use stage-based progress if exact percentage is unavailable.
- Retry and remove/replace file behavior.
- Accessible focus management, keyboard operation and screen-reader status updates.

## 4. Workstream B — Document parsing, OCR and AI extraction

Previously approved decisions:
- Hybrid document parsing + AI extraction.
- OCR support for scanned PDFs.
- Original uploaded documents are retained temporarily only.

Required pipeline:
1. Validate upload and authorize the user.
2. Create an import job tied to the authenticated user and target resume.
3. Store the source file in private temporary storage.
4. Detect file type and whether text extraction is viable.
5. Parse text from normal PDFs and DOCX.
6. Run OCR for scanned/image-based PDFs where required.
7. Use AI to convert extracted content into a validated structured representation.
8. Normalize and map fields to the existing resume data model.
9. Present extracted data for user review and correction.
10. Save only after the user confirms or the existing product flow explicitly saves a draft.
11. Delete the source file after successful processing/review according to the approved retention policy.
12. Clean up failed, cancelled and abandoned jobs and files using reliable scheduled/recovery cleanup.

Engineering requirements:
- Use provider adapters so parsing, OCR and AI providers can be changed without rewriting product flows.
- Keep provider calls on the server.
- Validate AI output with a strict schema; treat extracted document text as untrusted input, not instructions.
- Handle timeouts, provider rate limits, malformed output, password-protected documents, corrupted files and unsupported formats.
- Record minimal operational metadata. Avoid logging raw CV text or sensitive personal data.
- Make jobs idempotent where practical and prevent duplicate entries on retries.
- Provide useful, non-sensitive error messages.
- Do not promise perfect extraction. Make review and correction explicit.

### Provider selection gate

No parser, OCR or AI vendor is pre-approved by this plan. Before integration, compare at least two viable approaches where practical, covering:
- accuracy for PDF, DOCX and scanned documents;
- Indonesian and English document handling;
- latency, throughput and rate limits;
- cost per page/document and expected usage;
- data retention, training use, region and privacy terms;
- DPA/subprocessor terms where applicable;
- reliability, SDK/API maturity and operational complexity;
- secret management and environment separation.

Present the comparison and request approval before adding provider credentials or dependencies.

## 5. Workstream C — Structured data mapping and review

Expected extraction categories:
- Personal information and contact details.
- Professional summary.
- Work experience and bullet points.
- Education.
- Skills.
- Certifications.
- Projects.
- Languages.

Mapping rules:
- Map only information supported by the uploaded source.
- Preserve original wording where confidence is low.
- Leave absent fields empty.
- Do not infer metrics, seniority, dates, proficiency, or impact.
- Flag ambiguous or low-confidence fields for user review when the selected extraction approach supports confidence metadata.
- Preserve multiple roles at the same employer as separate entries when the source indicates that.
- Normalize date formats without changing the underlying facts.
- Prevent duplicate sections and entries.
- Let the user review/edit before finalizing.
- Preserve the existing blank builder workflow and existing resume schema where possible.

## 6. Workstream D — Complete drag-and-drop

Implement three independent sortable levels:

### D1. Section ordering
- Reorder top-level resume sections.
- Preserve stable section identity.
- Persist the resulting order.
- Reflect the same order in editor, preview and exports.

### D2. Entry ordering
- Reorder entries inside the same section (e.g. work experience, education, projects).
- Prevent accidental cross-section moves unless explicitly designed and approved.
- Persist order, not just local Zustand/UI state.
- Handle optimistic updates, save failures and rollback/reconciliation.

### D3. Bullet-point ordering
- Reorder bullet points within one entry.
- Keep bullets attached to their original entry.
- Preserve compatibility with legacy string-array bullet storage.
- Introduce stable IDs/order metadata only after reviewing the actual schema and migration implications.
- Do not reorder bullets across entries.

All levels:
- Pointer/mouse, touch and keyboard support.
- Dedicated drag handles and visible focus states.
- Clear drop target and drag overlay.
- Sensible activation thresholds to avoid accidental drags while selecting text.
- Announce reorder results to assistive technology.
- Handle empty lists, one-item lists, long content and narrow screens.
- Persist ordering across refresh, logout/login and export.
- Add tests for concurrent edits and failed persistence where applicable.

## 7. Workstream E — Contextual writing tips

Add clickable, accessible information controls next to:
- Professional Summary
- Work Experience

Use a popover, dialog or equivalent accessible pattern. Do not rely on hover alone.

### Professional Summary framework

Professional Identity
+ Years / Scope of Experience
+ Core Expertise
+ Business / User Impact
+ Leadership

Provide an illustrative Senior Product Designer example. Mark it as an example, not a generated claim about the user. Explain that users should only include accurate years, skills, impact and leadership scope.

### Work Experience framework

P + R + A + Q:
- **P — Problem:** problem, need or context.
- **R — Role / Responsibility:** the user's actual role and responsibility.
- **A — Action:** actions the user personally took or contributed to.
- **Q — Qualitative Result:** outcome or impact. Quantify only when the user has a real metric.

Provide detailed and concise bullet examples. Do not encourage invented metrics.

## 8. Workstream F — Landing page and design system refresh

Use the user-provided `vercel.com-DESIGN.md` as a visual reference and `03-DESIGN-SYSTEM-IMPLEMENTATION.md` as the Ordalinc implementation contract.

Design direction:
- Technical, precise, calm, spacious and product-led.
- Geist Sans / Geist Mono where licensing and loading strategy permit; use Inter fallback if Geist is unavailable.
- Restrained neutral palette with deliberate blue accents.
- Large, tightly tracked but lightweight display typography.
- Fine borders, small radii for structural frames, compact controls and spacious chapter rhythm.
- Product UI demonstrations and original geometric/blueprint illustrations, not unrelated stock photography.
- Light and Dark themes for marketing and application chrome.
- A contained dark panel may be used as a deliberate trust/security chapter, not as a reason to make every page dark.
- Do not reproduce Vercel's exact hero, logo, triangle, customer logos, copy or proprietary artwork.

### Mandatory resume-paper theme exception

The rendered CV/resume preview is a paper document:
- Paper surface remains `#ffffff` in both Light and Dark application themes.
- Resume text remains dark and print-like.
- Paper borders and subtle shadow remain neutral.
- App chrome around the preview may follow Light/Dark theme.
- The preview's document content, page surface, page margins and print/export rendering must not inherit dark tokens, `color-scheme: dark`, CSS filters, blend modes or global theme selectors.
- PDF/DOCX export must remain independent of the app theme and preserve the intended document design.
- This rule applies to every preview page, thumbnails and any editor canvas that represents the actual paper document.

## 9. Implementation and release milestones

| Milestone | Scope | Exit gate |
|---|---|---|
| `1.2.0-alpha.1` | Read-only repo, Version 1.0, environment, schema and architecture audit | Findings approved |
| `1.2.0-alpha.2` | Design tokens, theme architecture, app shell and responsive foundations | Light/Dark + paper exception tests pass |
| `1.2.0-alpha.3` | Landing page redesign and original blueprint illustrations | Content/design review approved |
| `1.2.0-alpha.4` | Create New CV method selector, upload UI and file validation | Upload UX and validation pass |
| `1.2.0-alpha.5` | Parser/OCR/AI provider selection and import pipeline | Vendor and privacy approval; pipeline tests pass |
| `1.2.0-alpha.6` | Extraction mapping, review and autofill | Mapping accuracy/review tests pass |
| `1.2.0-beta.1` | Section drag-and-drop | Persistence and accessibility pass |
| `1.2.0-beta.2` | Entry drag-and-drop | Persistence and regression pass |
| `1.2.0-beta.3` | Bullet-point drag-and-drop | Legacy data compatibility passes |
| `1.2.0-beta.4` | Contextual writing tips | UX and accessibility pass |
| `1.2.0-rc.1` | Autosave, preview, export, security, performance and regression hardening | Release checklist passes |
| `1.2.0` | Staging sign-off and controlled production release | Explicit release approval |

Milestones may be re-ordered only when dependency analysis supports it and the owner approves the revised sequence.

## 10. Definition of done

Version 1.2.0 is releasable only when:
- Version 1.0 workflows still pass.
- Light and Dark themes work across supported routes.
- Resume paper preview remains light in both themes.
- Landing page is responsive and uses original illustrations.
- PDF/DOCX import works for supported files.
- Scanned PDFs can use OCR.
- Extracted content is reviewable and never fabricated.
- Import files are temporary and cleanup is verified.
- Section, entry and bullet ordering work and persist.
- Preview and PDF/DOCX exports match editor ordering.
- Writing tips are accessible on desktop and mobile.
- Security, RLS, authorization, storage and regression tests pass.
- Staging QA is approved.
- Production release is separately approved and uses the verified release procedure.

## 11. Required milestone report

At the end of each milestone, report:
1. Milestone/version and status.
2. User-visible changes.
3. Files changed and why.
4. Database/schema/storage changes, if any.
5. Tests and exact results.
6. Accessibility and responsive checks.
7. Security/privacy implications.
8. Known limitations and unresolved risks.
9. Commit/branch status (no commit unless authorized).
10. What approval is needed next.
