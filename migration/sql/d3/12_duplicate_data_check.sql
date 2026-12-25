-- =============================================================================
-- Query ID   : D3-Q12
-- Name       : Duplicate Data Verification (Aggregate Only)
-- Purpose    : Detect potential duplicate customers (normalized phone),
--              duplicate order_number per shop, duplicate POS sale_number,
--              duplicate employee names/phones, duplicate cashbook references,
--              and duplicate attendance sessions.
-- Tables     : public.customers, public.orders, public.pos_sales,
--              public.employees, public.cashbook_entries, public.attendance_records
-- Load Risk  : LOW
-- Safety     : 100% READ-ONLY, ZERO PII (returns counts only, never duplicate values)
-- =============================================================================

BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '15s';
SET LOCAL lock_timeout = '2s';

SELECT 'DUP-001' AS audit_id, 'customers (same shop + normalized_phone)' AS entity_check,
       COUNT(*)::bigint AS duplicate_groups,
       COALESCE(SUM(cnt - 1), 0)::bigint AS excess_rows
FROM (
  SELECT shop_id, normalized_phone, COUNT(*) AS cnt
  FROM public.customers
  WHERE COALESCE(TRIM(normalized_phone), '') <> ''
  GROUP BY shop_id, normalized_phone
  HAVING COUNT(*) > 1
) d

UNION ALL

SELECT 'DUP-002', 'orders (same shop + order_number)',
       COUNT(*)::bigint, COALESCE(SUM(cnt - 1), 0)::bigint
FROM (
  SELECT shop_id, order_number, COUNT(*) AS cnt
  FROM public.orders
  GROUP BY shop_id, order_number
  HAVING COUNT(*) > 1
) d

UNION ALL

SELECT 'DUP-003', 'pos_sales (same business + sale_number)',
       COUNT(*)::bigint, COALESCE(SUM(cnt - 1), 0)::bigint
FROM (
  SELECT business_id, sale_number, COUNT(*) AS cnt
  FROM public.pos_sales
  GROUP BY business_id, sale_number
  HAVING COUNT(*) > 1
) d

UNION ALL

SELECT 'DUP-004', 'employees (same shop + lower trimmed name)',
       COUNT(*)::bigint, COALESCE(SUM(cnt - 1), 0)::bigint
FROM (
  SELECT shop_id, LOWER(TRIM(name)) AS norm_name, COUNT(*) AS cnt
  FROM public.employees
  GROUP BY shop_id, LOWER(TRIM(name))
  HAVING COUNT(*) > 1
) d

UNION ALL

SELECT 'DUP-005', 'cashbook_entries (same shop + reference_type + reference_id + type + amount)',
       COUNT(*)::bigint, COALESCE(SUM(cnt - 1), 0)::bigint
FROM (
  SELECT shop_id, reference_type, reference_id, type, amount, COUNT(*) AS cnt
  FROM public.cashbook_entries
  WHERE reference_id IS NOT NULL
  GROUP BY shop_id, reference_type, reference_id, type, amount
  HAVING COUNT(*) > 1
) d

UNION ALL

SELECT 'DUP-006', 'attendance_records (same employee + type + Jakarta date)',
       COUNT(*)::bigint, COALESCE(SUM(cnt - 1), 0)::bigint
FROM (
  SELECT employee_id, type, (created_at AT TIME ZONE 'Asia/Jakarta')::date AS work_date, COUNT(*) AS cnt
  FROM public.attendance_records
  GROUP BY employee_id, type, (created_at AT TIME ZONE 'Asia/Jakarta')::date
  HAVING COUNT(*) > 1
) d;

ROLLBACK;
