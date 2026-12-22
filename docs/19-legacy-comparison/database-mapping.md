---
title: Database Mapping (LaundryApp Supabase to Idola One PostgreSQL)
document_id: DOC-LEG-002
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ../07-database/database-overview.md
  - ../07-database/data-integrity-and-migration.md
  - ./repository-comparison.md
---

# Database Mapping (`LaundryApp` 35 Tabel → `Idola-One` PostgreSQL 16)

Pemetaan 100% seluruh 35 tabel yang ditemukan di `LaundryApp/supabase/migrations/` (commit `75bbb45`) terhadap target skema `Idola-One` di `dandi-vps`.

| Kelompok | Tabel di `LaundryApp` (35 Tabel) | Target di `Idola-One` (PostgreSQL 16) | Transformasi Diperlukan | Risiko Data |
|---|---|---|---|---|
| **Auth & Tenant** | `shops`, `shop_settings`, `profiles`, `businesses`, `business_members` | Sama + tambah `users` & `sessions` (ganti `auth.users` Supabase) | Buat baris `users` (`argon2id`) tertaut ke `profiles.id` tanpa mengubah UUID | **Tinggi** (kredensial login) |
| **Pelanggan** | `customers`, `customer_point_balances`, `customer_point_events` | Sama persis | Pertahankan UUID & nomor HP | **Tinggi** (1.091 pelanggan) |
| **Layanan** | `service_categories`, `services` | Sama + kolom opsional `subcategory`, `size`, `material`, `estimate_hours` | Additive `ALTER TABLE` | Rendah |
| **Pesanan & Insentif** | `orders`, `order_items`, `order_item_incentives` | Sama persis (+ pastikan `deleted_at`) | Pertahankan seluruh snapshot harga & nomor nota | **Kritis** (243+ pesanan) |
| **Pembayaran & Kas** | `payments`, `expenses`, `cash_transactions`, `cashbook_entries`, `cash_closings` | Konsolidasi `cash_transactions` sebagai single ledger + pertahankan `cash_closings` | Rekonsiliasi `cashbook_entries` vs `cash_transactions` saat dry run | **Kritis** (202 bayar, 214 kas) |
| **HR & Payroll** | `employees`, `weekly_shifts`, `employee_requests`, `payroll_payments` | Sama (+ kolom JSON `payload` pada `employee_requests` untuk Lupa Absen) | Additive `ALTER TABLE` | Sedang |
| **Absensi (Redesign)** | `attendance_records` (2 baris/hari: `CHECK_IN`, `CHECK_OUT`) | `attendance_records` (1 baris/shift: `work_date`, `check_in_at`, `check_out_at`, `status`) | Script migrasi pasangkan baris lama + unduh file dari bucket `attendance-photos` ke `/srv/storage/idola-one/attendance/` | **Sedang** |
| **Inventory (Redesign)** | `inventory_items`, `inventory_movements` | Sama + `inventory_categories`, kolom `purchase_unit`/`conversion_factor`, tipe `WASTE`/`OPNAME`/`REVERSAL` | Additive `ALTER TABLE` (pertahankan seluruh mutasi lama) | Sedang |
| **Proyek B2B** | `laundry_projects`, `laundry_project_batches`, `laundry_project_payments` | Sama persis | Tanpa perubahan struktural | Sedang |
| **POS Minuman** | `business_daily_operations`, `pos_products`, `pos_sales`, `pos_sale_items` | Sama persis | Tanpa perubahan struktural | Sedang |
| **Audit, Notif & Arsip** | `audit_logs`, `notifications`, `database_repair_archive` | Sama + tabel baru `trash_entries`, `push_subscriptions`, `idempotency_keys` | Additive (pertahankan `audit_logs` & `database_repair_archive` utuh) | Sedang |
