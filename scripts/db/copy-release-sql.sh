#!/usr/bin/env bash
# Copies the 1.4.1 production database update to the clipboard: the four new migrations in order,
# then a read-only check. Paste it into the Supabase SQL Editor and click Run.
# Each migration is its own transaction and safe to run again.
#
#   bash scripts/db/copy-release-sql.sh            # copy to the clipboard
#   bash scripts/db/copy-release-sql.sh --print    # print instead
#
# Production only after a verified full backup (bash scripts/db/backup-production.sh).
set -euo pipefail
cd "$(dirname "$0")/../.."

FILES=(
  supabase/migrations/20261209000000_v1_3_2_ai_usage_and_import_review.sql
  supabase/migrations/20261210000000_v1_3_3_locale_preferences.sql
  supabase/migrations/20261211000000_v1_3_4_resume_analyses.sql
  supabase/migrations/20261212000000_v1_4_1_analysis_versions.sql
)

release_sql() {
  cat "${FILES[@]}"
  cat <<'SQL'

-- Check (read-only): every line should say OK.
SELECT item, result FROM (
  SELECT 1 AS n, 'AI usage table' AS item, CASE WHEN to_regclass('public.ai_usage') IS NOT NULL THEN 'OK' ELSE 'MISSING' END AS result
  UNION ALL SELECT 2, 'language preference', CASE WHEN EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'locale') THEN 'OK' ELSE 'MISSING' END
  UNION ALL SELECT 3, 'resume language', CASE WHEN EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'resumes' AND column_name = 'language') THEN 'OK' ELSE 'MISSING' END
  UNION ALL SELECT 4, 'analysis reports table', CASE WHEN to_regclass('public.resume_analyses') IS NOT NULL THEN 'OK' ELSE 'MISSING' END
  UNION ALL SELECT 5, 'report version tracking', CASE WHEN EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'resume_analyses' AND column_name = 'content_hash') THEN 'OK' ELSE 'MISSING' END
  UNION ALL SELECT 6, 'resumes still in the database', (SELECT count(*)::text FROM public.resumes)
) AS checks ORDER BY n;
SQL
}

if [ "${1:-}" = "--print" ]; then
  release_sql
else
  release_sql | pbcopy
  echo "✅ Copied. Now paste it (Cmd+V) into the Supabase SQL Editor of the PRODUCTION project and click Run."
fi
