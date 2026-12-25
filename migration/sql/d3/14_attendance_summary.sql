-- =============================================================================
-- Query ID   : D3-Q14
-- Name       : Attendance Data Quality & Historical Summary
-- Purpose    : Inspect attendance_records (2-row CHECK_IN / CHECK_OUT model in
--              LaundryApp), open/unpaired sessions, lateness, missing photo_path,
--              and employee_requests breakdown.
-- Tables     : public.attendance_records, public.employee_requests
-- Load Risk  : LOW
-- Safety     : 100% READ-ONLY, ZERO PII (no employee names, no photo URLs, no GPS)
-- =============================================================================

BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '15s';
SET LOCAL lock_timeout = '2s';

-- 14A. Attendance Records by Type & Status
SELECT
  type,
  status,
  COUNT(*)::bigint AS record_count,
  COUNT(*) FILTER (WHERE late_minutes > 0)::bigint AS late_count,
  COUNT(*) FILTER (WHERE COALESCE(TRIM(photo_path), '') = '')::bigint AS missing_photo_path_count,
  MIN(created_at) AS earliest_at,
  MAX(created_at) AS latest_at
FROM public.attendance_records
GROUP BY type, status
ORDER BY type, status;

-- 14B. Daily Pairing Check (CHECK_IN vs CHECK_OUT per Employee per Jakarta Date)
WITH daily_pairs AS (
  SELECT
    employee_id,
    (created_at AT TIME ZONE 'Asia/Jakarta')::date AS work_date,
    COUNT(*) FILTER (WHERE type = 'CHECK_IN') AS check_in_cnt,
    COUNT(*) FILTER (WHERE type = 'CHECK_OUT') AS check_out_cnt
  FROM public.attendance_records
  GROUP BY employee_id, (created_at AT TIME ZONE 'Asia/Jakarta')::date
)
SELECT
  COUNT(*)::bigint AS total_employee_workdays,
  COUNT(*) FILTER (WHERE check_in_cnt = 1 AND check_out_cnt = 1)::bigint AS complete_pairs,
  COUNT(*) FILTER (WHERE check_in_cnt > 0 AND check_out_cnt = 0)::bigint AS open_without_checkout,
  COUNT(*) FILTER (WHERE check_in_cnt = 0 AND check_out_cnt > 0)::bigint AS checkout_without_checkin,
  COUNT(*) FILTER (WHERE check_in_cnt > 1 OR check_out_cnt > 1)::bigint AS multi_session_days
FROM daily_pairs;

-- 14C. Employee Requests (Izin / Sakit / Cuti / Kasbon / Koreksi) by Type & Status
SELECT
  type,
  status,
  COUNT(*)::bigint AS request_count
FROM public.employee_requests
GROUP BY type, status
ORDER BY type, status;

ROLLBACK;
