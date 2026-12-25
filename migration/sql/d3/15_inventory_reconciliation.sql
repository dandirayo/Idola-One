-- =============================================================================
-- Query ID   : D3-Q15
-- Name       : Inventory Master & Stock Movement Reconciliation
-- Purpose    : Count inventory_items (active/inactive, negative stock) by unit,
--              summarize inventory_movements by type, and compare current stock
--              against movement ledger net per item (never summing mixed units).
-- Tables     : public.inventory_items, public.inventory_movements
-- Load Risk  : LOW
-- Safety     : 100% READ-ONLY, ZERO PII
-- =============================================================================

BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '15s';
SET LOCAL lock_timeout = '2s';

-- 15A. Inventory Master Summary Grouped by Compatible Unit
SELECT
  COALESCE(NULLIF(TRIM(unit), ''), '(EMPTY)') AS unit,
  is_active,
  COUNT(*)::bigint AS item_count,
  COUNT(*) FILTER (WHERE stock < 0)::bigint AS negative_stock_items,
  COUNT(*) FILTER (WHERE stock <= min_stock)::bigint AS low_stock_items,
  COALESCE(SUM(stock), 0) AS total_stock_in_unit
FROM public.inventory_items
GROUP BY 1, 2
ORDER BY 1, 2 DESC;

-- 15B. Inventory Movements by Type
SELECT
  type,
  COUNT(*)::bigint AS movement_count,
  MIN(created_at) AS earliest_at,
  MAX(created_at) AS latest_at
FROM public.inventory_movements
GROUP BY type
ORDER BY type;

-- 15C. Per-Item Stock vs Movement Net Check (Grouped by Unit)
WITH mv_net AS (
  SELECT
    item_id,
    COALESCE(SUM(CASE
      WHEN type = 'IN' THEN quantity
      WHEN type = 'OUT' THEN -quantity
      WHEN type = 'ADJUSTMENT' THEN quantity
      ELSE 0
    END), 0) AS ledger_net
  FROM public.inventory_movements
  GROUP BY item_id
)
SELECT
  COALESCE(NULLIF(TRIM(ii.unit), ''), '(EMPTY)') AS unit,
  COUNT(*)::bigint AS total_items,
  COUNT(*) FILTER (WHERE ii.stock = COALESCE(m.ledger_net, 0))::bigint AS matching_ledger_items,
  COUNT(*) FILTER (WHERE ii.stock <> COALESCE(m.ledger_net, 0))::bigint AS diff_from_ledger_items
FROM public.inventory_items ii
LEFT JOIN mv_net m ON m.item_id = ii.id
GROUP BY 1
ORDER BY 1;

ROLLBACK;
