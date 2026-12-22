---
title: AI Context — Module Map — Idola One
document_id: DOC-AI-005
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./system-knowledge.md
  - ../03-requirements/requirements-traceability-matrix.md
---

# Module Map (Code → Route → Test → Change Impact)

| Modul | Source Files (`src/`) | Routes | Unit Tests | Dampak Perubahan (Cek Modul Terkait) |
|---|---|---|---|---|
| **Auth & Access** | `lib/auth.tsx`, `lib/access.ts`, `pages/LoginPage.tsx`, `BusinessSelectorPage.tsx`, `BusinessManagePage.tsx` | `/sign-in`, `/businesses`, `/businesses/manage` | `lib/access.test.ts` | Memengaruhi seluruh 33 route, shell & RBAC API |
| **Orders** | `lib/orders.ts`, `data/store.ts`, `pages/OrdersPage.tsx`, `OrderNewPage.tsx`, `OrderDetailPage.tsx`, `components/KiloEditor.tsx` | `/orders`, `/orders/me`, `/orders/new`, `/orders/:orderId` | `lib/orders.test.ts`, `data/orders-store.test.ts` | Memengaruhi Payments, Cashbook, Points, Payroll Incentives, Receipt, Reports |
| **Payments, Cash & Admin CRUD** | `lib/finance.ts`, `data/admin.ts`, `data/trash.ts`, `pages/CashbookPage.tsx`, `TrashPage.tsx`, `AuditPage.tsx`, `components/PaymentHistory.tsx` | `/cashbook`, `/trash`, `/audit` | `lib/finance.test.ts`, `data/admin.test.ts`, `data/trash.test.ts`, `data/correction.test.ts` | **KRITIS**: wajib lulus 300-step property test keseimbangan kas |
| **Printing & Receipt** | `lib/receipt.ts`, `components/PrintDialog.tsx` (+ `TO-BE` `lib/escpos.ts`) | Modal dari `/orders/*` & `/settings/shop` | `lib/receipt.test.ts` | Memengaruhi format 58/80 mm & Golden Receipt |
| **Customers & Contacts** | `lib/points.ts`, `lib/contact-sync.ts`, `lib/google-contacts.ts`, `pages/CustomersPage.tsx`, `CustomerDetailPage.tsx` | `/customers`, `/customers/:customerId` | `lib/points.test.ts`, `lib/contact-sync.test.ts` | Memengaruhi Orders (dropdown pelanggan) & WA links |
| **Services** | `data/seed-services.ts`, `data/store.ts`, `pages/ServicesPage.tsx` | `/services` | `data/store.test.ts` | Tidak boleh mengubah snapshot harga pesanan lama |
| **Inventory** | `data/store.ts`, `pages/InventoryPage.tsx` | `/inventory` | `data/inventory.test.ts` | Pembelian memengaruhi `expenses` & `cash_transactions` |
| **HR, Shift, Attendance, Requests, Payroll** | `lib/shifts.ts`, `lib/requests.ts`, `lib/payroll.ts`, `data/attendance.ts`, `data/payroll.ts`, `pages/Employees*`, `Shifts*`, `Attendance*`, `Requests*`, `Payroll*` | `/employees`, `/shifts*`, `/attendance*`, `/requests*`, `/payroll` | `lib/shifts.test.ts`, `lib/requests.test.ts`, `lib/payroll.test.ts`, `data/team.test.ts`, `data/requests.test.ts` | Pencairan kasbon/gaji/insentif memengaruhi `expenses` & `cash_transactions` |
| **Projects B2B & POS** | `lib/projects.ts`, `lib/pos.ts`, `data/projects.ts`, `data/pos.ts`, `pages/ProjectsPage.tsx`, `Pos*Page.tsx` | `/projects`, `/pos*` | `lib/projects.test.ts`, `lib/pos.test.ts`, `data/domains.test.ts`, `data/finance-domains.test.ts` | Pembayaran proyek & POS memengaruhi kas (terisolasi `business_id`) |
| **Reports, Backup & Persistence** | `lib/reports.ts`, `lib/dashboard.ts`, `data/backup.ts`, `data/persist.ts`, `pages/Dashboard*`, `ReportsPage.tsx`, `BackupPage.tsx` | `/dashboard`, `/reports*`, `/backup` | `lib/reports.test.ts`, `lib/dashboard.test.ts`, `data/backup.test.ts`, `data/persist.test.ts` | Harus selalu cocok 100% dengan `CashbookPage` |
