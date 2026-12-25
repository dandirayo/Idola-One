-- =============================================================================
-- Query ID   : D3-Q11
-- Name       : Financial Reconciliation Checks (FIN-001 to FIN-007)
-- Purpose    : Detect financial discrepancies without join fan-out:
--              FIN-001 order_items subtotal vs order.total_price (note rounding)
--              FIN-002 order.paid_amount vs SUM(payments.amount)
--              FIN-003 potential duplicate payments (same order, amount, method, 60s)
--              FIN-004 paid status vs receivable consistency
--              FIN-005 cashbook_entries vs cash_transactions net delta
--              FIN-006 overpayment (paid_amount > total_price)
--              FIN-007 rounding check (total_price not multiple of 500)
-- Tables     : public.orders, public.order_items, public.payments,
--              public.cashbook_entries, public.cash_transactions
-- Load Risk  : LOW (pre-aggregated CTEs per order_id — zero fan-out)
-- Safety     : 100% READ-ONLY, ZERO PII
-- =============================================================================

BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '15s';
SET LOCAL lock_timeout = '2s';

WITH item_totals AS (
  SELECT
    order_id,
    COALESCE(SUM(subtotal), 0)::bigint AS sum_item_subtotal
  FROM public.order_items
  GROUP BY order_id
),
payment_totals AS (
  SELECT
    order_id,
    COUNT(*)::bigint AS payment_count,
    COALESCE(SUM(amount), 0)::bigint AS sum_payments
  FROM public.payments
  GROUP BY order_id
),
dup_payments AS (
  SELECT
    order_id,
    amount,
    method,
    date_trunc('minute', created_at) AS paid_minute,
    COUNT(*)::bigint AS cnt
  FROM public.payments
  GROUP BY 1, 2, 3, 4
  HAVING COUNT(*) > 1
),
ledger_delta AS (
  SELECT
    (SELECT COALESCE(SUM(CASE WHEN type = 'IN' THEN amount ELSE -amount END), 0)::bigint FROM public.cashbook_entries) AS cb_net,
    (SELECT COALESCE(SUM(CASE WHEN type = 'IN' THEN amount ELSE -amount END), 0)::bigint FROM public.cash_transactions) AS ct_net
)
SELECT
  'FIN-001' AS audit_id,
  'Order items subtotal vs order.total_price (may include min-3kg/rounding)' AS check_name,
  COUNT(*) FILTER (WHERE o.total_price <> COALESCE(i.sum_item_subtotal, 0))::bigint AS anomaly_count,
  COALESCE(SUM(o.total_price - COALESCE(i.sum_item_subtotal, 0))
    FILTER (WHERE o.total_price <> COALESCE(i.sum_item_subtotal, 0)), 0)::bigint AS net_diff_amount
FROM public.orders o
LEFT JOIN item_totals i ON i.order_id = o.id

UNION ALL

SELECT
  'FIN-002',
  'Order paid_amount vs SUM(payments.amount)',
  COUNT(*) FILTER (WHERE o.paid_amount <> COALESCE(p.sum_payments, 0))::bigint,
  COALESCE(SUM(o.paid_amount - COALESCE(p.sum_payments, 0))
    FILTER (WHERE o.paid_amount <> COALESCE(p.sum_payments, 0)), 0)::bigint
FROM public.orders o
LEFT JOIN payment_totals p ON p.order_id = o.id

UNION ALL

SELECT
  'FIN-003',
  'Potential duplicate payments (same order, amount, method, same minute)',
  COUNT(*)::bigint,
  COALESCE(SUM(amount * (cnt - 1)), 0)::bigint
FROM dup_payments

UNION ALL

SELECT
  'FIN-004',
  'Status vs receivable mismatch (PAID with balance > 0 or UNPAID with paid_amount > 0)',
  COUNT(*) FILTER (
    WHERE (UPPER(COALESCE(payment_status, '')) IN ('PAID', 'LUNAS') AND paid_amount < total_price)
       OR (UPPER(COALESCE(payment_status, '')) IN ('UNPAID', 'BELUM_BAYAR') AND paid_amount > 0)
  )::bigint,
  COALESCE(SUM(ABS(total_price - paid_amount)) FILTER (
    WHERE (UPPER(COALESCE(payment_status, '')) IN ('PAID', 'LUNAS') AND paid_amount < total_price)
       OR (UPPER(COALESCE(payment_status, '')) IN ('UNPAID', 'BELUM_BAYAR') AND paid_amount > 0)
  ), 0)::bigint
FROM public.orders

UNION ALL

SELECT
  'FIN-005',
  'Cash ledger delta (cashbook_entries net vs cash_transactions net)',
  CASE WHEN cb_net <> ct_net THEN 1 ELSE 0 END::bigint,
  (cb_net - ct_net)::bigint
FROM ledger_delta

UNION ALL

SELECT
  'FIN-006',
  'Overpayment check (order.paid_amount > order.total_price)',
  COUNT(*) FILTER (WHERE paid_amount > total_price)::bigint,
  COALESCE(SUM(paid_amount - total_price) FILTER (WHERE paid_amount > total_price), 0)::bigint
FROM public.orders

UNION ALL

SELECT
  'FIN-007',
  'Rounding check (order.total_price not divisible by 500)',
  COUNT(*) FILTER (WHERE MOD(total_price::bigint, 500) <> 0)::bigint,
  0::bigint
FROM public.orders;

ROLLBACK;
