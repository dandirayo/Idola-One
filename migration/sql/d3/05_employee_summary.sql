-- =============================================================================
-- Query ID   : D3-Q05
-- Name       : Authentication Metadata & Employee Summary
-- Purpose    : Aggregate counts of profiles, roles, active/inactive employees,
--              business_members, weekly_shifts, and employee_requests.
-- Tables     : public.profiles, public.employees, public.business_members,
--              public.weekly_shifts, public.employee_requests, public.payroll_payments
-- Load Risk  : VERY LOW (small HR tables)
-- Safety     : 100% READ-ONLY, ZERO PII (never touches auth.users password hashes,
--              tokens, usernames, names, or phones)
-- =============================================================================

BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '15s';
SET LOCAL lock_timeout = '2s';

-- 5A. Profile & Role Distribution
SELECT
  role,
  is_active,
  COUNT(*)::bigint AS profile_count,
  COUNT(*) FILTER (WHERE employee_id IS NOT NULL)::bigint AS linked_employee_count
FROM public.profiles
GROUP BY role, is_active
ORDER BY role, is_active DESC;

-- 5B. Employee Distribution by Role & Active Flag
SELECT
  role,
  is_active,
  COUNT(*)::bigint AS employee_count,
  MIN(created_at) AS earliest_at,
  MAX(created_at) AS latest_at
FROM public.employees
GROUP BY role, is_active
ORDER BY role, is_active DESC;

-- 5C. Business Memberships, Shifts, Requests & Payroll Counts
SELECT 'business_members_active' AS metric, COUNT(*)::bigint AS total
FROM public.business_members WHERE is_active = true
UNION ALL
SELECT 'business_members_inactive', COUNT(*)::bigint
FROM public.business_members WHERE is_active = false
UNION ALL
SELECT 'weekly_shifts', COUNT(*)::bigint FROM public.weekly_shifts
UNION ALL
SELECT 'employee_requests', COUNT(*)::bigint FROM public.employee_requests
UNION ALL
SELECT 'payroll_payments', COUNT(*)::bigint FROM public.payroll_payments;

ROLLBACK;
