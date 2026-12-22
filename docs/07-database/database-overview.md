---
title: Database Overview (AS-IS Client Model & TO-BE PostgreSQL) — Idola One
document_id: DOC-DB-001
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./entity-relationship-diagram.md
  - ./data-dictionary.md
  - ./data-integrity-and-migration.md
  - ./backup-and-restore.md
  - ../19-legacy-comparison/database-mapping.md
---

# Database Overview — Idola One

## 1. Status Aktual (`AS-IS` vs `LEGACY` vs `TO-BE`)
- **`AS-IS` (`Idola-One` `b1b6984`)**: Belum menggunakan database server. Seluruh entitas dimodelkan di TypeScript (`src/data/store.ts`) dan disimpan sebagai JSON terversi (`version: 2`) pada `localStorage` browser (`idola-one:data:v1`, `src/data/persist.ts`).
- **`LEGACY` (`LaundryApp` `75bbb45`)**: PostgreSQL pada Supabase dengan **38 file SQL migration**, **35 tabel**, dan **32 fungsi/trigger/RPC PL/pgSQL**. Data produksi per baseline 16 Nov 2026: 1.091 pelanggan, 243 pesanan, 202 pembayaran, 214 transaksi kas, 194 layanan.
- **`TO-BE` (`dandi-vps`)**: **PostgreSQL 16 Self-Hosted** (`shared_postgres` di jaringan internal Docker `mini_vps_net`, tanpa port publik), mempertahankan struktur & integritas tabel inti `LaundryApp` dengan penyempurnaan pada Auth mandiri (`users`), Attendance (1 baris/shift), Inventory Ledger, dan Trash/Soft Delete.

## 2. Pengelompokan Domain Tabel (`TO-BE` PostgreSQL)

| Domain | Tabel Utama | Sumber Skema |
|---|---|---|
| **Tenant, Auth & Usaha** | `shops`, `shop_settings`, `users` *(pengganti `auth.users`)*, `sessions`, `profiles`, `businesses`, `business_members` | Adaptasi `LaundryApp` + Auth mandiri |
| **Pelanggan & Layanan** | `customers`, `customer_point_balances`, `customer_point_events`, `service_categories`, `services` | Langsung dari `LaundryApp` (+ rincian layanan `Idola-One`) |
| **Transaksi Laundry & Kas** | `orders`, `order_items`, `order_item_incentives`, `payments`, `expenses`, `cash_transactions`, `cash_closings` | Langsung dari `LaundryApp` (+ `deleted_at`) |
| **Tim, Shift, Absensi & Gaji** | `employees`, `weekly_shifts`, `attendance_records` *(redesign 1 baris/shift)*, `employee_requests`, `payroll_payments` | Redesign Attendance + baseline `LaundryApp` |
| **Inventory** | `inventory_categories` *(baru)*, `inventory_items`, `inventory_movements` *(redesign 5 tipe mutasi)* | Redesign Inventory + `FOR UPDATE` `LaundryApp` |
| **Proyek B2B & POS** | `laundry_projects`, `laundry_project_batches`, `laundry_project_payments`, `business_daily_operations`, `pos_products`, `pos_sales`, `pos_sale_items` | Langsung dari `LaundryApp` |
| **Kontrol, Audit & Notifikasi** | `audit_logs` *(immutable)*, `trash_entries` *(baru)*, `notifications`, `push_subscriptions` *(baru)*, `idempotency_keys` *(baru)* | Gabungan `LaundryApp` + `Idola-One` |

## 3. Aturan Standar Database (`TO-BE`)
- **Primary Key**: `UUID` (`gen_random_uuid()`), mempertahankan seluruh UUID historis dari migrasi `LaundryApp`.
- **Timestamp & Timezone**: Seluruh kolom waktu bertipe `TIMESTAMPTZ` (disimpan UTC, diformat `Asia/Jakarta` di tampilan & laporan).
- **Nominal Uang**: Seluruh nominal Rupiah bertipe `INTEGER` / `BIGINT` (bilangan bulat, tanpa floating-point `DOUBLE PRECISION`); berat/kuantitas bertipe `NUMERIC(10,2)`.
- **Soft Delete**: Entitas bisnis utama memakai `deleted_at TIMESTAMPTZ NULL`; `audit_logs` bersifat **append-only** (tanpa `UPDATE`/`DELETE`).
