-- =============================================================================
-- ResumeATS — schema report (READ-ONLY)
--
-- Purpose : describe the app's database objects so production and staging can be
--           compared. Reads system catalogs only; never reads table rows.
-- Run in  : Supabase Dashboard → SQL Editor, in PRODUCTION and in STAGING.
-- Output  : one result set with (section, object, detail). Use "Export → CSV",
--           save as schema-production.csv / schema-staging.csv, and compare.
-- Safety  : SELECT statements only. Safe to run on production.
-- =============================================================================

WITH app_tables AS (
  SELECT c.oid, c.relname
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relkind = 'r'
    AND c.relname IN ('profiles', 'resumes', 'resume_sections', 'resume_entries')
)
SELECT * FROM (
  -- 1. Postgres version (informational; staging should match production's major version)
  SELECT '0_server' AS section, 'version' AS object,
         split_part(version(), ' on ', 1) AS detail

  -- 2. Tables in public (flags anything the app doesn't know about)
  UNION ALL
  SELECT '1_table', c.relname,
         CASE WHEN c.relname IN ('profiles','resumes','resume_sections','resume_entries')
              THEN 'app table' ELSE 'NOT IN APP — investigate' END
         || ' | rls=' || c.relrowsecurity || ' | force_rls=' || c.relforcerowsecurity
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind IN ('r', 'v', 'm', 'p')

  -- 3. Columns
  UNION ALL
  SELECT '2_column', t.relname || '.' || a.attname,
         format_type(a.atttypid, a.atttypmod)
         || CASE WHEN a.attnotnull THEN ' NOT NULL' ELSE '' END
         || COALESCE(' DEFAULT ' || pg_get_expr(d.adbin, d.adrelid), '')
  FROM app_tables t
  JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum > 0 AND NOT a.attisdropped
  LEFT JOIN pg_attrdef d ON d.adrelid = t.oid AND d.adnum = a.attnum

  -- 4. Constraints (PK, FK with ON DELETE, UNIQUE, CHECK)
  UNION ALL
  SELECT '3_constraint', t.relname || '.' || con.conname, pg_get_constraintdef(con.oid)
  FROM app_tables t JOIN pg_constraint con ON con.conrelid = t.oid

  -- 5. Indexes
  UNION ALL
  SELECT '4_index', t.relname || '.' || i.relname, pg_get_indexdef(i.oid)
  FROM app_tables t
  JOIN pg_index x ON x.indrelid = t.oid
  JOIN pg_class i ON i.oid = x.indexrelid

  -- 6. RLS policies
  UNION ALL
  SELECT '5_policy', p.tablename || '.' || p.policyname,
         p.cmd || ' | roles=' || array_to_string(p.roles, ',')
         || ' | using=' || COALESCE(regexp_replace(p.qual, '\s+', ' ', 'g'), '-')
         || ' | check=' || COALESCE(regexp_replace(p.with_check, '\s+', ' ', 'g'), '-')
  FROM pg_policies p
  WHERE p.schemaname = 'public'

  -- 7. Triggers on app tables and on auth.users
  UNION ALL
  SELECT '6_trigger', c.relname || '.' || tg.tgname, pg_get_triggerdef(tg.oid)
  FROM pg_trigger tg
  JOIN pg_class c ON c.oid = tg.tgrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE NOT tg.tgisinternal
    AND ((n.nspname = 'public' AND c.relname IN ('profiles','resumes','resume_sections','resume_entries'))
      OR (n.nspname = 'auth' AND c.relname = 'users'))

  -- 8. Functions in public (definition hashed so the output stays short and comparable)
  UNION ALL
  SELECT '7_function', p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')',
         'returns ' || pg_get_function_result(p.oid)
         || ' | security_definer=' || p.prosecdef
         || ' | config=' || COALESCE(array_to_string(p.proconfig, ','), '-')
         || ' | body_md5=' || md5(pg_get_functiondef(p.oid))
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'

  -- 9. Table privileges for the API roles
  UNION ALL
  SELECT '8_grant', g.table_name || ' → ' || g.grantee,
         string_agg(g.privilege_type, ',' ORDER BY g.privilege_type)
  FROM information_schema.role_table_grants g
  WHERE g.table_schema = 'public'
    AND g.table_name IN ('profiles','resumes','resume_sections','resume_entries')
    AND g.grantee IN ('anon', 'authenticated', 'service_role')
  GROUP BY g.table_name, g.grantee

  -- 10. Extensions
  UNION ALL
  SELECT '9_extension', e.extname, e.extversion
  FROM pg_extension e
) report
ORDER BY section, object;
