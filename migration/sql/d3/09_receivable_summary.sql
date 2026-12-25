-- =============================================================================
-- Query ID   : D3-Q09
-- Name       : Receivable (Piutang) & Aging Summary
-- Purpose    : Measure open receivables from orders (excluding cancelled orders),
--              compare order.paid_amount vs SUM(payments.amount), and bucket aging.
-- Tables     : public.orders, public.payments
-- Load Risk  : LOW (pre-aggregated payment CTE prevents join fan-out)
-- Safety     : 100% READ-ONLY, ZERO PII
-- =============================================================================

BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '15s';
SET LOCAL lock_timeout = '2s';

WITH payment_per_order AS (
  SELECT
    order_id,
    COUNT(*)::bigint AS payment_count,
    COALESCE(SUM(amount), 0)::bigint AS sum_payments
  FROM public.payments
  GROUP BY order_id
),
order_receivables AS (
  SELECT
    o.id,
    o.order_status,
    o.payment_status,
    o.total_price,
    o.paid_amount,
    COALESCE(p.sum_payments, 0) AS sum_payments,
    GREATEST(o.total_price - o.paid_amount, 0) AS receivable_from_header,
    GREATEST(o.total_price - COALESCE(p.sum_payments, 0), 0) AS receivable_from_payments,
    EXTRACT(DAY FROM (now() - o.created_at))::int AS age_days
  FROM public.orders o
  LEFT JOIN payment_per_order p ON p.order_id = o.id
  WHERE LOWER(COALESCE(o.order_status, '')) NOT IN ('cancelled', 'canceled', 'batal', 'dibatalkan')
)
SELECT
  CASE
    WHEN receivable_from_header = 0 THEN '0_PAID_FULL'
    WHEN age_days <= 7 THEN '1_0_TO_7_DAYS'
    WHEN age_days <= 30 THEN '2_8_TO_30_DAYS'
    WHEN age_days <= 90 THEN '3_31_TO_90_DAYS'
    ELSE '4_OVER_90_DAYS'
  END AS aging_bucket,
  COUNT(*)::bigint AS order_count,
  COALESCE(SUM(total_price), 0)::bigint AS sum_total_price,
  COALESCE(SUM(paid_amount), 0)::bigint AS sum_paid_header,
  COALESCE(SUM(sum_payments), 0)::bigint AS sum_paid_ledger,
  COALESCE(SUM(receivable_from_header), 0)::bigint AS receivable_header,
  COALESCE(SUM(receivable_from_payments), 0)::bigint AS receivable_ledger
FROM order_receivables
GROUP BY 1
ORDER BY 1;

ROLLBACK;
