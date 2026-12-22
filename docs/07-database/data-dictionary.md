---
title: Data Dictionary — Idola One
document_id: DOC-DB-003
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./database-overview.md
  - ./entity-relationship-diagram.md
  - ../09-security/data-protection-and-privacy.md
---

# Data Dictionary — Idola One

Kamus data entitas inti berdasarkan model aktual `src/data/store.ts` (`Idola-One` `b1b6984`) dan skema PostgreSQL `LaundryApp` (`75bbb45`). Klasifikasi sensitivitas: `Public`, `Internal`, `PII` (Data Pribadi), `Financial` (Data Keuangan), `Secret` (Kredensial).

| Table | Column | Data Type | Nullable | Default | Key | Description | Sensitivity |
|---|---|---|---|---|---|---|---|
| `users` *(TO-BE)* | `id` | `UUID` | No | `gen_random_uuid()` | PK | ID unik akun login | Internal |
| `users` *(TO-BE)* | `username` | `VARCHAR(64)` | No | — | UNIQUE | Username login | PII |
| `users` *(TO-BE)* | `password_hash` | `TEXT` | No | — | — | Hash `argon2id` (tidak pernah dikirim ke client) | **Secret** |
| `profiles` | `id`, `shop_id`, `role`, `employee_id`, `is_active` | `UUID / TEXT / BOOL` | No | `true` | PK / FK | Peran (`OWNER`/`EMPLOYEE`), isolasi toko & status aktif | Internal |
| `businesses` | `id`, `shop_id`, `name`, `kind`, `active` | `UUID / TEXT / BOOL` | No | `true` | PK / FK | Unit usaha (`laundry` / `beverage`) | Internal |
| `customers` | `id`, `shop_id` | `UUID` | No | — | PK / FK | Identitas pelanggan per toko | Internal |
| `customers` | `name`, `phone`, `address` | `TEXT` | `address`: Yes | `''` | IDX (`phone`) | Nama, nomor WA dinormalkan `62...`, alamat | **PII** |
| `customers` | `active`, `deleted_at` | `BOOL / TIMESTAMPTZ` | `deleted_at`: Yes | `true` / `NULL` | — | Status aktif & soft delete | Internal |
| `services` | `id`, `shop_id`, `category`, `name`, `unit`, `price` | `UUID / TEXT / INT` | `category`: Yes | — | PK / FK | Katalog layanan (`kg`/`pcs`/`pasang`/`set`/`m`/`m²`) & harga Rupiah | Internal |
| `services` | `incentive`, `subcategory`, `size`, `material`, `estimate_hours`, `active` | `BOOL / TEXT / INT` | Yes | `false` / `true` | — | Flag insentif item & rincian operasional (`8785bd5`) | Internal |
| `orders` | `id`, `shop_id`, `order_number`, `customer_id` | `UUID / TEXT` | No | — | PK / UNIQUE / FK | Identitas pesanan & nomor nota unik | Internal |
| `orders` | `customer_name_snapshot`, `customer_phone_snapshot` | `TEXT` | No | — | — | Snapshot identitas pelanggan saat transaksi | **PII** |
| `orders` | `total`, `paid`, `skip_min_kg` | `INT / BOOL` | No | `0 / false` | CHECK (`paid <= total`) | Total final bulat atas Rp1.000 & nominal terbayar | **Financial** |
| `orders` | `status`, `note`, `cashier`, `created_at`, `deleted_at` | `TEXT / TIMESTAMPTZ` | `deleted_at`: Yes | `'received'` | IDX | Status pengerjaan (`received`/`processing`/`ready`/`picked_up`/`cancelled`) | Internal |
| `order_items` | `id`, `order_id`, `service_id`, `service_name_snapshot`, `unit`, `qty`, `unit_price` | `UUID / TEXT / NUMERIC / INT` | No | — | PK / FK | Baris layanan pesanan dengan snapshot harga & nama | **Financial** |
| `order_item_incentives` | `id`, `order_item_id`, `employee_id`, `per_unit`, `status`, `paid_at` | `UUID / INT / TEXT / TIMESTAMPTZ` | `paid_at`: Yes | `'accrued'` | PK / FK | Hak & status pembayaran insentif sepatu/helm/tas | **Financial** |
| `payments` | `id`, `order_id`, `amount`, `method`, `paid_at`, `deleted_at` | `UUID / INT / TEXT / TIMESTAMPTZ` | `deleted_at`: Yes | `now()` | PK / FK | Catatan DP / pelunasan (`cash`/`transfer`/`qris`) | **Financial** |
| `cash_transactions` | `id`, `shop_id`, `direction`, `amount`, `method`, `category`, `description`, `manual`, `reference_type`, `reference_id`, `created_at` | `UUID / TEXT / INT / BOOL / TIMESTAMPTZ` | `reference_*`: Yes | `false` | PK / UQ partial | Buku kas tunggal (`IN`/`OUT`); `Saldo Awal` dikecualikan dari omzet | **Financial** |
| `cash_closings` *(TO-BE)* | `id`, `shop_id`, `closing_date`, `expected_cash`, `actual_cash`, `difference`, `closed_by`, `note` | `UUID / DATE / INT / TEXT` | `note`: Yes | `0` | PK / UQ `(shop_id, closing_date)` | Tutup kas harian & selisih fisik laci | **Financial** |
| `expenses` | `id`, `shop_id`, `description`, `category`, `amount`, `method`, `source_type`, `source_id`, `at` | `UUID / TEXT / INT / TIMESTAMPTZ` | `source_*`: Yes | `now()` | PK / FK | Pengeluaran operasional & otomatis (stok/gaji/insentif/kasbon) | **Financial** |
| `employees` | `id`, `shop_id`, `name`, `phone`, `position`, `weekly_salary`, `active` | `UUID / TEXT / INT / BOOL` | `phone`: Yes | `true` | PK / FK | Data karyawan & gaji pokok mingguan | **PII / Financial** |
| `attendance_records` *(Redesign)* | `id`, `shop_id`, `employee_id`, `work_date`, `check_in_at`, `check_out_at`, `status`, `late_minutes`, `photo_in_path`, `photo_out_path`, `source`, `note` | `UUID / DATE / TIMESTAMPTZ / TEXT / INT` | `check_out_at`, `photo_*`: Yes | `'selfie'` | PK / UQ `(employee_id, work_date)` | 1 record per shift; path file di disk VPS (retensi foto 90 hari) | **PII** |
| `inventory_items` *(Redesign)* | `id`, `shop_id`, `category`, `name`, `base_unit`, `purchase_unit`, `conversion_factor`, `stock`, `min_stock`, `active` | `UUID / TEXT / NUMERIC / BOOL` | `purchase_unit`: Yes | `1 / 0 / true` | PK / FK | Master barang bahan cuci & kemasan | Internal |
| `inventory_movements` *(Redesign)* | `id`, `item_id`, `type`, `qty`, `unit_cost`, `supplier`, `note`, `created_by`, `created_at` | `UUID / TEXT / NUMERIC / INT / TIMESTAMPTZ` | `unit_cost`, `supplier`: Yes | `now()` | PK / FK | Ledger mutasi (`PURCHASE`/`USAGE`/`WASTE`/`OPNAME`/`REVERSAL`) | **Financial** |
| `audit_logs` | `id`, `shop_id`, `at`, `actor`, `entity`, `entity_id`, `ref`, `action`, `before`, `after`, `reason` | `UUID / TIMESTAMPTZ / TEXT` | `reason`: Yes | `now()` | PK / IDX | Jejak perubahan **immutable** (append-only, tidak bisa diubah/dihapus) | Internal / Audit |
| `trash_entries` *(TO-BE)* | `id`, `shop_id`, `entity`, `entity_id`, `label`, `reason`, `snapshot_json`, `deleted_by`, `deleted_at` | `UUID / TEXT / JSONB / TIMESTAMPTZ` | No | `now()` | PK / IDX | Penampungan soft delete untuk fitur Pulihkan di `/trash` | Internal / **PII** |
| `idempotency_keys` *(TO-BE)* | `key`, `shop_id`, `endpoint`, `response_status`, `response_body`, `created_at` | `TEXT / UUID / INT / JSONB / TIMESTAMPTZ` | No | `now()` | PK `(key, shop_id)` | Mencegah pesanan/pembayaran ganda saat jaringan putus (TTL 24 jam) | Internal |
