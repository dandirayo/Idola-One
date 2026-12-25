-- =============================================================================
-- Query ID   : D3-Q07
-- Name       : Laundry Transaction & POS Sales Summary (Historical Breakdown)
-- Purpose    : Aggregate orders by status, payment status, and monthly period
--              (Asia/Jakarta), plus order_items, POS sales, and B2B project batches.
-- Tables     : public.orders, public.order_items, public.pos_sales,
--              public.pos_sale_items, public.laundry_projects, public.laundry_project_batches
-- Load Risk  : LOW (single-table group-by aggregations, no fan-out joins)
-- Safety     : 100% READ-ONLY, ZERO PII
-- =============================================================================

BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '15s';
SET LOCAL lock_timeout = '2s';

-- 7A. Orders by Domain Status & Payment Status
SELECT
  order_status,
  payment_status,
  COUNT(*)::bigint AS order_count,
  COALESCE(SUM(total_price), 0)::bigint AS sum_total_price,
  COALESCE(SUM(paid_amount), 0)::bigint AS sum_paid_amount,
  COALESCE(SUM(GREATEST(total_price - paid_amount, 0)), 0)::bigint AS sum_receivable
FROM public.orders
GROUP BY order_status, payment_status
ORDER BY order_status, payment_status;

-- 7B. Monthly Laundry Orders Breakdown (by Order Date in Asia/Jakarta)
SELECT
  to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY') AS tx_year,
  to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'MM') AS tx_month,
  COUNT(*)::bigint AS order_count,
  COALESCE(SUM(total_price), 0)::bigint AS sum_total_price,
  COALESCE(SUM(paid_amount), 0)::bigint AS sum_paid_amount,
  COALESCE(SUM(GREATEST(total_price - paid_amount, 0)), 0)::bigint AS sum_receivable_snapshot
FROM public.orders
GROUP BY 1, 2
ORDER BY 1, 2;

-- 7C. Order Items, POS Sales & B2B Batches Volume
SELECT 'order_items' AS entity, COUNT(*)::bigint AS record_count, COALESCE(SUM(subtotal), 0)::bigint AS total_amount
FROM public.order_items
UNION ALL
SELECT 'pos_sales', COUNT(*)::bigint, COALESCE(SUM(total), 0)::bigint
FROM public.pos_sales
UNION ALL
SELECT 'pos_sale_items', COUNT(*)::bigint, COALESCE(SUM(subtotal), 0)::bigint
FROM public.pos_sale_items
UNION ALL
SELECT 'laundry_project_batches', COUNT(*)::bigint, COALESCE(SUM(pieces), 0)::bigint
FROM public.laundry_project_batches;

ROLLBACK;
