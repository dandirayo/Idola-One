-- =============================================================================
-- Query ID   : D3-Q08
-- Name       : Payment Summary by Method, Period & Source
-- Purpose    : Aggregate payments received by payment date (Asia/Jakarta) and
--              method, separating laundry payments, B2B project payments, and POS.
-- Tables     : public.payments, public.laundry_project_payments, public.pos_sales
-- Load Risk  : LOW
-- Safety     : 100% READ-ONLY, ZERO PII
-- =============================================================================

BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '15s';
SET LOCAL lock_timeout = '2s';

-- 8A. Laundry Payments by Method (All-Time)
SELECT
  COALESCE(NULLIF(TRIM(method), ''), '(EMPTY)') AS payment_method,
  COUNT(*)::bigint AS payment_count,
  COALESCE(SUM(amount), 0)::bigint AS total_amount,
  MIN(created_at) AS earliest_at,
  MAX(created_at) AS latest_at
FROM public.payments
GROUP BY 1
ORDER BY 1;

-- 8B. Monthly Laundry Payments Received (by Payment Date in Asia/Jakarta)
SELECT
  to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY') AS pay_year,
  to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'MM') AS pay_month,
  COALESCE(NULLIF(TRIM(method), ''), '(EMPTY)') AS payment_method,
  COUNT(*)::bigint AS payment_count,
  COALESCE(SUM(amount), 0)::bigint AS total_amount
FROM public.payments
GROUP BY 1, 2, 3
ORDER BY 1, 2, 3;

-- 8C. B2B Project Payments & POS Payments (Non-Overlapping Sources)
SELECT 'laundry_project_payments' AS source_table,
       COALESCE(NULLIF(TRIM(method), ''), '(EMPTY)') AS payment_method,
       COUNT(*)::bigint AS record_count,
       COALESCE(SUM(amount), 0)::bigint AS total_amount
FROM public.laundry_project_payments
GROUP BY 2
UNION ALL
SELECT 'pos_sales',
       COALESCE(NULLIF(TRIM(payment_method), ''), '(EMPTY)'),
       COUNT(*)::bigint,
       COALESCE(SUM(total), 0)::bigint
FROM public.pos_sales
GROUP BY 2
ORDER BY 1, 2;

ROLLBACK;
