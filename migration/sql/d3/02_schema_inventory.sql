-- =============================================================================
-- Query ID   : D3-Q02
-- Name       : Schema Metadata Inventory (Tables, Keys, Indexes, Triggers, RLS)
-- Purpose    : Inspect actual schema objects in public schema (tables, columns,
--              PKs, FKs, unique/check constraints, indexes, sequences, triggers,
--              functions, and RLS policies).
-- Tables     : information_schema & pg_catalog (metadata only)
-- Load Risk  : VERY LOW (catalog metadata only)
-- Safety     : 100% READ-ONLY, ZERO PII, statement_timeout=15s, lock_timeout=2s
-- =============================================================================

BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '15s';
SET LOCAL lock_timeout = '2s';

-- 2A. Tables, Column Count, Primary Key & Estimated Rows
SELECT
  n.nspname AS schema_name,
  c.relname AS table_name,
  (SELECT COUNT(*) FROM information_schema.columns col
   WHERE col.table_schema = n.nspname AND col.table_name = c.relname)::int AS column_count,
  COALESCE(c.reltuples, 0)::bigint AS est_rows,
  c.relrowsecurity AS rls_enabled,
  pg_size_pretty(pg_total_relation_size(c.oid)) AS total_size
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'r'
ORDER BY c.relname;

-- 2B. Constraints Summary (PRIMARY KEY, FOREIGN KEY, UNIQUE, CHECK)
SELECT
  tc.table_name,
  tc.constraint_type,
  COUNT(*)::int AS constraint_count
FROM information_schema.table_constraints tc
WHERE tc.table_schema = 'public'
GROUP BY tc.table_name, tc.constraint_type
ORDER BY tc.table_name, tc.constraint_type;

-- 2C. Foreign Key Relationships
SELECT
  tc.table_name AS source_table,
  kcu.column_name AS source_column,
  ccu.table_name AS target_table,
  ccu.column_name AS target_column,
  rc.delete_rule
FROM information_schema.table_constraints tc
JOIN information_schema.key_column_usage kcu
  ON tc.constraint_name = kcu.constraint_name AND tc.table_schema = kcu.table_schema
JOIN information_schema.constraint_column_usage ccu
  ON ccu.constraint_name = tc.constraint_name AND ccu.table_schema = tc.table_schema
JOIN information_schema.referential_constraints rc
  ON rc.constraint_name = tc.constraint_name AND rc.constraint_schema = tc.table_schema
WHERE tc.table_schema = 'public' AND tc.constraint_type = 'FOREIGN KEY'
ORDER BY tc.table_name, kcu.column_name;

-- 2D. Indexes, Triggers, Sequences, Functions & RLS Policies Count
SELECT 'indexes' AS object_type, COUNT(*)::bigint AS object_count
FROM pg_indexes WHERE schemaname = 'public'
UNION ALL
SELECT 'sequences', COUNT(*)::bigint
FROM information_schema.sequences WHERE sequence_schema = 'public'
UNION ALL
SELECT 'views', COUNT(*)::bigint
FROM information_schema.views WHERE table_schema = 'public'
UNION ALL
SELECT 'triggers', COUNT(*)::bigint
FROM information_schema.triggers WHERE trigger_schema = 'public'
UNION ALL
SELECT 'functions', COUNT(*)::bigint
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public'
UNION ALL
SELECT 'rls_policies', COUNT(*)::bigint
FROM pg_policies WHERE schemaname = 'public';

ROLLBACK;
