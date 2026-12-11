# ResumeATS — Data Model

> Last updated: 2026-12-04
> Current schema: `supabase/migrations/20261204000000_baseline_v1_0.sql` (reproduces production as applied from `supabase/legacy/supabase-migration.sql` + `supabase-grants-fix.sql`; see DATABASE_SETUP §4 for what's verified). Target schema: §5 (V1.1, **not applied, pending approval**; will be developed and tested on staging first).
> Related: [PRODUCT_SPEC.md](PRODUCT_SPEC.md) · [PLANS.md](PLANS.md)

## 1. Shape

```
auth.users 1──1 profiles 1──* resumes 1──* resume_sections 1──* resume_entries
                                                (ordered)          (ordered, JSONB content)
```

The resume is a **typed document stored relationally at two levels**:

- **Sections** are rows. They carry order, visibility, title and type.
- **Entries** are rows. Their fields live in `content JSONB`, and its shape is defined per section type in TypeScript and validated with Zod (V1.1).

Why this split:

- Order and visibility change independently of content, so they're columns that can be updated and indexed cheaply.
- Field sets differ per section and will grow. JSONB lets us add a section type or a field without a table migration.
- Every row has one owner chain (entry → section → resume → user), which keeps RLS simple.

## 2. Current tables (applied)

### profiles

| Column | Type | Notes |
|---|---|---|
| id | uuid PK → auth.users ON DELETE CASCADE | |
| email | text not null | |
| full_name, avatar_url | text | From Google metadata |
| created_at, updated_at | timestamptz | |

Created by the `on_auth_user_created` trigger (`handle_new_user`, SECURITY DEFINER). The create-resume action also upserts it as a fallback.

### resumes

| Column | Type | Default |
|---|---|---|
| id | uuid PK | gen_random_uuid() |
| user_id | uuid → profiles ON DELETE CASCADE | |
| title | text | 'Untitled Resume' |
| template_id | text | 'harvard' |
| page_size | text | 'A4' (`A4` \| `US_LETTER`) |
| font | text | 'calibri' (`calibri` \| `arial` \| `helvetica` \| `georgia` \| `times_new_roman`) |
| created_at, updated_at | timestamptz | now() |

### resume_sections

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| resume_id | uuid → resumes ON DELETE CASCADE | |
| section_type | text | See §6 |
| title | text | Display title, user-editable in V1.1 |
| position | int | 0-based order within the resume |
| is_visible | bool | Hidden sections are excluded from preview and export |
| is_collapsed | bool | Unused in the UI today |

### resume_entries

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| section_id | uuid → resume_sections ON DELETE CASCADE | |
| entry_type | text | Always equals the parent's `section_type` |
| content | jsonb | See §6 |
| position | int | 0-based order within the section |

Indexes: `resumes(user_id)`, `resume_sections(resume_id, position)`, `resume_entries(section_id, position)`, GIN on `content` (unused, remove in V1.1).

### Current RLS

- `profiles`: select, insert and update where `auth.uid() = id`
- `resumes`: all four operations where `auth.uid() = user_id`
- `resume_sections`: `FOR ALL` where the parent resume belongs to `auth.uid()`
- `resume_entries`: `FOR ALL` where the section's resume belongs to `auth.uid()`

### Added in 1.2.0 (migration `20261205000000_v1_2_import_and_safe_create.sql`; staging first)

**`import_jobs`**: one row per import. Owner-only RLS (select, insert, update; no delete: the rows are the record of what happened to each file). No access for `anon`. Column-level grants: users may insert only the file details and consent, and update only processing columns, so `created_at` (rate limit), `ai_consent`, file type and size can't be changed afterwards.

| Column | Meaning |
|---|---|
| id, user_id | Job and owner (`auth.users`, cascade delete) |
| status | `awaiting_upload` → `validating` → `extracting` → (`ocr`) → `analyzing` → `creating` → `completed`, or `failed` (CHECK) |
| file_name, file_type (`pdf`/`docx`), file_size (≤ 10 MB) | What the user chose (CHECKs) |
| file_path | `<user id>/<job id>.<ext>` in the private bucket while the original exists; null after deletion |
| file_deleted_at | Set only after the deletion is **verified** (folder listed again) |
| ai_consent, used_ai, used_ocr, page_count | Whether the user allowed AI reading and what was used |
| extracted_text, result | **Temporary** text and parsed data between steps; set to null when the job ends |
| warnings | What the user should check (shown in the editor's review banner) |
| error_code, error_message | Why it failed (no file content) |
| resume_id | The resume created (set null if that resume is deleted) |
| locked_until | One processing step at a time per job |

**Storage bucket `resume-imports`**: private, 10 MB limit, PDF and DOCX MIME types only. Policies let a signed-in user insert, read and delete objects only under their own folder (`<auth.uid()>/…`); no update (an original can't be overwritten). Originals are deleted when the job ends; `supabase/functions/import-sweeper` (scheduled) removes anything left after 60 minutes, fails jobs stalled for 15 minutes, and removes orphan files.

**`create_resume_with_sections(p_title, p_sections jsonb) → uuid`**: `SECURITY INVOKER`, `search_path = ''`, executable by `authenticated` only. Inserts the resume (owner = `auth.uid()`), its sections and entries in one transaction, so RLS still applies and a failure leaves nothing behind (fixes D4 / F3). At most 30 sections and 100 entries per section. Used by create from scratch, duplicate and import.

**Grants:** `TRUNCATE`, `TRIGGER` and `REFERENCES` removed from `anon` and `authenticated` on all public tables (part of D6). `anon` keeps `SELECT` for parity with production (RLS returns 0 rows); that is removed with the V1.1 migration.

### Added in 1.3.2 (migration `20261209000000_v1_3_2_ai_usage_and_import_review.sql`; staging first, idempotent, rollback in its header)

**`import_jobs.status`** also allows `review`: `analyzing` → `review` → (user confirms) `creating` → `completed`, or (user cancels) `failed` with `error_code = 'cancelled'`. At `review` the original file is already deleted and `extracted_text` is null; only `result` (the parsed data the user is checking) remains, and it is cleared when the job ends. A job left in `review` for 60 minutes is failed by the sweeper or by the user's next import. Without this migration the app skips the review step (it detects the CHECK violation) and creates the resume directly.

**`warnings`** entries are now `{ "code": "…", "count"?: n }` (translatable codes, see `ImportWarningCode` in `src/lib/import/limits.ts`); older string entries are still shown as they are.

**`ai_usage`**: the AI usage ledger, one row per AI request (import or analysis). No resume content, prompts or outputs are stored.

| Column | Meaning |
|---|---|
| id, user_id | Row and owner (`auth.users`, cascade delete) |
| feature | `import` or `analysis` |
| request_key | Idempotency key (the import job id, the analysis request id); `UNIQUE (user_id, feature, request_key)` |
| status | `reserved` → `succeeded` / `failed` / `released`; `expired` if a reservation is older than 10 minutes |
| model, input_tokens, output_tokens, latency_ms, cost_usd | Usage and estimated cost (no content) |
| error_code | Safe error code on failure |
| created_at, finished_at | When reserved and finished |

RLS: a user can **select** their own rows (to see the quota). No insert, update or delete grants for `anon` or `authenticated`: rows change only through the two functions below, so a user can't reset their quota without the service-role key.

**`reserve_ai_usage(p_feature, p_request_key, p_monthly_limit, p_daily_attempt_limit, p_global_daily_limit) → jsonb`**: `SECURITY DEFINER`, `search_path = ''`, executable by `authenticated` only, user = `auth.uid()`. Takes a per-user transaction advisory lock, expires stale reservations, then returns one of `duplicate` (same key; returns its state), `busy` (another AI task running), `quota_exceeded` (monthly successes ≥ limit), `daily_limit`, `global_limit`, or `reserved` with the new row id, plus `used`, `limit`, `resets_at`. Only successes count toward the monthly quota; failures and released reservations don't.

**`finish_ai_usage(p_id, p_outcome, p_model, p_input_tokens, p_output_tokens, p_latency_ms, p_cost_usd, p_error_code) → boolean`**: `SECURITY DEFINER`, the caller's own row only, only from `reserved` and within 10 minutes. The server uses an AI result only when this returns `true` (commit before use), so a lost commit can't give free AI output.

Tests: `supabase/tests/ai_usage_quota.sql` (staging only, always rolls back).

### Added in 1.3.3 (migration `20261210000000_v1_3_3_locale_preferences.sql`; staging first, idempotent, additive, rollback in its header)

**`profiles.locale`** `TEXT NULL`, `CHECK (locale IS NULL OR locale IN ('en','id'))`: the app language the user chose. `NULL` means "never chosen" (English). On sign-in, `/auth/callback` copies it into the `ordalincv-locale` cookie, or saves the device's cookie to the profile when the profile has none. `setLocaleAction` writes both. Pages read only the cookie, so there is no extra query per page. Existing RLS on `profiles` (own row) applies.

**`resumes.language`** `TEXT NOT NULL DEFAULT 'en'`, `CHECK (language IN ('en','id'))`: the language of the resume **document**, chosen when creating (from scratch or import) and in the editor's Document menu. Existing rows get `'en'`, so nothing changes for them. It controls only the words the app adds to the document (section default titles, "Present", month names, degree "in", employment types, proficiency levels, placeholders). It never translates what the user typed.

Stored values stay English (`"March"`, `"Full-time"`, `"Native / Bilingual"`), so `content` JSONB and the Zod schemas are unchanged; `src/lib/i18n/document.ts` displays them in the resume language. Section titles are stored content: changing the resume language renames only sections whose title is still a default title in some language (a renamed section is never touched). Duplicate copies the language; `create_resume_with_sections` gets it as a separate update in the same request, so the RPC signature is unchanged.

Without this migration the app still works: resumes are read with `select('*')`, so a missing `language` is just absent (the editor then hides the document language selector and everything stays English); writes to `resumes.language` and `profiles.locale` fail quietly (only the error code is logged) and the language lives in the device cookie only.

### Added in 1.3.4 (migration `20261211000000_v1_3_4_resume_analyses.sql`; staging first, idempotent, additive, rollback in its header)

**`resume_analyses`**: one row per completed, validated AI resume analysis. No raw CV text and no uploaded file are stored. The report keeps the model's feedback, including short quotes from the CV used as evidence.

| Column | Meaning |
|---|---|
| id, user_id | Row and owner (`auth.users`, cascade delete; default `auth.uid()`) |
| request_id | Client idempotency key; `UNIQUE (user_id, request_id)`. A repeated request returns the saved report |
| resume_id | The analyzed resume (`ON DELETE SET NULL`: the report stays when the resume is deleted); NULL for uploads |
| source_type, source_label | `resume` or `upload`; resume title or file name (≤ 200 chars) |
| language | Report language `en` / `id` |
| rubric_version, prompt_version, model | Versions used (`rubric-v1-2026-12`; `analysis-v1-2026-12-10` for 1.3.4 reports, `analysis-v2-2026-12-12` for the first 1.3.5 build, `analysis-v2-2026-12-13` from the 1.4.0 live-test fix, `analysis-v3-2026-12-15` from report v3, `analysis-v4.1-2026-12-10` from 1.4.1) and the Gemini model id |
| overall_score | 0–100 computed by the app, or NULL when coverage < 60 % |
| coverage | Percent of the rubric's weight that could be assessed |
| category_scores | `[{ id, weight, score\|null }]` (8 categories) |
| report | Validated report JSON (schema version 1 in 1.3.4, 2 from 1.3.5; see `src/lib/analysis/schema.ts`); ≤ 200 KB |
| created_at | When it was saved |

RLS: select, insert and delete only own rows; insert also requires a linked resume to be the user's own; no update (a saved report never changes); nothing for `anon`. Reading a report never calls the AI or touches the quota. Retention: until the user deletes the report or their account. Tests: `supabase/tests/resume_analyses_rls.sql` (staging only, always rolls back).

**Scoring** (`src/lib/analysis/rubric.ts`, `RUBRIC_VERSION`): weights ATS 20, Summary 15, Experience 20, Skills 10, Education 10, Grammar 10, Visual 10, Positioning 5. The model scores each category 0–100 with evidence, or marks it not assessable; it never computes the overall score. Overall = Σ(score × weight) / Σ(weight of assessable categories), rounded (equal to Σ(score × weight) / 100 when all are assessable). Unassessable categories are left out, never counted as 0 or 100; below 60 % coverage there is no overall score. A score without evidence or rationale is turned into "not assessable".

**Report schema version 2 (1.3.5)** adds two optional fields, so version 1 rows still load unchanged (no migration):
- `careerPositioning`: `{ currentScope, evidence[], nextRoles[{ title, rationale, gaps[] }], missingContext[], jobFamily|null }`, or `null` when the evidence was too thin. Evidence quotes must appear in the CV; `jobFamily` must be one of the ids in `src/lib/salary/data/families.json`.
- `marketPositioning`: `[{ action, reason }]` (up to 5).
- New `checks` codes: `career_no_evidence`, `salary_removed` (AI text mentioning pay figures is dropped).

**Salary benchmarks (1.3.5)** are not in the database. They are curated JSON files in `src/lib/salary/data/` (`families.json`, `bps.json`, `bls.json`, `ashe.json`, `mom.json` and `dosm.json` from 1.4.1, `fx.json`), validated by Zod at build time and refreshed by `scripts/salary/*` through pull requests. Estimates are computed in the browser and never stored. See [SALARY_DATA.md](SALARY_DATA.md).

**Uploads for analysis** go to the same private `resume-imports` bucket at `<user id>/analysis-<request id>.<pdf|docx>` (path built by the server). The server reads the file, deletes it and verifies the deletion before any AI call; if the request stops earlier the file is still deleted, and the import sweeper removes any leftover after its age limit.

### Added in 1.4.1 (migration `20261212000000_v1_4_1_analysis_versions.sql`; staging first, idempotent, additive, rollback in its header)

**`resume_analyses`** gets two nullable columns and two indexes. No data changes; reports saved earlier keep NULL.

| Column / index | Meaning |
|---|---|
| content_hash | SHA-256 (hex, CHECK `^[0-9a-f]{64}$`) of the exact text the analysis read (the resume as plain text, cut at 30,000 characters). Not the text itself. The report page and the builder panel compare it with the resume's current text: different → **Analysis outdated** |
| resume_updated_at | `resumes.updated_at` at the time of the analysis |
| `resume_analyses_resume_created_idx (resume_id, created_at DESC)` | Report history and latest report of one resume |
| `resume_analyses_user_hash_idx (user_id, content_hash)` | Finds an earlier upload of the same text, so saving an upload to the Resume Library twice reuses the first resume |

- **Relationships:** one resume → many reports (history). A report links to its resume (`resume_id`) and to the version it read (`content_hash`, `resume_updated_at`). Reports from uploads link to a resume only when the user chose **Save to Resume Library**. Older reports without a hash count as outdated when the resume was edited after them, otherwise "version unknown".
- **Without the migration** the 1.4.1 app still works: the insert is retried without the two columns (`PGRST204`/`42703`) and reports show "version unknown".
- **Saving an upload** creates the resume with `create_resume_with_sections` from the rule-based reading of the file text (no extra AI call). The original file is never kept (unchanged privacy rule).

## 3. Problems in the current model

| # | Problem | Effect |
|---|---|---|
| D1 | No CHECK constraints on `section_type`, `page_size`, `font`, `entry_type` | Bad values can be stored, and code must defend everywhere |
| D2 | `updated_at` is set only by app code, and editing an entry never touches `resumes.updated_at` | The dashboard "last edited" time and sort order are wrong |
| D3 | No uniqueness on `(resume_id, position)` / `(section_id, position)` | Duplicate or gapped positions give an unstable order |
| D4 | Create and duplicate are many separate inserts with no transaction | A failure part-way leaves a half-built resume. **Fixed in 1.2.0** (`create_resume_with_sections`) |
| D5 | Create, duplicate, rename and delete run with the **service-role key** (RLS bypassed); ownership relies on hand-written `.eq('user_id')` | One missed filter is a cross-user data leak. **Fixed in 1.2.0** (user session everywhere) |
| D6 | `anon` has `SELECT, REFERENCES, TRIGGER, TRUNCATE` on all tables (confirmed on production and staging, 2026-12-04) | `TRUNCATE` bypasses RLS. Not reachable through the REST API today, but unnecessary exposure |
| D7 | No revision or version on resumes | Two tabs silently overwrite each other |
| D8 | JSONB content has no version marker | Future field renames can't be migrated safely |
| D9 | RLS calls `auth.uid()` per row inside EXISTS | Slower than the `(select auth.uid())` initplan form |
| D10 | Loading a resume is 1 + 1 + N queries (one per section) | Slow editor load as sections grow |

## 4. Design principles for V1.1

1. **Database is the source of truth for ownership.** User requests use the user's JWT and RLS only. The service-role key is removed from the request path.
2. **Multi-row writes are one transaction.** Create, duplicate, reorder and autosave go through Postgres functions (RPC), defined `SECURITY INVOKER` so RLS still applies.
3. **Optimistic concurrency.** `resumes.revision` increments on every saved change. Saves send the revision they're based on, and a mismatch is a conflict, not an overwrite.
4. **Content is versioned and validated** at the application boundary (Zod), with `schema_version` stored per entry.

## 5. Target schema (V1.1 migration, not applied)

This will live in `supabase/migrations/<timestamp>_v1_1_hardening.sql`. It's applied to staging first, and to production only after a verified full backup and explicit approval (DATABASE_SETUP §5–6). Summary of the changes:

```sql
-- 5.1 Constraints (D1)
ALTER TABLE resumes
  ADD CONSTRAINT resumes_page_size_chk CHECK (page_size IN ('A4','US_LETTER')),
  ADD CONSTRAINT resumes_font_chk CHECK (font IN ('calibri','arial','helvetica','georgia','times_new_roman')),
  ADD CONSTRAINT resumes_title_len_chk CHECK (char_length(title) BETWEEN 1 AND 120);

ALTER TABLE resume_sections
  ADD CONSTRAINT sections_type_chk CHECK (section_type IN (
    'personal_info','summary','experience','education','projects','skills',
    'certifications','awards','volunteer','leadership','publications',
    'languages','references','custom')),
  ADD CONSTRAINT sections_title_len_chk CHECK (char_length(title) BETWEEN 1 AND 80),
  ADD COLUMN settings jsonb NOT NULL DEFAULT '{}';   -- per-section options, e.g. date format

ALTER TABLE resume_entries
  ADD COLUMN schema_version smallint NOT NULL DEFAULT 1;          -- D8
-- entry_type stays for compatibility; a trigger keeps it equal to the parent section_type.

-- 5.2 Ordering integrity (D3): deferrable so a reorder can swap positions in one transaction
ALTER TABLE resume_sections ADD CONSTRAINT sections_position_uniq
  UNIQUE (resume_id, position) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE resume_entries ADD CONSTRAINT entries_position_uniq
  UNIQUE (section_id, position) DEFERRABLE INITIALLY DEFERRED;

-- 5.3 Revision + timestamps (D2, D7)
ALTER TABLE resumes ADD COLUMN revision bigint NOT NULL DEFAULT 0;
-- Trigger set_updated_at() on all four tables.
-- Trigger touch_resume() on resume_sections / resume_entries insert, update and delete:
--   UPDATE resumes SET updated_at = now() WHERE id = <owning resume>.

-- 5.4 Singletons: at most one personal_info / summary / skills section per resume
CREATE UNIQUE INDEX sections_singleton_uniq ON resume_sections (resume_id, section_type)
  WHERE section_type IN ('personal_info','summary','skills');

-- 5.5 Grants (D6)
REVOKE ALL ON profiles, resumes, resume_sections, resume_entries FROM anon;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON profiles, resumes, resume_sections, resume_entries FROM authenticated;

-- 5.6 RLS rewritten with (select auth.uid()) (D9); policies split per command,
--     each with both USING and WITH CHECK.

-- 5.7 Drop the unused GIN index on resume_entries.content.
```

### 5.8 RPC functions (all `SECURITY INVOKER`, `SET search_path = ''`)

| Function | Purpose | Replaces |
|---|---|---|
| `create_resume(p_title text) → uuid` | Inserts the resume, 6 default sections and 3 singleton entries in one transaction | `createResumeAction` loop + service role (D4, D5) |
| `duplicate_resume(p_resume_id uuid) → uuid` | Deep copy in one statement set | `duplicateResumeAction` loop (D4, D5) |
| `reorder_sections(p_resume_id uuid, p_ids uuid[], p_revision bigint) → bigint` | Sets `position = array index`; checks the ids are exactly the resume's sections | N parallel updates in `SectionSidebar` |
| `reorder_entries(p_section_id uuid, p_ids uuid[], p_revision bigint) → bigint` | Same, for entries | **Nothing today: entry order isn't saved (F1)** |
| `save_resume_patch(p_resume_id uuid, p_revision bigint, p_patch jsonb) → bigint` | Applies changed resume fields, section fields and entry contents; bumps the revision; raises `40001` on a revision mismatch | Whole-resume rewrite in `useAutosave` |
| `get_resume(p_resume_id uuid) → jsonb` | Resume with ordered sections and entries in one round trip | 1 + 1 + N queries (D10) |

Patch format:

```json
{
  "resume":   { "title": "…", "page_size": "A4", "font": "arial" },
  "sections": [{ "id": "…", "title": "…", "is_visible": false }],
  "entries":  [{ "id": "…", "content": { … }, "schema_version": 1 }]
}
```

Only changed keys are sent. Rename, delete and add of resumes, sections and entries use the normal table API under RLS, because they're single-row writes.

## 6. Content schemas (entry `content`, schema_version 1)

These are defined as Zod schemas in `src/lib/sections/<type>.ts` (V1.1). The TypeScript types are inferred from them, replacing the hand-written interfaces in `src/types/resume.ts`. Unknown keys are kept; missing keys get defaults when parsed.

| Type | Fields |
|---|---|
| personal_info | full_name, professional_title, email, phone, city, country, linkedin_url, portfolio_url, github_url, other_links[{label,url}] |
| summary | summary, highlights[] |
| experience | job_title, company, employment_type, location, start_month, start_year, end_month, end_year, is_current, bullets[] |
| education | institution, degree, field, location, start_year, end_year, gpa, achievements[], details |
| projects | name, client, role, start_month, start_year, end_month, end_year, is_current, description, contributions[], technologies[], url |
| skills | categories[{id, name, skills[], position}] |
| certifications | name, issuer, issue_month, issue_year, expiry_month, expiry_year, credential_id, url |
| awards | name, issuer, date, description |
| volunteer | organization, role, location, start_month, start_year, end_month, end_year, is_current, bullets[] |
| leadership | organization, position, start_month, start_year, end_month, end_year, description |
| publications | title, publisher, date, description, url |
| languages | language, proficiency |
| references | full_name, position, organization, email, phone, relationship |
| custom | heading, subheading, date_range, description |

URL fields must be `http(s)://`. Months are stored as English month names, years as 4-digit strings.

## 7. Completion score

```
score = round(filled / total * 100)

personal_info : full_name, email, phone        3 points
summary       : summary non-empty               1
experience    : ≥1 entry with job_title+company 2
education     : ≥1 entry with institution       1
skills        : ≥1 category with ≥1 skill       1
                                        total   8
```

Optional sections never reduce the score. V1.1 tightens experience and education to need the named fields, not just any entry (today an empty entry counts).

## 8. Extensibility: adding a section type

No table change is needed. Steps:

1. Add the value to the `section_type` CHECK constraint (a one-line migration).
2. Add `src/lib/sections/<type>.ts` that exports a **section definition**:
   ```ts
   {
     type, defaultTitle, cardinality: 'singleton' | 'many', addable: true,
     schema,            // Zod, gives the TS type and the defaults
     entryLabel(c),     // collapsed card label
     Form,              // editor component
     toBlocks(c),       // → DocumentBlock[] for preview, PDF and DOCX
     completion?, atsRules?,
   }
   ```
3. Register it in `src/lib/sections/registry.ts`.

The preview, PDF, DOCX, Add-section sheet, completion and ATS checks all read from the registry, so they pick up the new type automatically. This replaces today's four separate 14-case `switch` statements.

**Status (1.2.0):** `src/lib/sections/registry.ts` exists with a Zod content schema per type (`contentSchemas`), `emptyContent()` (replacing the two duplicated `getEmptyContent`) and `parseContent()` (fills defaults for older rows). New resumes and imported data are validated with it before they reach the database. The forms, preview and exports still use their own switches; moving them onto the registry is a later step. Import also maps onto these schemas (`src/lib/import/mapToSections.ts`), so a new section type must be added there too if import should fill it.

**Field changes within a type:** add optional fields freely. For a rename or removal, bump `schema_version` and add an `upgrade(v1) → v2` function to the definition; content is upgraded when it's read and rewritten on the next save.

**Custom sections** use the generic `custom` schema and a user-chosen `title`. Several can exist per resume (no singleton index).

### Analysis report v3 (1.4.0)

`report.schemaVersion = 3`. Each `actionPlan` item may carry `quote` (text copied from the resume, kept only when the code finds it in the resume text) and `suggestion` (replacement wording, dropped if it adds a number the resume doesn't have). Both are optional, so v1 and v2 reports still load. The prompt also carries the server's date, so recent dates aren't reported as future dates or typos.

### Analysis report v4 (1.4.1)

`report.schemaVersion = 4`. Four optional fields; every earlier report still loads (unknown `checks` codes are dropped when read):
- `summary`: the Professional Summary against the Builder's five-part formula (`identity`, `scope`, `expertise`, `impact`, `leadership`), each `{ key, status: present|partial|missing|not_applicable|unknown, evidence[], explanation, recommendation }`; the summary text as analyzed; `current` and `suggested` counts (words, sentences, characters, status against 2–4 sentences / 40–90 words, computed in code); `suggestion` (dropped if it adds numbers); `limits` used at the time (`maxCharacters: null`: the Builder sets none). `null` when the writing call failed.
- `experience`: `{ direction, documentType: standard|academic|executive, entries[], plan[], reductionIdeas[], totalMonths, bulletLimit }`. Each entry: type (core, supporting, older, internship, freelance, project, volunteer), relevance, action (keep, shorten, consolidate, move, consider_removing), reason, `repetitive`, `hasImpact`, dates and months from the resume (code), bullet count and long bullets (code), and per bullet the PRAQ parts (`P`, `R`, `A`, `Q`: present|weak|missing), issue, suggestion and improvement. Entries and bullets must be found in the resume.
- `length`: `{ pageCount, pageSource: pdf|docx_metadata|builder_preview|null, status: recommended|review|optimize|context|unknown, documentType }`.
- `careerLevel`: `{ level: entry|junior|mid|senior|lead|manager, confidence, reasoning, evidence[] (quotes found in the resume), limitations[], nextLevel, gaps[], totalMonths }`.
- New `checks`: `level_no_evidence`, `date_claim_removed`, `summary_not_located`, `summary_evidence_removed`, `summary_suggestion_removed`, `entry_removed`, `bullet_removed`, `bullet_suggestion_removed`, `writing_unavailable`.

### Analysis report v5 (1.4.1 completion)

`report.schemaVersion = 5`, prompt `analysis-v5-2026-12-10`. Additions (all optional, so v1–v4 reports load unchanged):
- `summary.current/suggested.status`: `empty | too_short | short | ideal | long | too_long` (character guide; v4 reports keep `within | outside`); `summary.limits` now `{ tooShortBelow, minCharacters, maxCharacters, tooLongAbove, minSentences, maxSentences }` (v4: word limits).
- `experience.entries[].recommendedCount`, `consolidation`, `recommended[{ text, praq: { P, R, A, Q }, basedOn[] }]`: consolidated bullets; `basedOn` must be found in the resume and `text` may not add numbers. Per-bullet `suggestion`/`improvement` are null from v5.
- `skills`: `{ categories[{ name, listed[], evidenced[], suggested[] }], note }`: `listed` and `evidenced` must be found in the resume; `suggested` is never shown as the candidate's skill.
- New check `skill_removed`.
- Uploads on the Analysis page create resumes through `import_jobs` (unchanged table); reports always link to that resume. No migration in this completion.

