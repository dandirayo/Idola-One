-- =============================================================================
-- Query ID   : D3-Q03
-- Name       : Table & Index Size Summary
-- Purpose    : Measure data size, index size, TOAST size, and total size per table
--              to plan backup capacity and identify largest/fastest-growing tables.
-- Tables     : pg_catalog (metadata only)
-- Load Risk  : VERY LOW (catalog metadata only)
-- Safety     : 100% READ-ONLY, ZERO PII, statement_timeout=15s, lock_timeout=2s
-- =============================================================================

BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '15s';
SET LOCAL lock_timeout = '2s';

SELECT
  n.nspname AS schema_name,
  c.relname AS table_name,
  COALESCE(c.reltuples, 0)::bigint AS est_rows,
  pg_relation_size(c.oid)::bigint AS data_bytes,
  pg_indexes_size(c.oid)::bigint AS index_bytes,
  pg_total_relation_size(c.oid)::bigint AS total_bytes,
  pg_size_pretty(pg_relation_size(c.oid)) AS data_size,
  pg_size_pretty(pg_indexes_size(c.oid)) AS index_size,
  pg_size_pretty(pg_total_relation_size(c.oid)) AS total_size
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'r'
ORDER BY pg_total_relation_size(c.oid) DESC, c.relname ASC;

ROLLBACK;
