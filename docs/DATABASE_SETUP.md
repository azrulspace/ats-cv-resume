# ResumeATS — Database Setup

> Last updated: 2026-12-04
> Related: [STAGING_SETUP.md](STAGING_SETUP.md) · [ENVIRONMENT_CONFIGURATION.md](ENVIRONMENT_CONFIGURATION.md) · [DATA_MODEL.md](DATA_MODEL.md)

## 1. Databases

| Environment | Supabase project | Ref | Purpose |
|---|---|---|---|
| Production | (existing) | `bkwqokhkftonodszqsoy` | Live users. **No migrations, test data or experiments.** |
| Staging | `ordalincv-staging` (to be created by the owner) | `<STAGING_REF>` | Vercel Preview, local development, migration rehearsal |

Project refs aren't secret (they're part of the public URL), but keys and database passwords are, and never go in this repo.

## 2. Files

```
supabase/
  migrations/
    20261204000000_baseline_v1_0.sql   schema of version 1.0 (staging only)
    20261205000000_v1_2_import_and_safe_create.sql   version 1.2.0 additions (staging, then production)
  seed/
    staging_seed.sql                   synthetic test data (staging only)
  tests/
    rls_isolation.sql                  ownership / RLS checks (staging only, always rolls back)
  introspection/
    schema_report.sql                  read-only catalog report (safe on production)
  functions/
    import-sweeper/                    scheduled cleanup of leftover import files
  legacy/
    supabase-migration.sql             historical: what was run by hand on production
    supabase-grants-fix.sql            historical: grants added to production afterwards
```

The two legacy files stay for history (they were in the repository root until 1.2.0; the baseline migration's header still names that old location). Never run them. From now on, schema changes are **new files** in `supabase/migrations/`, named `YYYYMMDDHHMMSS_description.sql`, and never edits to an applied file.

## 3. Staging: execution order

Run each in **Supabase Dashboard → SQL Editor** of the **staging** project. Check the project name in the top bar before every run.

| # | File | When | Expected result |
|---|---|---|---|
| 1 | `migrations/20261204000000_baseline_v1_0.sql` | Once, on the empty project | "Success. No rows returned" |
| 2 | `introspection/schema_report.sql` | Right after 1; export CSV | 4 tables, 30 columns, 8 constraints, 10 indexes, 9 policies, 1 trigger, 1 function, 12 grants, plus server and extension rows (see §4) |
| 3 | — | Sign in once on the Preview URL; create user `rls.other@example.test` in Authentication → Users | 2 users |
| 4 | `seed/staging_seed.sql` (edit the email first) | After 3 | Table with 3 seed resumes |
| 5 | `tests/rls_isolation.sql` (edit the email first) | After 4, and after every future migration | `PASS: all RLS isolation checks` |

Safety built into the files:

- The **baseline** runs in one transaction and aborts if any app table already exists, so it can't run on production or twice on staging.
- The **seed** and the **RLS test** abort if the database has any user other than the two staging test users. Production has real users, so they refuse to run there.
- The **seed** skips resumes that already exist and never updates or deletes anything.
- The **RLS test** ends with `ROLLBACK`.

All four files were run against a local Postgres 14 with a minimal stand-in for Supabase's `auth` schema on 2026-12-04:

- The baseline applied, and the sign-up trigger created profiles.
- Both guards fired.
- The seed was idempotent.
- The RLS test passed, and with RLS deliberately switched off it correctly failed (`FAIL R1`).

Supabase runs a newer Postgres, so step 5 on real staging is the authoritative check.

### Migrations since 1.3.2 (release 1.4.0)

Run after the two files above, in this order, on **staging** first:

| # | File | Check afterwards |
|---|---|---|
| 6 | `migrations/20261209000000_v1_3_2_ai_usage_and_import_review.sql` | `tests/ai_usage_quota.sql` → `PASS: all AI usage checks` |
| 7 | `migrations/20261210000000_v1_3_3_locale_preferences.sql` | Settings → Language is remembered after signing out and in |
| 8 | `migrations/20261211000000_v1_3_4_resume_analyses.sql` | `tests/resume_analyses_rls.sql` → `PASS: all resume_analyses checks`; then `tests/rls_isolation.sql` |

All three are additive and idempotent, with rollback statements in their headers. On 2026-12-09 they were rehearsed on a local Postgres with the Supabase stand-in:
- applied in order and applied twice;
- rolled back (3 → 2 → 1);
- applied again;
- both SQL tests passed after each step.

Production: see [RELEASE_1.4.0.md](RELEASE_1.4.0.md) and the rules in §5–6.

**Applied to production on 2026-12-11** (with `20261212000000_v1_4_1_analysis_versions.sql`), by the owner in the SQL Editor, after a verified backup (§6). The update was first rehearsed twice on a schema-only restore of that backup. `bash scripts/db/copy-release-sql.sh` copies these four files plus a read-only check to the clipboard.

## 4. Does the baseline match production?

| Object | Status | How it was checked |
|---|---|---|
| Tables, columns, types, defaults, NOT NULL, primary keys, foreign keys | **Matches** | Production REST schema metadata, 2026-12-04 (no row data read) |
| Exposed database functions | **Matches** (none) | same |
| RLS policies | **Matches** | schema_report.sql, production vs staging, 2026-12-04 |
| Triggers (`on_auth_user_created`) and `handle_new_user` body | **Matches** | schema_report.sql, production vs staging, 2026-12-04 |
| Indexes | **Matches** | schema_report.sql, production vs staging, 2026-12-04 |
| `ON DELETE CASCADE` on foreign keys | **Matches** | schema_report.sql, production vs staging, 2026-12-04 |
| Grants to anon / authenticated / service_role | **Matches** | schema_report.sql, production vs staging, 2026-12-04 |
| Postgres major version, extensions | **Matches** | schema_report.sql, production vs staging, 2026-12-04 |

**Result (2026-12-04):** the production and staging schema reports are identical in all 80 rows, including Postgres 17.12 and extensions. The baseline migration is a faithful reproduction of production.

Confirmed on both: `anon` (signed-out) has `REFERENCES, SELECT, TRIGGER, TRUNCATE` on all four tables. The baseline grants only `SELECT`; the rest comes from Supabase's default privileges. `TRUNCATE` isn't limited by RLS. It isn't reachable through the REST API and the app exposes no database functions, so risk today is low. It's tracked as D6 and removed in Phase B with a new migration, tested on staging first.

**To repeat the comparison later:** run `introspection/schema_report.sql` in production (it's read-only and reads no rows) and in staging, export both as CSV, and compare. Every row should be identical except `0_server` (version) and `9_extension`, which may differ between Supabase project ages.

Any difference in `3_constraint`, `5_policy`, `6_trigger`, `7_function` or `8_grant` means production was changed by hand beyond the two root SQL files. **Don't change production to match.** Record the difference here, and add a new staging migration that reproduces production's actual state.

Known history gap: production was built by running `supabase/legacy/supabase-migration.sql` and then `supabase/legacy/supabase-grants-fix.sql` by hand. Whether `supabase-migration.sql` was edited after it was run (for example, the `font` column or the profile INSERT policy) is unknown. The `font` column is confirmed present on production; the INSERT policy is unconfirmed.

## 5. Production rules

- Read-only access only (the schema report, counts). No DDL, no data edits, no seed, no RLS test.
- No migration reaches production without: (1) it passing on staging, including `rls_isolation.sql`; (2) a verified full backup (§6); (3) explicit owner approval for that specific migration.

## 6. Backups (prerequisite for Phase B)

**Last verified full backup: 2026-12-11** (16 users, 15 resumes; every table's row count matched after restoring). To take a new one: `brew install postgresql@17` once, then `bash scripts/db/backup-production.sh`. It asks for the Session pooler connection string in the terminal, saves the dump to `~/Documents/ats-cv-resume-backups/` and verifies it by restoring it into a temporary local database.

The file `~/Documents/ats-cv-resume-backups/entry-positions-2026-12-04-pre-F1.json` covers one column of one table, and **isn't** a backup.

Required before any production migration:

1. **Check the plan's backups:** production dashboard → Database → Backups. Daily backups and point-in-time recovery depend on the plan; note what's available and its retention.
2. **Take a logical dump that the owner controls:**
   ```bash
   # Connection string: production dashboard → Connect → "Session pooler" URI.
   # Enter it when prompted; never paste it into chat, docs or shell history files.
   read -rs PROD_DB_URL
   pg_dump "$PROD_DB_URL" --schema=public --schema=auth --no-owner --no-privileges \
     --format=custom --file ~/Documents/ats-cv-resume-backups/prod-$(date +%Y%m%d-%H%M).dump
   unset PROD_DB_URL
   ```
   `pg_dump` must be the same or a newer major version than the server; the local Homebrew one is 14 and may need upgrading.
3. **Verify the restore on staging, not production:** restore into a scratch staging project or a local Postgres, then compare row counts per table with production. A backup that hasn't been restored isn't verified.
4. **Store it encrypted** (the dump contains personal data), and delete old dumps on a fixed schedule.
