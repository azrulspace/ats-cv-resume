# Ordalincv.com — Plan 1.2.0 Acceptance Tests and QA
## Release gates, regression matrix and security checks

---

## 1. Pre-implementation gate

Do not code until all are verified and approved:
- [ ] Version 1.0 baseline commit/tag and release state identified.
- [ ] Build, lint, typecheck and existing tests recorded.
- [ ] GitHub default branch verified.
- [ ] `main` and `staging` existence and protection rules verified.
- [ ] Staging deployment branch verified.
- [ ] Production deployment branch verified.
- [ ] Supabase Staging and Production isolation verified.
- [ ] Storage buckets and policies verified per environment.
- [ ] Environment variables separated; no secret values printed.
- [ ] Current theme implementation audited.
- [ ] Resume preview component and export pipeline audited.
- [ ] Existing resume schema and legacy bullet format audited.
- [ ] Existing drag-and-drop and autosave behavior audited.
- [ ] Provider choices and privacy/cost trade-offs presented before integration.

## 2. Theme and design QA

| Test | Light | Dark | Expected |
|---|---:|---:|---|
| Marketing landing page | ✓ | ✓ | Correct canvas, text and contrast |
| Navigation and theme control | ✓ | ✓ | Visible, usable, persistent |
| App shell and dashboard | ✓ | ✓ | Theme changes without layout break |
| Resume editor controls | ✓ | ✓ | Theme-aware controls |
| Resume paper preview | ✓ | ✓ | Always white paper and dark document text |
| Multi-page preview | ✓ | ✓ | Every page remains paper-light |
| Preview thumbnail | ✓ | ✓ | Paper-light thumbnail |
| PDF export | ✓ | ✓ | Output independent of app theme |
| DOCX export | ✓ | ✓ | Output independent of app theme |
| Refresh while dark is selected | — | ✓ | No dark flash on paper |
| Keyboard focus | ✓ | ✓ | Clearly visible |
| Reduced motion | ✓ | ✓ | Motion minimized/disabled appropriately |

Mandatory failure: any resume paper surface turns dark, becomes inverted, or inherits dark document text colors in Dark Mode.

## 3. Landing page QA

- [ ] Hero communicates a real product outcome.
- [ ] CTA destinations work.
- [ ] Product demonstrations reflect actual behavior or are labelled prototypes.
- [ ] No Vercel logo, triangle mark, copied artwork or customer marks.
- [ ] No invented customer proof, metrics, pricing or guarantees.
- [ ] Light and Dark modes are visually coherent.
- [ ] Original SVG/CSS illustrations render responsively.
- [ ] No unrelated stock imagery.
- [ ] Mobile hero and feature order remain understandable.
- [ ] FAQ answers match implemented capabilities.
- [ ] Privacy/temporary-retention copy matches actual verified behavior.
- [ ] Footer links point to real pages.

## 4. Import and extraction QA

### File handling
- [ ] Valid PDF accepted.
- [ ] Valid DOCX accepted.
- [ ] Unsupported file type rejected.
- [ ] Spoofed MIME/extension rejected server-side.
- [ ] Oversized file rejected.
- [ ] Corrupted document handled safely.
- [ ] Password-protected file handled safely.
- [ ] Empty document handled safely.
- [ ] Malicious/untrusted document content treated as data, never instructions.
- [ ] Unauthorized user cannot access another user's upload or import job.

### Extraction
- [ ] Text-based PDF parsing.
- [ ] DOCX parsing.
- [ ] Scanned PDF OCR.
- [ ] Mixed text/image PDF handling.
- [ ] Indonesian and English sample CVs (if supported by selected providers).
- [ ] Multi-column and unusual layout behavior documented.
- [ ] Missing fields remain empty.
- [ ] No invented achievements, metrics, dates or qualifications.
- [ ] Ambiguous fields are reviewable.
- [ ] Retry does not create duplicate entries.
- [ ] Actual processing state is displayed.
- [ ] Provider timeout/rate limit errors are recoverable.

### Temporary storage and privacy
- [ ] Source file stored privately.
- [ ] Access restricted to the authenticated owner and authorized server process.
- [ ] Retention policy defined.
- [ ] Successful cleanup verified.
- [ ] Failed/abandoned job cleanup verified.
- [ ] Scheduled cleanup/recovery behavior verified.
- [ ] Raw CV text and secrets excluded from logs.
- [ ] Provider data handling and retention reviewed.

## 5. Drag-and-drop QA

### Sections
- [ ] Reorder with pointer.
- [ ] Reorder with touch.
- [ ] Reorder with keyboard.
- [ ] Persist after refresh.
- [ ] Preview and export order match.
- [ ] Save failure is visible and recoverable.

### Entries
- [ ] Reorder within a section.
- [ ] Cross-section movement blocked unless explicitly supported.
- [ ] Persist after refresh and new session.
- [ ] No duplicate/lost entries.
- [ ] Autosave does not overwrite order with stale state.
- [ ] Preview and export order match.

### Bullet points
- [ ] Reorder within one entry.
- [ ] Bullet remains attached to its parent entry.
- [ ] No cross-entry movement.
- [ ] Legacy string-array data remains readable.
- [ ] Stable IDs/order are backward-compatible.
- [ ] Persist after refresh.
- [ ] No bullet loss or duplication.
- [ ] Preview and export order match.

## 6. Writing tips QA

- [ ] Tip control is visible beside Professional Summary.
- [ ] Tip control is visible beside Work Experience.
- [ ] Works with click, touch and keyboard.
- [ ] Popover/dialog focus behavior is accessible.
- [ ] Content explains the formulas.
- [ ] Detailed and concise examples are present.
- [ ] Examples are clearly illustrative.
- [ ] No guidance encourages fabricated metrics or claims.

## 7. Regression and release checks

- [ ] Blank CV creation remains functional.
- [ ] Existing resumes open without data loss.
- [ ] Existing autosave still works.
- [ ] Existing templates still render.
- [ ] Existing section editing still works.
- [ ] Existing PDF export still works.
- [ ] Existing DOCX export still works.
- [ ] No new console errors or hydration warnings.
- [ ] No critical accessibility issues.
- [ ] No critical security findings.
- [ ] Performance/bundle impact reviewed.
- [ ] Staging smoke tests pass.
- [ ] Production has not been modified during development.
- [ ] Release notes and rollback plan prepared.
- [ ] Explicit production release approval obtained.

## 8. Required evidence

For each milestone, retain:
- test command and exit code;
- relevant test output summary;
- screenshots for Light and Dark;
- screenshot showing Dark app chrome with white resume paper;
- import sample matrix and redacted results;
- database migration review and rollback notes, if applicable;
- list of files changed;
- known limitations and accepted risks.

Never include real user CVs, personal data, tokens or credentials in screenshots or reports.
