-- =============================================================================
-- Query ID   : D3-Q10
-- Name       : Cash Ledger, Expenses & Cash Closing Summary
-- Purpose    : Compare cashbook_entries vs cash_transactions (both exist in
--              LaundryApp schema), aggregate expenses and cash_closings.
-- Tables     : public.cashbook_entries, public.cash_transactions,
--              public.expenses, public.cash_closings
-- Load Risk  : LOW
-- Safety     : 100% READ-ONLY, ZERO PII
-- =============================================================================

BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '15s';
SET LOCAL lock_timeout = '2s';

-- 10A. Cashbook Entries Summary (by Type & Method)
SELECT
  'cashbook_entries' AS ledger_source,
  type,
  COALESCE(NULLIF(TRIM(method), ''), '(EMPTY)') AS method,
  COUNT(*)::bigint AS entry_count,
  COALESCE(SUM(amount), 0)::bigint AS total_amount,
  MIN(created_at) AS earliest_at,
  MAX(created_at) AS latest_at
FROM public.cashbook_entries
GROUP BY 2, 3
UNION ALL
-- 10B. Cash Transactions Summary (by Type & Method)
SELECT
  'cash_transactions' AS ledger_source,
  type,
  COALESCE(NULLIF(TRIM(method), ''), '(EMPTY)') AS method,
  COUNT(*)::bigint AS entry_count,
  COALESCE(SUM(amount), 0)::bigint AS total_amount,
  MIN(created_at) AS earliest_at,
  MAX(created_at) AS latest_at
FROM public.cash_transactions
GROUP BY 2, 3
ORDER BY 1, 2, 3;

-- 10C. Net Cash Balance Comparison (cashbook_entries vs cash_transactions)
SELECT
  'cashbook_entries' AS ledger_source,
  COALESCE(SUM(amount) FILTER (WHERE type = 'IN'), 0)::bigint AS total_in,
  COALESCE(SUM(amount) FILTER (WHERE type = 'OUT'), 0)::bigint AS total_out,
  (COALESCE(SUM(amount) FILTER (WHERE type = 'IN'), 0)
   - COALESCE(SUM(amount) FILTER (WHERE type = 'OUT'), 0))::bigint AS net_balance
FROM public.cashbook_entries
UNION ALL
SELECT
  'cash_transactions' AS ledger_source,
  COALESCE(SUM(amount) FILTER (WHERE type = 'IN'), 0)::bigint AS total_in,
  COALESCE(SUM(amount) FILTER (WHERE type = 'OUT'), 0)::bigint AS total_out,
  (COALESCE(SUM(amount) FILTER (WHERE type = 'IN'), 0)
   - COALESCE(SUM(amount) FILTER (WHERE type = 'OUT'), 0))::bigint AS net_balance
FROM public.cash_transactions;

-- 10D. Expenses & Cash Closings Summary
SELECT
  (SELECT COUNT(*)::bigint FROM public.expenses) AS expense_count,
  (SELECT COALESCE(SUM(amount), 0)::bigint FROM public.expenses) AS expense_total,
  (SELECT COUNT(*)::bigint FROM public.cash_closings) AS cash_closing_count,
  (SELECT COUNT(*) FILTER (WHERE difference <> 0)::bigint FROM public.cash_closings) AS cash_closings_with_diff,
  (SELECT COALESCE(SUM(difference), 0)::bigint FROM public.cash_closings) AS cash_closings_total_diff;

ROLLBACK;
