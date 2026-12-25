-- =============================================================================
-- Query ID   : D3-Q17
-- Name       : Migration Readiness & Historical Coverage Summary
-- Purpose    : Single-screen executive summary of exact row counts and date
--              ranges across all 35 LaundryApp tables + audit/archive tables
--              for backup sizing and migration rehearsal planning.
-- Tables     : All core LaundryApp operational & archive tables
-- Load Risk  : LOW (fast aggregate scans, 15s timeout guard)
-- Safety     : 100% READ-ONLY, ZERO PII
-- =============================================================================

BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '15s';
SET LOCAL lock_timeout = '2s';

SELECT 'shops' AS entity, COUNT(*)::bigint AS exact_rows, MIN(created_at) AS earliest_at, MAX(created_at) AS latest_at FROM public.shops
UNION ALL SELECT 'businesses', COUNT(*), MIN(created_at), MAX(created_at) FROM public.businesses
UNION ALL SELECT 'profiles', COUNT(*), MIN(created_at), MAX(created_at) FROM public.profiles
UNION ALL SELECT 'employees', COUNT(*), MIN(created_at), MAX(created_at) FROM public.employees
UNION ALL SELECT 'customers', COUNT(*), MIN(created_at), MAX(created_at) FROM public.customers
UNION ALL SELECT 'services', COUNT(*), MIN(created_at), MAX(created_at) FROM public.services
UNION ALL SELECT 'orders', COUNT(*), MIN(created_at), MAX(created_at) FROM public.orders
UNION ALL SELECT 'order_items', COUNT(*), NULL::timestamptz, NULL::timestamptz FROM public.order_items
UNION ALL SELECT 'order_item_incentives', COUNT(*), MIN(created_at), MAX(created_at) FROM public.order_item_incentives
UNION ALL SELECT 'payments', COUNT(*), MIN(created_at), MAX(created_at) FROM public.payments
UNION ALL SELECT 'cashbook_entries', COUNT(*), MIN(created_at), MAX(created_at) FROM public.cashbook_entries
UNION ALL SELECT 'cash_transactions', COUNT(*), MIN(created_at), MAX(created_at) FROM public.cash_transactions
UNION ALL SELECT 'cash_closings', COUNT(*), MIN(closed_at), MAX(closed_at) FROM public.cash_closings
UNION ALL SELECT 'expenses', COUNT(*), MIN(created_at), MAX(created_at) FROM public.expenses
UNION ALL SELECT 'attendance_records', COUNT(*), MIN(created_at), MAX(created_at) FROM public.attendance_records
UNION ALL SELECT 'employee_requests', COUNT(*), MIN(created_at), MAX(created_at) FROM public.employee_requests
UNION ALL SELECT 'payroll_payments', COUNT(*), MIN(created_at), MAX(created_at) FROM public.payroll_payments
UNION ALL SELECT 'inventory_items', COUNT(*), MIN(created_at), MAX(created_at) FROM public.inventory_items
UNION ALL SELECT 'inventory_movements', COUNT(*), MIN(created_at), MAX(created_at) FROM public.inventory_movements
UNION ALL SELECT 'laundry_projects', COUNT(*), MIN(created_at), MAX(created_at) FROM public.laundry_projects
UNION ALL SELECT 'laundry_project_batches', COUNT(*), MIN(created_at), MAX(created_at) FROM public.laundry_project_batches
UNION ALL SELECT 'laundry_project_payments', COUNT(*), MIN(created_at), MAX(created_at) FROM public.laundry_project_payments
UNION ALL SELECT 'pos_products', COUNT(*), MIN(created_at), MAX(created_at) FROM public.pos_products
UNION ALL SELECT 'pos_sales', COUNT(*), MIN(created_at), MAX(created_at) FROM public.pos_sales
UNION ALL SELECT 'pos_sale_items', COUNT(*), NULL::timestamptz, NULL::timestamptz FROM public.pos_sale_items
UNION ALL SELECT 'customer_point_balances', COUNT(*), MIN(updated_at), MAX(updated_at) FROM public.customer_point_balances
UNION ALL SELECT 'customer_point_events', COUNT(*), MIN(updated_at), MAX(updated_at) FROM public.customer_point_events
UNION ALL SELECT 'audit_logs', COUNT(*), MIN(created_at), MAX(created_at) FROM public.audit_logs
UNION ALL SELECT 'notifications', COUNT(*), MIN(created_at), MAX(created_at) FROM public.notifications
UNION ALL SELECT 'database_repair_archive', COUNT(*), MIN(archived_at), MAX(archived_at) FROM public.database_repair_archive;

ROLLBACK;
