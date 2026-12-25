-- =============================================================================
-- Query ID   : D3-Q13
-- Name       : Referential Integrity & Data Completeness Check
-- Purpose    : Check orphan foreign keys and NULL/empty mandatory fields across
--              core operational tables without modifying data.
-- Tables     : public.orders, public.order_items, public.payments,
--              public.customers, public.employees, public.attendance_records,
--              public.inventory_movements, public.inventory_items,
--              public.employee_requests, public.pos_sale_items, public.pos_sales
-- Load Risk  : LOW
-- Safety     : 100% READ-ONLY, ZERO PII
-- =============================================================================

BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '15s';
SET LOCAL lock_timeout = '2s';

-- 13A. Referential Integrity (Orphan Checks)
SELECT 'REF-001' AS check_id, 'orders without valid customer_id (when customer_id IS NOT NULL)' AS description,
       COUNT(*)::bigint AS findings
FROM public.orders o
LEFT JOIN public.customers c ON c.id = o.customer_id
WHERE o.customer_id IS NOT NULL AND c.id IS NULL

UNION ALL
SELECT 'REF-002', 'orders with NULL customer_id',
       COUNT(*)::bigint
FROM public.orders WHERE customer_id IS NULL

UNION ALL
SELECT 'REF-003', 'order_items without parent order',
       COUNT(*)::bigint
FROM public.order_items oi
LEFT JOIN public.orders o ON o.id = oi.order_id
WHERE o.id IS NULL

UNION ALL
SELECT 'REF-004', 'orders without any order_items',
       COUNT(*)::bigint
FROM public.orders o
LEFT JOIN public.order_items oi ON oi.order_id = o.id
WHERE oi.id IS NULL

UNION ALL
SELECT 'REF-005', 'payments without parent order',
       COUNT(*)::bigint
FROM public.payments p
LEFT JOIN public.orders o ON o.id = p.order_id
WHERE o.id IS NULL

UNION ALL
SELECT 'REF-006', 'attendance_records without valid employee',
       COUNT(*)::bigint
FROM public.attendance_records a
LEFT JOIN public.employees e ON e.id = a.employee_id
WHERE e.id IS NULL

UNION ALL
SELECT 'REF-007', 'inventory_movements without valid inventory_item',
       COUNT(*)::bigint
FROM public.inventory_movements im
LEFT JOIN public.inventory_items ii ON ii.id = im.item_id
WHERE ii.id IS NULL

UNION ALL
SELECT 'REF-008', 'pos_sale_items without parent pos_sale',
       COUNT(*)::bigint
FROM public.pos_sale_items psi
LEFT JOIN public.pos_sales ps ON ps.id = psi.sale_id
WHERE ps.id IS NULL

UNION ALL
SELECT 'REF-009', 'employee_requests without valid employee',
       COUNT(*)::bigint
FROM public.employee_requests er
LEFT JOIN public.employees e ON e.id = er.employee_id
WHERE e.id IS NULL

UNION ALL
-- 13B. Data Completeness (Invalid / Missing Critical Values)
SELECT 'CMP-001', 'orders with NULL/empty order_number or negative total_price',
       COUNT(*)::bigint
FROM public.orders
WHERE COALESCE(TRIM(order_number), '') = '' OR total_price < 0 OR paid_amount < 0

UNION ALL
SELECT 'CMP-002', 'payments with amount <= 0 or empty method',
       COUNT(*)::bigint
FROM public.payments
WHERE amount <= 0 OR COALESCE(TRIM(method), '') = ''

UNION ALL
SELECT 'CMP-003', 'order_items with quantity <= 0 or subtotal < 0',
       COUNT(*)::bigint
FROM public.order_items
WHERE quantity <= 0 OR subtotal < 0;

ROLLBACK;
