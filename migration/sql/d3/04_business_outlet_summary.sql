-- =============================================================================
-- Query ID   : D3-Q04
-- Name       : Business, Outlet & Configuration Summary
-- Purpose    : Count shops (outlets), multi-business records, active/inactive
--              status, and shop_settings configuration keys.
-- Tables     : public.shops, public.businesses, public.shop_settings,
--              public.business_daily_operations
-- Load Risk  : VERY LOW (tiny lookup tables)
-- Safety     : 100% READ-ONLY, ZERO PII (no shop phones/addresses/settings values)
-- =============================================================================

BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '15s';
SET LOCAL lock_timeout = '2s';

-- 4A. Shops & Settings Count
SELECT
  (SELECT COUNT(*)::bigint FROM public.shops) AS total_shops,
  (SELECT COUNT(*)::bigint FROM public.shop_settings) AS total_shop_settings,
  (SELECT COUNT(DISTINCT shop_id)::bigint FROM public.shop_settings) AS shops_with_settings;

-- 4B. Multi-Business Breakdown by Kind & Status
SELECT
  kind,
  status,
  COUNT(*)::bigint AS business_count,
  MIN(created_at) AS earliest_at,
  MAX(created_at) AS latest_at
FROM public.businesses
GROUP BY kind, status
ORDER BY kind, status;

-- 4C. Daily Operations Records Count
SELECT
  COUNT(*)::bigint AS total_daily_ops,
  COUNT(*) FILTER (WHERE is_open = true)::bigint AS open_days,
  COUNT(*) FILTER (WHERE is_open = false)::bigint AS closed_days,
  MIN(operation_date) AS earliest_date,
  MAX(operation_date) AS latest_date
FROM public.business_daily_operations;

ROLLBACK;
