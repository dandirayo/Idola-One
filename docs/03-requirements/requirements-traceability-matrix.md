---
title: Requirements Traceability Matrix (RTM) — Idola One
document_id: DOC-REQ-003
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./software-requirements-specification.md
  - ../01-business/business-rules.md
  - ../12-testing/testing-strategy-and-plan.md
---

# Requirements Traceability Matrix (RTM)

Pemetaan keterlacakan satu-ke-satu dari Business Requirements (`BRQ`), Business Rules (`BR`), Functional Requirements (`FR`), Source Code aktual (`b1b6984`), hingga Automated Tests Vitest.

| BRQ / BR | FR ID | Source Code (`Idola-One`) | Legacy Reference (`LaundryApp`) | Automated Test (`Idola-One`) | Status Verifikasi |
|---|---|---|---|---|---|
| `BRQ-03` | `FR-AUTH-02`, `FR-AUTH-03` | `src/lib/access.ts`, `src/lib/auth.tsx` | `profiles`, `business_members`, RLS | `src/lib/access.test.ts` | UI `IMPLEMENTED`; API `PLANNED` |
| `BR-ORD-001`..`006` | `FR-ORD-01`..`04` | `src/lib/orders.ts`, `src/pages/OrderNewPage.tsx`, `OrderDetailPage.tsx`, `KiloEditor.tsx` | `create_laundry_order`, `round_order_total`, `update_order_kilo_services` | `src/lib/orders.test.ts`, `src/data/orders-store.test.ts` | Frontend `IMPLEMENTED`; DB `PLANNED` |
| `BR-PAY-001`, `002` | `FR-PAY-01`, `02` | `src/lib/finance.ts`, `src/data/admin.ts`, `src/components/PaymentHistory.tsx` | `record_order_payment`, `owner_correct_order_payment` | `src/lib/finance.test.ts`, `src/data/correction.test.ts` | Frontend `IMPLEMENTED`; DB `PLANNED` |
| `BR-CSH-001`, `BR-ADM-001` | `FR-CSH-01`, `FR-PAY-02` | `src/data/admin.ts`, `src/data/trash.ts`, `src/pages/CashbookPage.tsx`, `TrashPage.tsx` | `cash_transactions`, `cash_closings`, `audit_logs` | `src/data/admin.test.ts`, `src/data/trash.test.ts` (300-step prop test) | Frontend `IMPLEMENTED`; Tutup kas & DB `PLANNED` |
| `BRQ-02` | `FR-PRT-01` | `src/lib/receipt.ts`, `src/components/PrintDialog.tsx` | `bluetooth_receipt_printer.dart`, `receipt_preview_sheet.dart` | `src/lib/receipt.test.ts` | Text `IMPLEMENTED`; BT ESC/POS `GAP` |
| `BR-CUS-001` | `FR-CUS-01` | `src/lib/contact-sync.ts`, `src/lib/google-contacts.ts`, `src/lib/points.ts` | `customers`, `customer_point_events`, `flutter_contacts` | `src/lib/contact-sync.test.ts`, `src/lib/points.test.ts` | Frontend `IMPLEMENTED`; DB `PLANNED` |
| `BR-HR-001` | `FR-ATT-01` | `src/data/attendance.ts`, `src/lib/shifts.ts`, `src/pages/AttendancePage.tsx` | `attendance_records`, `weekly_shifts`, bucket `attendance-photos` | `src/lib/shifts.test.ts`, `src/data/team.test.ts` | Client `IMPLEMENTED`; `REDESIGN` DB/Storage |
| `BR-INV-001` | `FR-INV-01` | `src/data/store.ts`, `src/pages/InventoryPage.tsx` | `record_inventory_purchase`, `record_inventory_usage` (`FOR UPDATE`) | `src/data/inventory.test.ts` | Client `IMPLEMENTED`; `REDESIGN` DB |
| `BR-PAYR-001` | `FR-HR-01` | `src/lib/payroll.ts`, `src/data/payroll.ts`, `src/lib/requests.ts` | `payroll_payments`, `order_item_incentives`, `employee_requests` | `src/lib/payroll.test.ts`, `src/lib/requests.test.ts`, `src/data/requests.test.ts` | Frontend `IMPLEMENTED`; DB `PLANNED` |
| `BR-PRJ-001` | `FR-PRJ-01` | `src/lib/projects.ts`, `src/data/projects.ts`, `src/pages/ProjectsPage.tsx` | `laundry_projects`, `batches`, `payments` | `src/lib/projects.test.ts`, `src/data/domains.test.ts` | Frontend `IMPLEMENTED`; DB `PLANNED` |
| `BRQ-07` | `FR-POS-01` | `src/lib/pos.ts`, `src/data/pos.ts`, `src/pages/Pos*Page.tsx` | `pos_products`, `pos_sales`, `business_daily_operations` | `src/lib/pos.test.ts`, `src/data/finance-domains.test.ts` | Frontend `IMPLEMENTED`; DB `PLANNED` |
| `BRQ-08` | `FR-RPT-01` | `src/lib/reports.ts`, `src/lib/dashboard.ts`, `src/data/backup.ts`, `src/data/persist.ts` | `admin_dashboard_web`, `pg_dump` | `src/lib/reports.test.ts`, `src/lib/dashboard.test.ts`, `src/data/backup.test.ts`, `src/data/persist.test.ts` | Frontend `IMPLEMENTED`; Server `PLANNED` |
