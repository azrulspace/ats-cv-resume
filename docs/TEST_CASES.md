# ResumeATS — Test Cases

> Last updated: 2026-12-09
> Related: [PRODUCT_SPEC.md](PRODUCT_SPEC.md) · [PLANS.md](PLANS.md) · [DATA_MODEL.md](DATA_MODEL.md) · [STAGING_SETUP.md](STAGING_SETUP.md)
>
> All E, S and SQL tests run against **staging** (Vercel Preview or localhost), never production. Production checks are read-only.

## Automated suites (last full run 2026-12-10, 1.4.1: 301 unit; browser 56 passed, 2 skipped)

1.4.1 run on 2026-12-10: `npm test` 301/301 (26 files) · lint 0 problems, typecheck, build ✅ (no key name, SDK, Gemini endpoint or prompt text in `.next/static`) · `npm run test:e2e` on staging 55 passed, 1 failed, 2 skipped (live AI); the failure was the salary test reopening an already-open details panel (test fixed; rerun ✅) · live eval (`analysis-ai.eval.test.ts`, synthetic CVs) 5/5 ✅ after fixing one real defect it found (future-date claims, IMP14) · live end to end on staging (`E2E_AI=1`, AN17 with the 1.4.1 sections) ✅ 23 s · final full run: lint, typecheck, 301 unit, build, browser 56 passed / 2 skipped ✅. Migration `20261212000000_v1_4_1_analysis_versions.sql` applied on staging by the owner on 2026-12-10 (new columns confirmed by a read-only query). Pre-merge rerun the same day: lint, typecheck, 301 unit, build ✅; browser 47 passed, plus the 4 analysis tests after making one tolerate a used-up monthly quota. The import file could not be rerun (test user at the 10 imports/hour limit); it passed that morning on identical app code.

1.4.0 run on 2026-12-09: see the release regression matrix below.

1.3.5 run on 2026-12-09: `npm test` 233/233 (24 files) · lint, typecheck, build ✅ (no prompt, SDK or key name in `.next/static`; salary data chunk 36 KB uncompressed) · `npm run test:e2e` 47 passed, 4 skipped (OCR and both review-step tests need AI or the 1.3.2 migration; the saved-report test needs the 1.3.4 migration). Real bug found and fixed: with a third nav link the top bar overflowed at 375 px; phones now show only the logo mark.

1.3.4 run on 2026-12-09: `npm test` 200/200 (24 files) · lint, typecheck, build ✅ (no prompt, SDK or key name in `.next/static`) · `npm run test:e2e` 44 passed, 1 failed, 3 skipped. The failure was the saved-report test not skipping on a missing table: a HEAD request returns no error code. Fixed in the test, in the service's table check and in the quota count (`usage.ts`); rerun: page test ✅, saved-report test skipped until the 1.3.4 migration is on staging. Both import tests passed again (hourly limit reset). SQL: all five migrations apply in order on a local rehearsal database, 1.3.3 and 1.3.4 apply twice, `ai_usage_quota.sql` and `resume_analyses_rls.sql` PASS.

1.3.3 run on 2026-12-09: `npm test` 163/163 (19 files) · lint, typecheck, build ✅ · `npm run test:e2e` first run 31 passed, 4 failed, 3 skipped. Real bug found and fixed: `<html lang>` didn't follow an in-app language switch (`HtmlLang`). The others were staging network errors (`fetch failed`) and a count race in `empty-resume.spec.ts` (fixed: it now checks its own resume). After the fixes: all public tests pass on desktop and phone (L5, L6, L13), signed-in editor, phone builder, language (L7), theme and empty-resume pass. The DOCX/PDF import tests last passed in the first run; the rerun got `429` because the test user hit the import limit (10 per hour) after three runs. Rerun pending.

1.3.2 run on 2026-12-09: `npm test` 143/143 (18 files) · `npm run test:e2e` 28 passed, 2 failed (landing smoke test still expected the old "CV" headline; test updated, rerun 16/16 passed), 3 skipped (OCR without `E2E_AI=1`; both review-step tests because the staging database doesn't have the 1.3.2 migration yet) · lint, typecheck, build ✅ · `npm run eval:import` skipped (no `GEMINI_API_KEY`).


| Command | What runs | Result |
|---|---|---|
| `npm run test:e2e -- --project=signed-in` | Signed-in on staging. `editor.spec.ts`: create from scratch, add jobs and bullets, keyboard-reorder bullets/entries/sections, reload, preview + DOCX order, PDF downloads. `import.spec.ts`: import DOCX and text PDF through the real upload + pipeline, review banner, original file verified deleted, scanned PDF refused without AI (or read with OCR when `E2E_AI=1`), unsupported file rejected, writing tips. Needs `E2E_USER_EMAIL`/`E2E_USER_PASSWORD` and the 1.2.0 migration on staging; deletes the resumes it creates. | ✅ 2026-12-06 (OCR test skipped without `E2E_AI=1`) |
| `npm test` | Vitest: F1 regression (`entry-order`), RLS7 (`no-admin-key`), list helpers, three-level drag and drop by keyboard (`sortable-text-list`, `section-and-entry-dnd`), preview order, autosave v2 (`autosave-v2`), import parsing/extraction/grounding/mapping (`import-extraction`), import pipeline with status steps, OCR/AI adapters, failures and verified file deletion (`import-pipeline`), writing guidance (`writing-guidance`), section registry + safe sign-in redirect (`registry-and-redirect`) | ✅ 97/97 (2026-12-06) |
| `npm run test:e2e -- --project=signed-in-mobile` | Signed-in builder on a phone (Pixel 7): `mobile.spec.ts` (R1, R6, R7) | ✅ |
| `npm run test:e2e` | Playwright, desktop + mobile Chrome, local build against staging: `tests/e2e/smoke.spec.ts` (landing → login, login logo → home, login error message shown/hidden, `/dashboard` `/settings` `/resume/…/edit` redirect when signed out) | ✅ 14/14 |
| `npm run lint` · `npm run typecheck` · `npm run build` | ESLint (0 problems), TypeScript, production build | ✅ |
| CI | Same checks on every push and pull request; browser tests once `E2E_SUPABASE_URL` / `E2E_SUPABASE_PUBLISHABLE_KEY` repository variables exist | ⏳ first run after push |

**Level:** U = unit (Vitest) · C = component (Testing Library) · E = end-to-end (Playwright) · S = SQL/RLS · M = manual

**Status:** ✅ passes today (checked on the live site or by reading the code, not by automated tests) · ❌ known failure (finding ID from PLANS.md §3) · 🆕 needs a V1.1 feature · — not yet verified

There's no automated suite yet. Phase A sets it up; tests marked **P0** gate every deploy.

## Authentication

| ID | Test | Expected | Level | Status |
|---|---|---|---|---|
| A1 **P0** | Visit `/dashboard` signed out | Redirect to `/login` | E | ✅ |
| A2 | Click "Continue with Google" | Redirect to Google consent | E | ✅ |
| A3 **P0** | Complete Google OAuth from `ordalincv.vercel.app` | Land on `/dashboard` on the same domain after **one** sign-in | E/M | ✅ (after the Site URL fix) |
| A4 | Refresh while signed in | Still signed in | E | ✅ |
| A5 **P0** | Sign out (header menu and Settings) | Full reload to `/`; `/dashboard` now redirects to `/login` | E | ✅ |
| A6 **P0** | Open `/resume/<other user's id>/edit` | Redirect to `/dashboard`; no data in the response | E | ✅ |
| A7 | Cancel on the Google consent screen | `/login` shows "Authentication failed" | E | — |
| A8 | Visit `/login` while signed in | Redirect to `/dashboard` | E | ✅ |
| A9 | `/auth/callback?code=x&next=@evil.com` | Redirects within the app domain only | U | ✅ `safeNextPath` (`registry-and-redirect.test.ts`, F13 fixed) |
| A10 | Login page logo | Navigates to `/` | E | ✅ |

## Row Level Security

Run as two seeded users with their own JWTs (no service role). Automated in `supabase/tests/rls_isolation.sql` (staging only; always rolls back). Locally verified 2026-12-04 on Postgres 14, including a negative test with RLS switched off; real staging run pending.

| ID | Test | Expected | Level | Status |
|---|---|---|---|---|
| RLS1 **P0** | B selects A's resume, sections and entries | 0 rows | S | — |
| RLS2 **P0** | B updates or deletes A's rows | 0 rows affected; A's data unchanged | S | — |
| RLS3 **P0** | B inserts a section into A's resume, or an entry into A's section | Rejected by WITH CHECK | S | — |
| RLS4 | B moves their own entry into A's section (update `section_id`) | Rejected | S | — |
| RLS5 | Anon (no JWT) selects any table | 0 rows / permission denied | S | ❌ D6 (anon has SELECT grants; RLS still returns 0 rows) |
| RLS6 | B calls `duplicate_resume(A's id)` | Error, nothing created | S | 🆕 |
| RLS7 | App runtime never reads `SUPABASE_SERVICE_ROLE_KEY` | grep / build check passes | U | ✅ `tests/unit/no-admin-key.test.ts` (Phase 2) |

## F1 staging verification

Steps and expected results: [STAGING_SETUP.md Part 8](STAGING_SETUP.md). Data: `supabase/seed/staging_seed.sql`.

| ID | Test | Expected | Level | Status |
|---|---|---|---|---|
| ST0 **P0** | Preview login goes through `<STAGING_REF>.supabase.co`, and the dashboard is empty | Preview is isolated from production | M | ✅ 2026-12-04 (dashboard empty; staging has only the test user) |
| ST1 **P0** | Create A, B, C; drag C first; reload | C, A, B | M | ✅ 2026-12-04 |
| ST2 **P0** | Edit A → A2; reload | C, A2, B | M | ✅ 2026-12-04 |
| ST3 **P0** | Delete B; add D; reload | C, A2, D | M | ✅ 2026-12-04 |
| ST4 **P0** | Sign out and in again | C, A2, D | M | ✅ 2026-12-04 (owner noted slow reloads, attributed to a flaky local connection; tracked for Phase 1 timing checks) |
| ST5 | Seed: drag E first; delete E; add F; reload | A, B, C, F | M | — |
| ST6 | Seed duplicate positions: reload 3× | Always P, Q | M | — |
| ST7 **P0** | Open the other user's resume URL | Redirect to `/dashboard` | M | — |
| ST8 **P0** | `rls_isolation.sql` on staging | PASS | S | — |

## Dashboard

| ID | Test | Expected | Level | Status |
|---|---|---|---|---|
| D1 | New user | Empty state with a create button | E | ✅ |
| D2 **P0** | Create resume → Start from scratch | Opens the editor with 6 default sections; personal info, summary and skills have one entry each | U/E | ✅ unit (`defaultSections`) · e2e after the staging migration |
| D3 | Edit an entry, return to the dashboard | That resume is first; "last edited" shows just now | E | ❌ F5 |
| D4 | Delete with confirmation | Card removed; cascade deletes sections and entries | E | ✅ |
| D5 | Cancel delete | Nothing deleted | E | ✅ |
| D6 | Duplicate | "(Copy)" with identical sections, entries and order | E | ✅ (order of entries inherits F1) |
| D7 | Rename | Title updated on the card and in the builder | E | ✅ |
| D8 | Create fails part-way (simulate an error on the 3rd insert) | No partial resume remains | S | ✅ by design: one transaction (`create_resume_with_sections`, F3 fixed) · ⏳ SQL check on staging |
| D9 | Prefetch or request `GET /resume/new` | No resume is created | E | ✅ route removed (F7 fixed) |

## Builder: sections

| ID | Test | Expected | Level | Status |
|---|---|---|---|---|
| E1 | Open a new resume | Personal Information selected; preview shows the empty template | E | ✅ |
| E2 | Click a section in the sidebar | Editor shows that section's form | C | ✅ |
| E10 | Add an optional section | Appears at the end of the sidebar and selected | E | ✅ |
| E11 | Add a second Custom section with title "Patents" | Both custom sections exist with their own titles | E | 🆕 F6 |
| E12 | Rename a section | New title in the sidebar, preview, PDF and DOCX; persists | E | 🆕 F6 |
| E13 | Delete a section, then Undo | Section restored with its entries | E | 🆕 F6 |
| E14 | Delete a section, let the toast expire, reload | Section and entries gone | E | 🆕 F6 |
| E15 | Personal Information | Can't be hidden, moved or deleted | C | 🆕 |
| E16 | Toggle visibility | Preview and exports hide or show it; persists | E | ✅ |

## Builder: entries

| ID | Test | Expected | Level | Status |
|---|---|---|---|---|
| E3 **P0** | Add an experience entry | Empty expanded card; first field focused | E | ✅ (focus 🆕) |
| E4 **P0** | Type into fields | Preview updates immediately; values persist after reload | E | ✅ |
| E5 | Collapse a card | Header shows "Job title · Company" | C | Partly (shows job title only) |
| E6 | Delete an entry, then Undo | Entry restored at the same position | E | 🆕 F6 (deletes instantly today) |
| E7 | Project with URL | Clickable link in the preview, PDF and DOCX | E/M | — |
| E8 | Invalid URL | Inline validation message + ATS warning | C | ATS warning ✅ (only for personal info links); inline 🆕 |
| E9 | "Currently working here" | End date disabled; "Present" in the preview | C | ✅ |

## Drag and drop

| ID | Test | Expected | Level | Status |
|---|---|---|---|---|
| DND1 **P0** | Drag a section | New order in the sidebar and preview | E | ✅ |
| DND2 **P0** | Section order after reload | Preserved | E | ✅ |
| DND3 **P0** | Drag an entry within a section | New order in the editor and preview | E | ✅ |
| DND4 **P0** | Entry order after reload | Preserved | E | ✅ on staging (ST1–ST4, 2026-12-04); production after the `staging` → `main` merge |
| DND5 | Keyboard: focus handle, Space, ↓, Space | Item moves; Escape cancels; position announced to screen readers | U/E | ✅ all three levels (unit) + real Chromium (Phase 3) |
| DND6 | Touch: long-press handle and drag on a phone | Reorders; normal swipe scrolls | M | ✅ real Chromium with emulated touch (hold-then-drag moves, quick swipe doesn't) · ⏳ real phone check |
| DND7 | Click a section row or a drag handle (no drag) | Selects it; no accidental move | C/E | ✅ (unit + real Chromium) |
| DND8 | Reorder skill categories | Order persists; doesn't move the parent entry | E | — |
| DND9 | Reorder fails on the server | Not lost: shows "Not saved · Retry", retries automatically, saves on Retry | U | ✅ autosave v2 keeps the new order pending and retries (no rollback: your change is kept and saved) |
| DND10 **P0** | Reorder bullets (experience, volunteer, project contributions, education achievements) | New order in editor, preview, PDF and DOCX; stored as a plain list (old data unchanged) | U/E | ✅ unit + real Chromium + signed-in editor test on staging (2026-12-05) |
| DND11 **P0** | Drag a bullet toward another entry | Stays in its own entry; other entry unchanged | E | ✅ real Chromium (Phase 3) |
| DND12 **P0** | Personal Information | No handle, no hide button; a section dropped above it lands second | U | ✅ (Phase 3) |
| DND13 | Entry drop is saved immediately (not after autosave) | Positions written on drop | U | ✅ (Phase 3) |
| DND14 | After moving a bullet, typing edits that same bullet | Stable identity | U | ✅ (Phase 3) |
| DND15 | Live preview order | Sections, entries, bullets in stored order | U | ✅ `preview-order.test.tsx` · PDF/DOCX use the same order (code review) |
| DND16 | Bullet field | Grows with its text; Enter goes to the next bullet or adds one after the last; pasted line breaks become spaces | U | ✅ `sortable-text-list.test.tsx` (2026-12-06) |

## Autosave

| ID | Test | Expected | Level | Status |
|---|---|---|---|---|
| S1 | Type | "Saving…", then "Saved"; on failure "Not saved · Retry" | U | ✅ (`autosave-v2`) |
| S2 | Type 30 characters quickly | One save at a time; only changed rows are sent | U | ✅ (`autosave-v2`: one entry edit = one request; F4) |
| S3 **P0** | Edit, wait for "Saved", reload | All changes present | E | ✅ |
| S4 | Edit, close or hide the tab within 800 ms, reopen | Change present; leaving with unsaved changes asks first | U | ✅ saves on hide (`autosave-v2`) · ⏳ manual close-tab check |
| S5 | Go offline, edit | "Offline" status; saves when back online | E | ❌ F4 |
| S6 | Server returns errors, then succeeds | Retries (2 s, 5 s, 15 s) and on Retry; ends "Saved"; "0 rows" counts as failure | U | ✅ (`autosave-v2`) |
| S7 | Same resume open in two tabs; edit both | Second save shows "Edited in another tab · Reload"; no silent overwrite | E | 🆕 D7 |
| S8 | Delete an entry while its content save is in flight | No error; entry stays deleted | U | — |
| S11 | Delete an entry, then add one | New entry gets a position no other entry has | U | Fixed (F1 hotfix) |
| S12 | Edit entry content | No entry's position changes | U | ✅ |
| S9 | Open resume X, go back, open resume Y | No save is sent for X; Y never shows X's data | E | ❌ F12 |
| S10 | Save queue unit tests: coalescing, ordering, backoff | Pass | U | ✅ (`autosave-v2`) |

## Live preview

| ID | Test | Expected | Level | Status |
|---|---|---|---|---|
| P1 | Edit personal info | Preview updates | C | ✅ |
| P3 | Hide a section | Removed from the preview | C | ✅ |
| P4 | Reorder sections | Preview order matches | C | ✅ |
| P5 | Content longer than one page | Preview shows separate A4/Letter sheets and "N pages"; no line cut at a page edge; headings move with the next line; same page count as the PDF | U/M | ✅ unit (break rules) · ✅ manual 2026-12-05 (3 pages preview = 3 pages PDF, 0 cut lines) |
| P10 | Builder columns on desktop | Sections ~15 % (192–256 px) · Editor ~45 % · Preview 40 %; preview fits the page to its column by default | M | ✅ 2026-12-05 (302 · 605 · 605 px at 1512 px) |
| P6 | Zoom 30%–150% | Scales; no clipped content | C | ✅ |
| P7 | Switch A4 ↔ US Letter | Page dimensions change | C | — |
| P8 | Switch font | Preview and PDF use the same face | M | ❌ F8 |
| P9 | `toDocument(fixture)` | Matches the stored snapshot (blocks, order, omitted empties) | U | 🆕 |

## PDF export

| ID | Test | Expected | Level | Status |
|---|---|---|---|---|
| X1 **P0** | Download PDF | File downloads, opens, and text is selectable | E | ✅ |
| X2 | Name and contact | Match personal info | U | ✅ |
| X3 | Section order | Matches the editor; hidden sections absent | U | ✅ |
| X4 | Links | Clickable | M | — |
| X5 | 2-page fixture | No orphaned heading at a page bottom; entry header not split from its first line | U/M | ❌ F9 |
| X6 | Empty resume | Valid PDF; no crash | U | — |
| X7 | Characters "Łódź", "Müller", "Çağrı", "日本" | Rendered correctly | M | ❌ F8 |
| X8 | Text extraction with `pdftotext` | Reading order matches the visual order | U | — |
| X9 | Builder first load JS | Doesn't include @react-pdf or docx | U | ❌ F10 |

## DOCX export

| ID | Test | Expected | Level | Status |
|---|---|---|---|---|
| W1 **P0** | Download DOCX | Opens in Word with no repair prompt | M | — |
| W2 | Opens in Google Docs and LibreOffice | Layout readable; dates right-aligned | M | — |
| W3 | Section order and hidden sections | Same as the editor | U | ✅ |
| W4 | Links | Clickable | M | — |
| W5 | Editing in Word | Headings and bullets use named styles | M | 🆕 |
| W6 | Chosen font | Document default font matches | M | — |

## Skills

| ID | Test | Expected | Level | Status |
|---|---|---|---|---|
| SK1 | Add a category | Appears | C | ✅ |
| SK2 | Add a skill | Listed | C | ✅ |
| SK3 | Delete a category | Removed (undo 🆕) | C | ✅ |
| SK5 | Rendering | "Category: a, b, c" text; no bars or charts | U | ✅ |

## ATS checks and completion

| ID | Test | Expected | Level | Status |
|---|---|---|---|---|
| ATS1 | No email | Error | U | ✅ |
| ATS2 | Invalid email | Error | U | ✅ |
| ATS3 | Experience without a start year | Warning | U | ✅ |
| ATS4 | Bullet > 200 characters | Tip | U | ✅ |
| ATS5 | Visible section with no entries | Warning | U | ✅ |
| ATS6 | Complete valid fixture | No warnings | U | — |
| ATS7 | End date before start date | Warning | U | 🆕 |
| CMP1 | Empty resume | 0% | U | ✅ |
| CMP2 | One empty experience entry | Experience points not awarded | U | ❌ (counts today; DATA_MODEL §7) |
| CMP3 | Full fixture | 100% | U | — |

## Responsive

| ID | Test | Expected | Level | Status |
|---|---|---|---|---|
| R1 | Editor on a phone | Full-width editor, section switcher + Sections sheet, Previous/Next, bottom bar Sections · Edit · Preview; no horizontal scroll | E | ✅ e2e `mobile.spec.ts` (Pixel 7) · ✅ manual 2026-12-06 at 320 px (iPhone SE) and 412 px |
| R2 | Dashboard at 375 px | Cards stack | E | ✅ |
| R3 | Editor at 1024 px | Three columns (sidebar 192–256 px · editor · preview 40 %); form rows stack to one column inside the narrow editor (container query) | M | ✅ 2026-12-06 |
| R4 | Export on iOS Safari and Android Chrome | File downloads or opens | M | — |
| R5 | Inputs on iOS | No zoom-on-focus (font ≥ 16 px) | E | ✅ measured 16 px on touch devices (title, inputs, bullets) · ⏳ real iPhone |
| R6 | Touch reordering on a phone | Hold a handle in the Sections sheet or on a bullet and drag: order changes and is saved | E | ✅ e2e `mobile.spec.ts` (real touch events) |
| R7 | Typing on a phone | Bottom bar hides while a field has focus, returns after; edit saved | E | ✅ e2e `mobile.spec.ts` |
| R8 | Document settings on a phone | Font and page size in a bottom sheet; triggers show labels ("Calibri", "US Letter") | M | ✅ 2026-12-06 |

## Edge cases

| ID | Test | Expected | Level | Status |
|---|---|---|---|---|
| EC1 | 15 entries × 6 bullets | Typing stays smooth (< 50 ms per keystroke); PDF ≤ 3 s | E | — |
| EC2 | Delete a section with 10 entries | Entries cascade-deleted | S | ✅ |
| EC3 | Duplicate a resume with all 14 types | Full copy | E | ✅ |
| EC4 | 200-character job title | Wraps; no overflow in the preview or PDF | C | — |
| EC5 | Emoji and `<script>` text in fields | Shown as text; never executed | C | — |
| EC6 | Empty optional fields | Omitted, with no stray separators ("•", "|") | U | — |
| EC7 | Malformed JSONB content (missing keys) | Loads with defaults; no crash | U | ✅ registry schemas fill defaults (`registry-and-redirect.test.ts`) |

## Import existing resume (1.2.0)

Sample files: `tests/fixtures/import` (fictional people; regenerate with `node scripts/make-import-fixtures.mjs`).

| ID | Test | Expected | Level | Status |
|---|---|---|---|---|
| IM1 **P0** | Import a text PDF | Resume created; name, contact, jobs (dates, bullets in order), education, skills, certifications, languages filled; editor shows the review banner | U/E | ✅ unit (`import-extraction`, `import-pipeline`) · ✅ e2e (staging DB, 2026-12-05) |
| IM2 **P0** | Import a DOCX (Indonesian headings) | Same; text kept in its original language | U/E | ✅ unit · ✅ e2e (staging DB, 2026-12-05) |
| IM3 **P0** | Scanned PDF, AI reading allowed | Detected as scanned → OCR step → resume created; review says OCR was used | U/E | ✅ unit (OCR adapter mocked) · ⏳ e2e with `GEMINI_API_KEY` (`E2E_AI=1`) |
| IM4 **P0** | Scanned PDF, AI reading not allowed | Refused with a clear message; nothing sent to AI; file deleted | U/E | ✅ unit · ✅ e2e (staging DB, 2026-12-05) |
| IM5 **P0** | AI output with values not in the file | Removed (grounding check); user told how many | U | ✅ |
| IM6 **P0** | No consent | AI and OCR are never called | U | ✅ |
| IM7 | AI fails or is not configured | Falls back to basic reading; warning shown | U | ✅ |
| IM8 | Missing / ambiguous data (no dates, no email) | Fields left empty, never guessed; warnings list what to add | U | ✅ |
| IM9 **P0** | Damaged PDF, fake DOCX, 11-page PDF, wrong extension, > 10 MB, empty, unsupported type | Clear error per case; no resume; file deleted | U/E | ✅ unit · ✅ e2e (staging DB, 2026-12-05) |
| IM10 | Password-protected PDF | "Remove the password…" message | U | — (pdf.js `PasswordException` mapped; no encrypted fixture yet) |
| IM11 **P0** | Original file after success and after failure | Deleted and verified gone (folder listed again); job shows `file_deleted_at` | U/E | ✅ unit · ✅ e2e (staging DB, 2026-12-05) |
| IM12 **P0** | Deletion fails | Not reported as deleted; next sweep deletes it | U | ✅ |
| IM13 **P0** | Abandoned job (tab closed mid-import) | Failed as timed out after 15 min; file deleted by the user's next import or by the scheduled sweeper | U | ✅ own sweep · ⏳ scheduled sweeper on staging |
| IM14 **P0** | Another user's job id | Not found; can't advance or read it; storage paths are per user | U/S | ✅ unit · ⏳ SQL/RLS check on staging |
| IM15 | Two process calls at once | One step at a time (lock) | U | ✅ |
| IM16 | More than 10 imports in an hour | "Please wait" message | U | ✅ |
| IM17 | Status display | Shows the step the server reports (upload, check, read, OCR, find, create); failure marks the failed step | E | ✅ e2e (staging DB, 2026-12-05) |
| IM18 | Temporary data | Extracted text and parsed result cleared when the job ends | U/E | ✅ unit · ✅ e2e (staging DB, 2026-12-05) |
| PDF1 | PDF header spacing | Name → title baseline ≥ 19 pt; title → contact ≥ 15 pt | U | ✅ `pdf-layout.test.ts` |
| PDF2 | PDF words | No hyphenated line breaks; all text extractable; nothing lost (9 jobs × 6 bullets) | U | ✅ `pdf-layout.test.ts` · owner's reference resume: identical word list except 4 de-hyphenated words and the added GitHub link (2026-12-06) |
| PDF3 | PDF page breaks | No page ends with a section heading or an entry title; short resume = 1 page | U | ✅ `pdf-layout.test.ts` |
| PDF4 | Contact lines | One line when it fits, else details / links; no line starts with "•"; GitHub and other links included | U | ✅ `pdf-layout.test.ts` |
| PDF5 | Preview matches PDF | Same header, same page count and breaks (reference: 4 pages, page 1 ends at the same bullet), paper white in dark mode | M | ✅ 2026-12-06 |
| IM20 | Two-column PDF (right-aligned dates/cities, drawn bullets, combined heading, projects inside one job) | Company/city separated, bullets kept as items, client projects stay in their job, volunteer section recognised, "Name by Issuer" split | U | ✅ |
| IM21 | Import database update missing | "Import isn't set up on this server yet" instead of a generic error; only the error code is logged | U | ✅ |
| IM19 | Extraction quality on real resumes | ≥ 90 % of name/contact/job fields correct on 10 owner-provided resumes | M | ⏳ Phase 8 |

## AI foundation and import review (1.3.2)

| ID | Scenario | Expected | Level | Status |
|---|---|---|---|---|
| AI1 **P0** | Gemini returns valid JSON | Parsed and checked with the Zod schema; usage (tokens, latency, cost) returned | U | ✅ `ai-gemini.test.ts` |
| AI2 **P0** | Gemini returns invalid JSON, wrong shape, safety block or a truncated answer | `invalid_output`, `blocked` or `truncated` error; nothing used | U | ✅ |
| AI3 | 429 / 5xx | One retry after a short wait, then `rate_limited` / `unavailable` | U | ✅ |
| AI4 | Request runs past the timeout | Aborted, `timeout` | U | ✅ |
| AI5 **P0** | Logs | Only event, feature, model, status, latency and token counts; never the key or resume text | U | ✅ |
| AI6 **P0** | Key in the browser | No `GEMINI_API_KEY`, Gemini endpoint or SDK in `.next/static` | Build | ✅ grep after `npm run build` (2026-12-09) |
| AI7 **P0** | Free tier in production | AI off unless `GEMINI_PAID_TIER=true`; test mode elsewhere | U | ✅ |
| AI8 | Live accuracy on the synthetic corpus | Name, email, phone, job count and school count match `expected.json`; nothing outside the file | Eval | ✅ 2026-12-09: AI 64 correct / 1 missed / 0 wrong vs rules 60 / 4 / 1 (`npm run eval:import`) |
| Q1 **P0** | Monthly quota | 6th AI import in a month is refused (`quota_exceeded`); only successes count | U/S | ✅ unit · ✅ SQL on local rehearsal DB · ⏳ staging |
| Q2 **P0** | Concurrency | Second AI task while one is running → `busy` | S | ✅ SQL (rehearsal) · ⏳ staging |
| Q3 **P0** | Idempotency | Same request key → `duplicate`, no second charge; OCR + extraction of one import count once | U/S | ✅ unit (one use per import) · ✅ SQL (rehearsal) |
| Q4 **P0** | Users can't change the ledger | Direct insert/update/delete on `ai_usage` denied; select shows own rows only | S | ✅ SQL (rehearsal) · ⏳ staging |
| Q5 **P0** | Success commit lost | AI output discarded, basic reading used | U | ✅ |
| Q6 | Daily attempt cap and global daily cap | `daily_limit` / `global_limit`; import falls back to basic reading with a warning (same path as Q1) | S | ✅ SQL (rehearsal) |
| Q7 | Stale reservation (crash) | Expired after 10 minutes, user not blocked | S | ✅ SQL (rehearsal) |
| IR1 **P0** | Review step | After reading, the dialog shows found values; nothing saved yet; original already deleted | U/E | ✅ unit · ⏳ e2e skipped until the migration is on staging |
| IR2 **P0** | Corrections and left-out entries | Edited personal fields and summary saved; unticked entries not created | U/E | ✅ unit · ⏳ e2e (same) |
| IR3 **P0** | Cancel | No resume; job `failed` / `cancelled`; temporary data cleared | U/E | ✅ unit · ⏳ e2e (same) |
| IR4 | Review left open | Failed after 60 minutes (own sweep and sweeper) | U | ✅ |
| IR5 **P0** | Database without the 1.3.2 migration | Review skipped, resume created directly; AI refused with a warning | U/E | ✅ unit · ✅ e2e (staging, 2026-12-09) |
| IR6 | Another user's job | Not found; can't read, advance, confirm or cancel it | U | ✅ |
| HX1 | `Title \| Company` + `Date \| City` | City not put in company | U | ✅ `import-corpus.test.ts` |
| HX2 | `Bachelor of Science in X` | Degree and field separated | U | ✅ |
| HX3 | Three schools | Three education entries | U | ✅ |
| HX4 | `Certificate, Issuer` | Issuer kept | U | ✅ |
| HX5 | Dated one-line job in the header | Imported as experience, not as the professional title | U | ✅ |
| HX6 | Two-column CV read as text | Jobs from both columns | Eval | ⛔ rule-based reader can't do it; needs AI (AI8) |

## Resume improvement workflow (1.4.1)

| ID | Scenario | Expected | Level | Status |
|---|---|---|---|---|
| IMP1 **P0** | Builder standards are the source | Summary limits (2–4 sentences, 40–90 words, no character limit) and bullet rules (200 characters, 3–5 per role) live in `src/lib/writing/standards.ts` and are used by the summary meter, the ATS check and the analysis; the writing prompt contains every Writing tips formula step, hint, do and don't | U | ✅ `analysis-v141.test.ts` |
| IMP2 **P0** | Summary: five criteria | All five in order; present / partial / missing / not applicable; omitted → not assessed; "present" without a quote found in the resume → missing; leadership never invented | U | ✅ |
| IMP3 **P0** | Summary counts and suggestion | Words, sentences, characters computed in code against the Builder range; suggestion with new numbers or pay removed; "I/my" flagged; an uploaded summary used only if found in the file | U · C | ✅ |
| IMP4 **P0** | Experience and PRAQ | Entries and bullets not found in the resume removed; PRAQ parts per bullet; rewrites that add numbers removed (placeholders allowed); dates, durations, bullet counts and long bullets from code; "consider removing" only as a suggestion | U · C | ✅ |
| IMP5 | Resume length | PDF pages from the file; DOCX pages from Word's saved metadata; builder preview pages; guideline 1–2 / 3 / 4–5 / longer; academic and executive by context; unknown when not measured | U · C | ✅ |
| IMP6 **P0** | Career level | Kept only with quotes from the resume; pay text removed; next level equal to the level cleared; a model answer without it still makes a report; years from dates with overlaps merged | U · C | ✅ |
| IMP7 **P0** | Two parallel calls, one charge | Main and writing calls each run once; one quota use with both calls' tokens; a failed writing call keeps the rest of the report (`writing_unavailable`); a failed main call charges nothing | U | ✅ |
| IMP8 **P0** | Real progress | Stages streamed as NDJSON; each step starts before it ends; library step only when saving; chunk splits, error codes, lost connection and plain JSON errors handled in the browser; double submission blocked | U · C | ✅ |
| IMP9 **P0** | Report version and outdated reports | Fingerprint of the analyzed text and the resume's `updated_at` saved (never the text); report current → outdated after an edit; older reports fall back to the edit time; uploads without a resume unknown; history keeps every report; database without the 1.4.1 columns still saves | U · C · E | ✅ unit and component · ⏳ outdated badge on staging: owner test |
| IMP10 **P0** | Upload saved to the library | Save creates one resume (no file kept) and links the report; the same text saved again reuses it; not saving keeps nothing; a failure after saving returns the saved resume id | U | ✅ |
| IMP11 | Analysis page | Library list with last analysis and outdated note; selection details; upload needs an explicit save choice; Indonesian | C · E | ✅ `analysis-workflow-ui.test.tsx`, `analysis.spec.ts` |
| IMP12 **P0** | Builder panel | Opens from the report (`?panel=analysis`) and the header button, closes without leaving the editor; current → outdated while editing; Apply only after confirmation, Undo restores; text no longer in the resume can't be applied; analyze from the builder needs consent | C · E | ✅ |
| IMP13 | Report page | Summary, length, experience and career level sections with Builder labels; outdated banner and Analyze the latest version; history; old reports explain missing sections; salary starts from inferred role and level; Indonesian; PDF includes the new sections | C · E | ✅ |
| IMP14 **P0** | Dates checked in code | Dates after today found in code and passed to the model; when none, "future date" and "date typo" remarks removed everywhere (`date_claim_removed`); a real future date keeps the remark | U · Eval | ✅ (live: the recent-dates CV failed before the fix, passes after) |
| IMP15 **P0** | Singapore and Malaysia salaries | MOM monthly gross percentiles and DOSM median/mean with metadata; every mapped occupation exists; yearly ×12 without bonuses; IDR conversion with the dated ECB rate; local card covers living there; uncovered countries insufficient with no number; each country its own currency and source | U · C · E | ✅ `salary.test.ts`, `salary-insights.test.tsx`, `salary.spec.ts` |
| IMP16 | Live writing quality | Gemini accepts the writing schema; five criteria; no invented numbers survive; suggested summary within range when facts allow | Eval | ✅ 2026-12-10 (en 42 words within range; id 36 words, thin CV, flagged honestly) |

## Resume improvement workflow, completion (1.4.1)

| ID | Scenario | Expected | Level | Status |
|---|---|---|---|---|
| IMP17 **P0** | One workflow (use cases A and B) | Upload on Analysis → one new Resume Library item (import pipeline, job id makes retries safe) → selected → analyze; report has exactly one Open Editor to that resume with the panel open; panel shows that resume's latest report | C · E | ✅ `analysis-workflow-ui.test.tsx`; `analysis.spec.ts` (library count +1, selected, opens in editor; one editor link) · live analysis of the upload: ⏳ test user's monthly quota used |
| IMP18 **P0** | Summary completeness and length (v5) | Complete / Needs improvement / Missing; incomplete parts show what's missing, why it matters, how to improve; character guide 250 / 300–500 / 600 shared with the Builder meter | U · C · Eval | ✅ (live: suggestions 304–381 characters) |
| IMP19 **P0** | PRAQ consolidation | Original vs recommended count, reason, recommended bullets with P/R/A/Q each; bullets built from originals found in the resume; no new numbers | U · C · Eval | ✅ (live: 8 repetitive bullets → 3) |
| IMP20 **P0** | Skills categories | Listed / evidenced only when in the resume; suggested labelled; no duplicates; copy only shown skills | U · C · Eval | ✅ |
| IMP21 **P0** | Salary snapshot replaces the Salary page | No nav link; `/salary` → Analysis; level + country + monthly range or single value from official data; uncovered countries "no reliable data"; source and date | U · C · E | ✅ `salary-snapshot.test.tsx`, `salary.spec.ts` |
| IMP24 **P0** | Live use case B on staging | Fictional PDF uploaded on Analysis → new library resume → live Gemini analysis → report → Open Editor to that resume → panel shows this report | E (live) | ✅ 2026-12-10, 35.5 s (`E2E_AI=1`) |
| IMP23 **P0** | Upload retry without duplicates | A retry of the same file after a lost response returns the resume the first job created; a job that stopped part-way is continued; only a failed job is replaced; one job and one resume per file | U | ✅ `import-client.test.ts` |
| IMP22 | Copy feedback, Apply separate | Copy shows "Copied" and never changes the resume; Apply needs confirmation and has Undo | C | ✅ |

## Release regression matrix (1.4.0)

The 1.4.0 checklist (owner package, doc 08 §1) mapped to the tests that cover it.

| ID | Area | Covered by | Status |
|---|---|---|---|
| REL1 | Sign-in, session persistence | Signed-in e2e (password sign-in, cookies, reload in `editor.spec.ts`); Google sign-in and sign-up | ✅ e2e · M Google |
| REL2 | Sign-out | Full page load to `/`, no state kept (code review). Not automated: it signs out every session of the test user and would break parallel tests | M |
| REL3 | Landing locale selection | `smoke.spec.ts` (switch to `/id` and back, `/id` not redirected, `lang`) | ✅ |
| REL4 | Dashboard locale preference | `language.spec.ts`; account storage needs the 1.3.3 migration | ✅ device · ⏳ account (migration) |
| REL5 | Create, edit, save a resume | `editor.spec.ts`, `mobile.spec.ts`, autosave unit tests | ✅ |
| REL6 | Upload PDF/DOCX, extraction | `import.spec.ts` (DOCX, text PDF, original deleted), `import-pipeline`, `import-extraction`, `import-corpus` | ✅ |
| REL7 | Review step | `import-pipeline` (unit); e2e review tests | ✅ unit · ⏳ e2e (1.3.2 migration) |
| REL8 | AI Auto Fill, complete and incomplete CV | Fake-provider unit tests, grounding, synthetic corpus (rule-based); live eval | ✅ unit · ⛔ live (`GEMINI_API_KEY`) |
| REL9 | Malformed, unsupported, oversized, too many pages | `import-pipeline`, `import-extraction`, `import.spec.ts` (unsupported) | ✅ |
| REL10 | Quota reached and reset | `analysis.test.ts`, `import-pipeline`, `ai_usage_quota.sql` Q6–Q9, Q17–Q19 | ✅ unit · ✅ SQL rehearsal · ⏳ staging |
| REL11 | Duplicate submission | `analysis.test.ts` (same request id → same report, no charge), `ai_usage_quota.sql` Q3 | ✅ |
| REL12 | Provider timeout, 429, 5xx, invalid output, safety block | `ai-gemini.test.ts` (fake client), `analysis.test.ts` (invalid output not charged) | ✅ fake · ⛔ live |
| REL13 | Analysis without job description; category scores; deterministic overall | AN1–AN4, AN12 | ✅ |
| REL14 | Insufficient evidence | AN2 (not assessable), < 60 % coverage → no overall; SAL10 (career guidance) | ✅ |
| REL15 | Report persistence, history, reopen without AI | AN9; AN15 e2e | ✅ unit · ⏳ e2e (1.3.4 migration) |
| REL16 | PDF in English and Indonesian | AN13 | ✅ |
| REL17 | Report deletion and ownership | AN8 (unit + `resume_analyses_rls.sql`) | ✅ unit · ✅ SQL rehearsal · ⏳ staging |
| REL18 | Local and international salary | SAL3, SAL4, SAL13, SAL14 | ✅ |
| REL19 | Missing or stale benchmark | SAL5, SAL7 | ✅ |
| REL20 | Currency conversion source and date | SAL6 | ✅ |
| REL21 | Responsive phone, tablet, desktop | `responsive.spec.ts` (dashboard, analysis, salary, settings at 375, 768, 1280 px, English and Indonesian), `mobile.spec.ts`, public width checks | ✅ |
| REL22 | Security headers | `smoke.spec.ts` (pages and API) | ✅ |
| REL23 | Secrets and bundle | Build output grep (no key name, SDK or prompt); git history pattern scan; `no-admin-key.test.ts` | ✅ |

## Salary and career insights (1.3.5)

| ID | Scenario | Expected | Level | Status |
|---|---|---|---|---|
| SAL1 **P0** | Benchmark data contract | Every source records name, URL, licence, period, reference and retrieval dates, currency, pay period, basis and population; every mapped occupation exists; percentiles ordered; 38 provinces + national; 17 industries | U | ✅ `salary.test.ts` |
| SAL2 **P0** | No AI, no network | Salary code imports no AI module and makes no `fetch`; viewing estimates sends no AI request | U · E | ✅ unit · ✅ `salary.spec.ts` |
| SAL3 **P0** | Local estimate | Indonesia: the published BPS average for the occupation group and province, net monthly IDR, with caveats; industry average as context | U | ✅ |
| SAL4 **P0** | International estimate | US and UK: published annual percentiles, monthly equivalent (÷ 12), suppressed percentiles `null` and flagged; remote arrangement adds the "not a remote-hire rate" caveat | U | ✅ |
| SAL5 **P0** | Insufficient data | No role, another local country, unsupported target countries (never US numbers), contractors, no matching occupation, cells BPS didn't publish → `insufficient_data`, no number | U · C | ✅ |
| SAL6 **P0** | Currency conversion | Cross rates through the ECB EUR snapshot, deterministic; the rate, date, source and "indicative" note shown | U · C | ✅ |
| SAL7 | Freshness | Benchmarks stale after 18 (BPS) or 30 months (BLS, ONS), rates after 14 days; stale data shows a warning | U · C | ✅ |
| SAL8 | Traceability | Every available estimate for every family, province and country has a source URL and date | U | ✅ |
| SAL9 | Role suggestion | Resume titles in English and Indonesian map to the most specific job family; unknown titles → none (user picks) | U | ✅ |
| SAL10 **P0** | Career positioning grounded | Evidence quotes not found in the CV are dropped; no evidence → no guidance (`career_no_evidence`); next roles and market advice with pay figures removed (`salary_removed`); job family must be a listed id | U | ✅ |
| SAL11 | Old reports | Reports saved before 1.3.5 (schema 1) load and say "Run a new analysis" for career guidance | U · C · E | ✅ unit and component · ⏳ e2e skipped until the 1.3.4 migration is on staging |
| SAL12 | Report page | Local, international, career and market sections in this order; guidance labelled "not a prediction"; AI job family pre-selects the role | C | ✅ `analysis-report-view.test.tsx` |
| SAL13 | Salary cards | Numbers, sources and links, conversion, caveats; English and Indonesian | C | ✅ `salary-insights.test.tsx` |
| SAL14 | Salary page on staging | Nav link, role choice, BPS / BLS / ONS / MOM sources, Singapore and Malaysia show figures (1.4.1), Australia → insufficient data with the covered countries, province change, no sideways scroll at 1440 and 375 px; signed-out visit redirects | E | ✅ 2026-12-10 |
| SAL15 | Live career guidance quality | Grounded, non-guaranteeing guidance on the synthetic corpus | Eval | ✅ 2026-12-09 (job family matched on the corpus) |
| SAL16 | Role search and roles not listed | Typing matches role names and keywords in both languages ("ux" → UI/UX or product designer); occupation groups are always offered; a group gives the Indonesian estimate and "needs a listed role" abroad; UI/UX designer has US (BLS 15-1255) and UK (2141) data | U, C | ✅ `salary.test.ts`, `salary-insights.test.tsx` |

## AI resume analysis (1.3.4)

| ID | Scenario | Expected | Level | Status |
|---|---|---|---|---|
| AN1 **P0** | Rubric | Weights add to 100; all assessable → Σ(score × weight)/100; unassessable left out and rescaled; < 60 % coverage → no overall; bands at edges | U | ✅ `analysis.test.ts` |
| AN2 **P0** | Model output is untrusted | Out-of-range scores and unknown categories rejected; an `overall` field from the model ignored; missing categories and scores without evidence → not assessable; control/bidi characters removed | U | ✅ |
| AN3 **P0** | Fact-preserving rewrites | Rewrites whose original isn't in the CV, or that add numbers, are removed; `[placeholders]` allowed | U | ✅ |
| AN4 **P0** | Prompt | Report language; no overall score; no protected characteristics; CV wrapped as data, `</resume>` stripped; length cap | U | ✅ |
| AN5 **P0** | Consent | Request without consent refused (`consent_required`) | U | ✅ |
| AN6 **P0** | Quota | 4th analysis in a month refused without an AI call; failures (invalid output, failed save) not charged; duplicate request returns the saved report with no second charge | U · S | ✅ unit · ✅ SQL rehearsal (`ai_usage_quota.sql`) |
| AN7 **P0** | Commit before keeping output | If the quota commit fails, the saved report is deleted | U | ✅ |
| AN8 **P0** | Ownership | Another user's resume → `not_found` (no AI call); another user's report can't be read or deleted; can't insert for another user or link their resume; no updates; anon nothing | U · S | ✅ unit · ✅ `resume_analyses_rls.sql` on local rehearsal (2026-12-09) · ⏳ staging |
| AN9 **P0** | Reopen without AI | Opening and listing reports makes no AI call and uses no quota | U | ✅ |
| AN10 **P0** | Uploaded file | Read, deleted and verified before the AI call; deletion failure stops before AI; deleted even when the request stops early; wrong content type and scanned PDFs refused | U | ✅ |
| AN11 | No raw CV text stored | The saved row has no CV text beyond short evidence quotes; hidden sections aren't sent | U | ✅ |
| AN12 | Report page | Every required section; plain-text rendering (no HTML); builder links only for resume sources; "no overall score" state; Indonesian chrome | C | ✅ `analysis-report-view.test.tsx` |
| AN13 | PDF | PDF in English and Indonesian with the report's labels and rubric version; unsupported characters replaced; from 1.3.5 also career and market positioning | U | ✅ `analysis-pdf.test.ts` |
| AN14 | Analysis page on staging | Nav link; form or a clear "not available" notice; consent needed before the button works; signed-out visit redirects; fits 375 px in both languages; "How it works" panel; no free-tier notice | E | ✅ 2026-12-09 |
| AN15 | Saved report on staging | Opens, 8 categories, PDF downloads, delete works; "saved under Your reports" note | E | ✅ 2026-12-09 |
| AN16 | Live analysis quality | Grounded feedback on the synthetic corpus | Eval | ✅ 2026-12-09 `analysis-ai.eval.test.ts` (en, id) |
| AN17 | Live analysis end to end | Upload a fictional CV → quota → Gemini → save → report opens (`E2E_AI=1`) | E | ✅ 2026-12-09, after adding the fallback model (main model returned 503 to every request) |
| AI9 | Fallback model and time budget | 503/429 twice on the main model → fallback model; at most 4 attempts; `none` turns it off. With a time budget (analysis: 270 s) a timed-out attempt is retried while at least 45 s are left | U | ✅ `ai-gemini.test.ts` |
| AN18 | Today's date and where to fix | The prompt carries today's date (recent dates and "Present" aren't called future or typos); action items keep a `quote` only if it is in the resume, and a `suggestion` only without new numbers; the report shows "What to fix first" with section, text to find, replacement and copy | U, C, Eval | ✅ `analysis.test.ts`, `analysis-report-view.test.tsx`, `analysis-ai.eval.test.ts` (recent-dates fixture) |

## English and Indonesian (1.3.3)

| ID | Scenario | Expected | Level | Status |
|---|---|---|---|---|
| L1 **P0** | Translation completeness | Indonesian has exactly the English keys; every value non-empty; same `{placeholders}`; plurals carry `{count}` | U + TypeScript | ✅ `i18n.test.ts` (and `Messages<typeof en>` makes a missing key a compile error) |
| L2 | Unused keys | Every message key is read somewhere in `src` (keys picked by a runtime value are listed as dynamic) | U | ✅ |
| L3 **P0** | Messages stay on the server | No client component imports the message files or the dictionary; landing/login copy and the other language not in `.next/static` | U + Build | ✅ unit · ✅ grep after `npm run build` (2026-12-09) |
| L4 **P0** | English default and fallback | No cookie or an unknown value → English; `/` is English | U/E | ✅ |
| L5 **P0** | Landing switch (signed out) | Choosing Bahasa Indonesia opens `/id`, `<html lang="id">`; `/` then redirects to `/id`; login is in Indonesian; back to English opens `/` | E | ✅ desktop + phone (2026-12-09) |
| L6 | `/id` without a saved choice | Indonesian, never redirected | E | ✅ |
| L7 **P0** | Settings switch (signed in) | Settings → Language translates the app at once; dashboard in Indonesian; saved to `profiles.locale` | E | ✅ app switch · ⏳ account save needs the 1.3.3 migration on staging (`PGRST204` until then) |
| L8 **P0** | Preference survives login | Sign-in copies `profiles.locale` into the cookie, or saves the device cookie to an empty profile | M | ⏳ needs the 1.3.3 migration on staging |
| L9 **P0** | App language never changes resume content | Switching the app language leaves titles, entries and section titles unchanged | U/E | ✅ (the app language is not read by the store, preview or exports) |
| L10 **P0** | Resume language | New/imported resume gets the chosen language; default section titles and document words (Present, months, employment types, levels) follow it in preview, PDF and DOCX; stored values stay English | U | ✅ `i18n.test.ts` |
| L11 | Changing the resume language | Renames only sections that still have a default title in some language | U | ✅ |
| L12 | Locale formatting | Numbers, IDR currency and dates in `en-GB` / `id-ID` | U | ✅ |
| L13 | Indonesian labels on a phone | Header, buttons and forms fit at 390 px | M/E | ✅ `/`, `/id`, `/login` (Indonesian) have no sideways scroll on Pixel 7 · signed-in phone builder ✅ in English |

## Themes and design refresh (1.2.2)

| ID | Test | Expected | Level | Status |
|---|---|---|---|---|
| TH1 | Saved preference applied before paint | Head script sets `dark` class and `color-scheme`; light/dark/system resolve correctly | U | ✅ `theme.test.ts` |
| TH2 | Paper in dark mode (desktop) | Preview page white, text black, `color-scheme: light`; after a live switch and after reload; chrome turns dark | E | ✅ `theme.spec.ts` |
| TH3 | Paper in dark mode (phone preview) | Preview page white | M | ✅ 2026-12-06 (iPhone 13 size) |
| TH4 | Dashboard thumbnail in dark mode | White paper thumbnail | E | ✅ `theme.spec.ts` |
| TH5 | Theme switch keyboard | Tab reaches the switch; arrow keys change the theme; focus visible | M | ✅ 2026-12-06 |
| TH6 | Theme persists | Choice survives reload; System removes the stored value | E/M | ✅ `smoke.spec.ts` · manual |
| TH7 | Switching keeps edits | Typed values and scroll survive a theme switch | M | ✅ 2026-12-06 |
| TH8 | PDF/DOCX independent of theme | Exports use fixed document colors only | Code review | ✅ (`src/lib/export` reads no CSS variables) |
| TH9 | Contrast | Text tokens ≥ 4.5:1 in both themes (muted, numbering, status, success, warning, destructive) | M | ✅ computed 2026-12-06 |
| L1 | Landing page | Hero, anchors (`#product`, `#how-it-works`, `#features`, `#faq`, `#writing-tips`), CTA to login; no horizontal scroll at 390 px; no console errors; light and dark | E/M | ✅ `smoke.spec.ts` · manual |
| L2 | Landing claims | Every FAQ answer and proof point matches shipped behavior; no invented metrics, logos, pricing or legal links | Review | ✅ 2026-12-06 |
| IM20 | Import: Try again / Remove | After a failure, *Try again* and *Choose another file*; a chosen file can be removed | E | ✅ `import.spec.ts` |

## Writing guidance (1.2.0)

| ID | Test | Expected | Level | Status |
|---|---|---|---|---|
| WG1 **P0** | "Writing tips" beside Professional Summary | Dialog with the 5-part formula, tips, detailed (parts marked) and concise examples | C/E | ✅ unit · ✅ e2e (staging DB, 2026-12-05) |
| WG2 **P0** | "Writing tips" in Work Experience | PRAQ formula, tips, examples | C/E | ✅ unit · ✅ e2e (staging DB, 2026-12-05) |
| WG3 **P0** | Open and close the tips | Resume content unchanged; nothing inserted | C/E | ✅ unit · ✅ e2e (staging DB, 2026-12-05) |
| WG4 | Keyboard and screen reader | Button announces a dialog; focus moves in, Escape closes, focus returns | C/E | ✅ unit (Escape) · ✅ e2e (staging DB, 2026-12-05) |
| WG5 | Examples | Every detailed example marks every formula part; examples are labelled "don't copy" | U | ✅ |
| WG6 | Owner approval of example wording (D3) | Approved | M | ⏳ owner |
