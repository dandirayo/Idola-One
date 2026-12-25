-- =============================================================================
-- Query ID   : D3-Q01
-- Name       : Database Inventory & Runtime Identity
-- Purpose    : Verify database identity, PostgreSQL version, timezone, encoding,
--              total database size, active extensions, and read-only session mode.
-- Tables     : pg_catalog (metadata only)
-- Load Risk  : VERY LOW (catalog metadata only)
-- Safety     : 100% READ-ONLY, ZERO PII, statement_timeout=15s, lock_timeout=2s
-- =============================================================================

BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '15s';
SET LOCAL lock_timeout = '2s';

-- 1A. Identity, Version, Timezone, Encoding & Database Size
SELECT
  current_database() AS database_name,
  current_user AS audit_role,
  current_setting('transaction_read_only') AS is_read_only_tx,
  version() AS engine_version,
  current_setting('TimeZone') AS db_timezone,
  pg_encoding_to_char(encoding) AS db_encoding,
  now() AS audit_snapshot_utc,
  now() AT TIME ZONE 'Asia/Jakarta' AS audit_snapshot_wib,
  pg_database_size(current_database())::bigint AS database_bytes,
  pg_size_pretty(pg_database_size(current_database())) AS database_size
FROM pg_database
WHERE datname = current_database();

-- 1B. Schemas & Table Count (Non-System)
SELECT
  table_schema,
  COUNT(*) FILTER (WHERE table_type = 'BASE TABLE')::bigint AS base_table_count,
  COUNT(*) FILTER (WHERE table_type = 'VIEW')::bigint AS view_count
FROM information_schema.tables
WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
GROUP BY table_schema
ORDER BY table_schema;

-- 1C. Installed Extensions
SELECT
  extname AS extension_name,
  extversion AS extension_version,
  n.nspname AS schema_name
FROM pg_extension e
JOIN pg_namespace n ON n.oid = e.extnamespace
ORDER BY extname;

ROLLBACK;
