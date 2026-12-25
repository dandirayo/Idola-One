-- =============================================================================
-- Query ID   : D3-Q06
-- Name       : Customer & B2B Project Summary
-- Purpose    : Aggregate customer totals, customers with/without orders,
--              customers with open receivables, loyalty points, and B2B projects.
-- Tables     : public.customers, public.orders, public.customer_point_balances,
--              public.customer_point_events, public.laundry_projects
-- Load Risk  : LOW (single-pass CTE aggregation)
-- Safety     : 100% READ-ONLY, ZERO PII (no customer names, phones, addresses)
-- =============================================================================

BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '15s';
SET LOCAL lock_timeout = '2s';

-- 6A. Customer Activity & Receivable Coverage (Anti-Double-Count CTE)
WITH order_per_customer AS (
  SELECT
    customer_id,
    COUNT(*)::bigint AS order_count,
    COALESCE(SUM(GREATEST(total_price - paid_amount, 0)) FILTER (
      WHERE LOWER(COALESCE(order_status, '')) NOT IN ('cancelled', 'canceled', 'batal', 'dibatalkan')
    ), 0)::bigint AS open_receivable
  FROM public.orders
  WHERE customer_id IS NOT NULL
  GROUP BY customer_id
)
SELECT
  COUNT(c.id)::bigint AS total_customers,
  COUNT(c.id) FILTER (WHERE COALESCE(o.order_count, 0) > 0)::bigint AS customers_with_orders,
  COUNT(c.id) FILTER (WHERE COALESCE(o.order_count, 0) = 0)::bigint AS customers_without_orders,
  COUNT(c.id) FILTER (WHERE COALESCE(o.open_receivable, 0) > 0)::bigint AS customers_with_receivables,
  COUNT(c.id) FILTER (WHERE COALESCE(TRIM(c.phone), '') = '')::bigint AS customers_missing_phone,
  MIN(c.created_at) AS earliest_customer_at,
  MAX(c.created_at) AS latest_customer_at
FROM public.customers c
LEFT JOIN order_per_customer o ON o.customer_id = c.id;

-- 6B. B2B Projects & Customer Loyalty Points Summary
SELECT
  (SELECT COUNT(*)::bigint FROM public.laundry_projects) AS total_b2b_projects,
  (SELECT COUNT(DISTINCT customer_id)::bigint FROM public.laundry_projects WHERE customer_id IS NOT NULL) AS distinct_b2b_customers,
  (SELECT COUNT(*)::bigint FROM public.customer_point_balances) AS customers_with_point_balance,
  (SELECT COALESCE(SUM(points), 0)::bigint FROM public.customer_point_balances) AS total_points_balance,
  (SELECT COUNT(*)::bigint FROM public.customer_point_events) AS total_point_events;

ROLLBACK;
