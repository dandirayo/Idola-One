-- =============================================================================
-- Query ID   : D3-Q16
-- Name       : Storage & Attachment Metadata Summary
-- Purpose    : Inspect storage.buckets and storage.objects metadata only
--              (counts, total bytes, date range) and compare with DB photo_path
--              references in public.attendance_records.
-- Tables     : storage.buckets, storage.objects, public.attendance_records
-- Load Risk  : VERY LOW (metadata only; never reads file bodies or signed URLs)
-- Safety     : 100% READ-ONLY, ZERO PII, NO FILE DOWNLOADS
-- =============================================================================

BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '15s';
SET LOCAL lock_timeout = '2s';

-- 16A. Storage Buckets & Object Totals (Metadata Only)
SELECT
  b.id AS bucket_id,
  b.public AS is_public,
  COUNT(o.id)::bigint AS object_count,
  COALESCE(SUM((o.metadata->>'size')::bigint), 0)::bigint AS total_bytes,
  pg_size_pretty(COALESCE(SUM((o.metadata->>'size')::bigint), 0)::bigint) AS total_size,
  MIN(o.created_at) AS earliest_object_at,
  MAX(o.created_at) AS latest_object_at
FROM storage.buckets b
LEFT JOIN storage.objects o ON o.bucket_id = b.id
GROUP BY b.id, b.public
ORDER BY b.id;

-- 16B. Cross-Check attendance_records.photo_path vs storage.objects (attendance-photos)
WITH db_refs AS (
  SELECT DISTINCT TRIM(photo_path) AS path
  FROM public.attendance_records
  WHERE COALESCE(TRIM(photo_path), '') <> ''
),
bucket_objs AS (
  SELECT name AS path
  FROM storage.objects
  WHERE bucket_id = 'attendance-photos'
)
SELECT
  (SELECT COUNT(*)::bigint FROM db_refs) AS db_distinct_photo_refs,
  (SELECT COUNT(*)::bigint FROM bucket_objs) AS storage_object_count,
  (SELECT COUNT(*)::bigint FROM db_refs d LEFT JOIN bucket_objs b ON b.path = d.path WHERE b.path IS NULL) AS db_refs_missing_in_storage,
  (SELECT COUNT(*)::bigint FROM bucket_objs b LEFT JOIN db_refs d ON d.path = b.path WHERE d.path IS NULL) AS storage_objects_unreferenced_in_db;

ROLLBACK;
