-- =============================================================================
-- Idola One — Server Phase D3: Production Read-Only Data Audit Pack
-- =============================================================================
-- STATUS: SIAP DIEKSEKUSI HANYA SETELAH PERSETUJUAN EKSPLISIT D3.
-- KESELAMATAN:
--   - 100% READ-ONLY (BEGIN READ ONLY ... ROLLBACK).
--   - ZERO PII: tidak pernah menampilkan nama, nomor HP, alamat, atau isi catatan.
--   - Hanya mengambil agregat & metadata untuk inventory, kualitas data, & baseline finansial.
--   - Gunakan user/role read-only jika tersedia.
--   - Jangan jalankan query berat di jam puncak operasional toko.
-- =============================================================================

BEGIN READ ONLY;

-- 1. Identitas & Versi Database
SELECT
  current_database() AS database_name,
  version() AS engine_version,
  now() AS audit_snapshot_at,
  pg_size_pretty(pg_database_size(current_database())) AS database_size;

-- 2. Inventaris Tabel & Estimasi Ukuran (Seluruh schema public)
SELECT
  t.relname AS table_name,
  t.reltuples::bigint AS est_row_count,
  pg_size_pretty(pg_total_relation_size(t.oid)) AS total_size
FROM pg_class t
JOIN pg_namespace n ON n.oid = t.relnamespace
WHERE n.nspname = 'public' AND t.relkind = 'r'
ORDER BY pg_total_relation_size(t.oid) DESC, t.relname ASC;

-- 3. Inventory Aktual Entitas Inti (Exact Count & Rentang Waktu)
SELECT 'shops' AS entity, COUNT(*)::bigint AS total_rows, MIN(created_at) AS earliest_at, MAX(created_at) AS latest_at FROM public.shops
UNION ALL SELECT 'employees', COUNT(*), MIN(created_at), MAX(created_at) FROM public.employees
UNION ALL SELECT 'customers', COUNT(*), MIN(created_at), MAX(created_at) FROM public.customers
UNION ALL SELECT 'services', COUNT(*), MIN(created_at), MAX(created_at) FROM public.services
UNION ALL SELECT 'orders', COUNT(*), MIN(created_at), MAX(created_at) FROM public.orders
UNION ALL SELECT 'order_items', COUNT(*), NULL::timestamptz, NULL::timestamptz FROM public.order_items
UNION ALL SELECT 'payments', COUNT(*), MIN(created_at), MAX(created_at) FROM public.payments
UNION ALL SELECT 'cashbook_entries', COUNT(*), MIN(created_at), MAX(created_at) FROM public.cashbook_entries
UNION ALL SELECT 'cash_transactions', COUNT(*), MIN(created_at), MAX(created_at) FROM public.cash_transactions
UNION ALL SELECT 'attendance_records', COUNT(*), MIN(created_at), MAX(created_at) FROM public.attendance_records
UNION ALL SELECT 'inventory_items', COUNT(*), MIN(created_at), MAX(created_at) FROM public.inventory_items
UNION ALL SELECT 'inventory_movements', COUNT(*), MIN(created_at), MAX(created_at) FROM public.inventory_movements
UNION ALL SELECT 'employee_requests', COUNT(*), MIN(created_at), MAX(created_at) FROM public.employee_requests;

-- 4. Pemeriksaan Kualitas Data (Aggregate Only — Zero PII)
SELECT 'duplicate_order_number' AS check_id, COUNT(*)::bigint AS findings
FROM (
  SELECT shop_id, order_number FROM public.orders GROUP BY shop_id, order_number HAVING COUNT(*) > 1
) d
UNION ALL
SELECT 'orphan_order_items', COUNT(*)::bigint
FROM public.order_items oi
LEFT JOIN public.orders o ON o.id = oi.order_id
WHERE o.id IS NULL
UNION ALL
SELECT 'orders_without_items', COUNT(*)::bigint
FROM public.orders o
LEFT JOIN public.order_items oi ON oi.order_id = o.id
WHERE oi.id IS NULL
UNION ALL
SELECT 'orphan_payments', COUNT(*)::bigint
FROM public.payments p
LEFT JOIN public.orders o ON o.id = p.order_id
WHERE o.id IS NULL
UNION ALL
SELECT 'order_paid_amount_mismatch', COUNT(*)::bigint
FROM public.orders o
LEFT JOIN (
  SELECT order_id, COALESCE(SUM(amount), 0) AS sum_paid FROM public.payments GROUP BY order_id
) p ON p.order_id = o.id
WHERE o.paid_amount <> COALESCE(p.sum_paid, 0)
UNION ALL
SELECT 'negative_inventory_stock', COUNT(*)::bigint
FROM public.inventory_items
WHERE stock < 0
UNION ALL
SELECT 'orphan_inventory_movements', COUNT(*)::bigint
FROM public.inventory_movements im
LEFT JOIN public.inventory_items ii ON ii.id = im.item_id
WHERE ii.id IS NULL
UNION ALL
SELECT 'attendance_missing_photo_path', COUNT(*)::bigint
FROM public.attendance_records
WHERE type = 'CHECK_IN' AND COALESCE(TRIM(photo_path), '') = '';

-- 5. Financial Baseline — Tanpa Join Fan-Out (Level Order)
SELECT
  shop_id,
  to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM') AS period_month,
  order_status,
  payment_status,
  COUNT(*)::bigint AS order_count,
  COALESCE(SUM(total_price), 0)::bigint AS sum_total_price,
  COALESCE(SUM(paid_amount), 0)::bigint AS sum_paid_amount,
  COALESCE(SUM(GREATEST(total_price - paid_amount, 0)), 0)::bigint AS sum_receivable
FROM public.orders
GROUP BY shop_id, to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM'), order_status, payment_status
ORDER BY shop_id, period_month, order_status;

-- 6. Financial Baseline — Payments per Metode
SELECT
  shop_id,
  to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM') AS period_month,
  method,
  COUNT(*)::bigint AS payment_count,
  COALESCE(SUM(amount), 0)::bigint AS sum_payment_amount
FROM public.payments
GROUP BY shop_id, to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM'), method
ORDER BY shop_id, period_month, method;

-- 7. Financial Baseline — Cashbook Entries (IN / OUT)
SELECT
  shop_id,
  to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM') AS period_month,
  type,
  method,
  COUNT(*)::bigint AS entry_count,
  COALESCE(SUM(amount), 0)::bigint AS sum_amount
FROM public.cashbook_entries
GROUP BY shop_id, to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM'), type, method
ORDER BY shop_id, period_month, type, method;

-- 8. Storage Inventory Metadata (Bucket Privat)
SELECT
  bucket_id,
  COUNT(*)::bigint AS object_count,
  COALESCE(SUM((metadata->>'size')::bigint), 0)::bigint AS total_bytes,
  pg_size_pretty(COALESCE(SUM((metadata->>'size')::bigint), 0)::bigint) AS total_size
FROM storage.objects
GROUP BY bucket_id
ORDER BY bucket_id;

ROLLBACK;
