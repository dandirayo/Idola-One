---
title: Server Phase D3 — Production Read-Only Data Audit Report
document_id: DOC-DEV7F-D3
version: 1.0.0
status: PARTIALLY COMPLETED — PENDING READ-ONLY ACCESS
owner: dandirayo
created_at: 2026-12-25
last_updated: 2026-12-25
last_verified_commit: 599ead2
classification: Internal (Zero PII / Zero Credentials)
related_documents:
  - ./README.md
  - ./server-phase-d-report.md
  - ./migration-plan-and-mapping.md
  - ./vps-inspection-report-7d.md
  - ../../../migration/sql/d3/README.md
  - ../../PROGRESS_TRACKER.md
  - ../../PRODUCTION_READINESS.md
---

# Server Phase D3 — Production Read-Only Data Audit Report

**Status Resmi**: **`STATUS C — SERVER PHASE D3 PARTIALLY COMPLETED — PENDING READ-ONLY ACCESS`**

**Timestamp Audit**:
- **Audit Start (UTC)**: `2026-12-25T08:37:45Z` (`2026-12-25 15:37:45 WIB`)
- **Reporting Timezone**: `Asia/Jakarta` (`WIB`, UTC+7)
- **Live DB Connection Opened**: **TIDAK ADA (0 koneksi dibuka)** — akses read-only database & storage production belum terkonfigurasi di environment lokal (`psql`, `supabase` CLI, `.env`, `READONLY_DATABASE_URL`, dan `~/.ssh/config` belum tersedia).
- **Mutasi Data Production**: **0 (NIHIL)**.

---

## 1. Mandatory Pre-Audit Verification (Section 4)

| Prasyarat | Status Aktual | Bukti / Referensi | Catatan |
|---|---|---|---|
| **Server Phase D1–D2** | **PARTIALLY COMPLETED** | `server-phase-d-report.md` | Tooling & synthetic drill PASS (`8/8` automated test); UAT manual & printer fisik masih pending |
| **Owner UAT** | **PENDING OWNER UAT** | `development-6/uat-checklists-and-signoff.md` | Seluruh kolom sign-off Owner masih kosong |
| **Physical Printer UAT** | **PENDING HARDWARE VERIFICATION** | `development-2/physical-printer-uat.md` | Semua item perbandingan cetak fisik masih `NOT TESTED` |
| **Identitas Sumber Database** | **TERIDENTIFIKASI SECARA STATIS (BELUM DIVERIFIKASI LIVE)** | `LaundryApp/supabase/.temp/*`, `supabase/migrations/` (38 file) & `Idola-One/server/sql/001_initial_schema.sql` | `LaundryApp` memakai Supabase Cloud (PG `17.6.1.155`); `Idola-One` memakai PostgreSQL 16 self-hosted (`0` referensi Supabase) |
| **Akses Read-Only Production** | **BELUM TERSEDIA / BLOCKED** | Cek environment lokal: tidak ada `psql`, `supabase`, `.env`, `DATABASE_URL`, atau SSH config | Berhenti sebelum membuka koneksi sesuai aturan Section 4, 5, dan 31 |
| **Risiko Gangguan Operasional** | **NIHIL (0)** | Tidak ada query live yang dijalankan | Hanya pemeriksaan repositori lokal & verifikasi statis 17 script SQL |

---

## 2. Production Source Inventory (D3.1)

Seluruh hostname, project ref, dan informasi koneksi sensitif **disamarkan** sesuai Section 6 & 26.

| Komponen | `LaundryApp` (Lama) | `Idola One` (Baru) | Status |
|---|---|---|---|
| **Database provider** | Supabase Cloud (Managed PostgreSQL, ref `[REDACTED]`) | Self-hosted Docker `postgres:16-alpine` di `dandi-vps` | `STATICALLY VERIFIED / LIVE UNVERIFIED` |
| **Database engine** | PostgreSQL (`17.6.1.155` per `supabase/.temp/postgres-version`) | PostgreSQL 16 (`postgres:16-alpine`) | `STATICALLY VERIFIED` |
| **Database version** | `17.6.1.155` (tercatat di `.temp`, butuh konfirmasi live `D3-Q01`) | `16.x` (image lokal tersedia di `dandi-vps` per laporan 7D) | `PENDING LIVE CHECK` |
| **Schema** | `public` (**35 tabel**, 38 migrasi SQL) + `auth` + `storage` | `public` (**8 tabel** additive: `businesses`, `users`, `user_business_memberships`, `sessions`, `state_snapshots`, `idempotency_keys`, `attachments`, `audit_logs`) | `STATICALLY VERIFIED` |
| **Authentication** | Supabase Auth (`GoTrue v2.195.0`) + `public.profiles` | Self-hosted `users` + `sessions` (`HttpOnly` cookie, scrypt/hash) | `STATICALLY VERIFIED` |
| **Storage** | Supabase Storage (`v1.71.0`), 1 bucket privat (`attendance-photos`) | Private FS `/var/lib/idola-one/storage` + tabel `attachments` | `STATICALLY VERIFIED` |
| **Realtime** | Supabase Realtime (`20260906013324_complete_realtime_publication.sql`) | Tidak bergantung Supabase Realtime | `STATICALLY VERIFIED` |
| **Background job** | 2 Supabase Edge Functions (`create-employee-user`, `join-employee-user`) | Tidak menggunakan Edge Functions Supabase | `STATICALLY VERIFIED` |
| **Local device data** | Android APK (`SharedPreferences` / konfigurasi printer Bluetooth & draft offline) | Browser `localStorage` (mode pratinjau / preferensi printer) | `PENDING DEVICE CHECK` |
| **Production usage** | Diduga aktif operasional toko (`UNVERIFIED LIVE`) | Pratinjau web di `idola-one.my.id` (`UNVERIFIED LIVE` apakah sudah ada transaksi nyata di DB VPS) | `PENDING LIVE CHECK` |

---

## 3. Source of Truth Matrix (Section 7)

**Skenario Aktual Sementara**: **Scenario B / E (Legacy Supabase + Local Device Hybrid — `UNVERIFIED LIVE`)**. `LaundryApp` dan `Idola One` **tidak menggunakan database yang sama** (`Idola-One` memiliki 0 dependensi Supabase). Konfirmasi final apakah `Idola-One` di VPS sudah memiliki transaksi operasional nyata menunggu eksekusi live `D3-Q01` & `D3-Q17`.

| Entity | Source Aktual | Target (`dandi-vps`) | Sumber Otoritatif | Potensi Konflik | Strategi |
|---|---|---|---|---|---|
| **User** | Supabase Auth + `profiles` | `users` + `sessions` | `LaundryApp` | Hash password Supabase tidak dipindahkan langsung | Pertahankan UUID; gunakan **Controlled Password Reset** |
| **Customer** | `LaundryApp` `public.customers` (+ poin) | `Idola-One` PG 16 | `LaundryApp` | Potensi duplikat `normalized_phone` | Cek via `D3-Q12` (`DUP-001`), laporkan `MANUAL_REVIEW` tanpa auto-merge |
| **Employee** | `LaundryApp` `public.employees` + `weekly_shifts` | `Idola-One` PG 16 | `LaundryApp` | Mapping `employee_id` ↔ `profile_id` | Pertahankan UUID asli |
| **Transaction** | `LaundryApp` `orders`, `order_items`, `pos_sales`, `laundry_projects` | `Idola-One` PG 16 | `LaundryApp` | Jangan hitung ulang `total_price` | Copy snapshot nominal & timestamp WIB secara eksak |
| **Payment** | `LaundryApp` `payments`, `laundry_project_payments` | `Idola-One` PG 16 | `LaundryApp` | Potensi selisih `orders.paid_amount` vs `SUM(payments.amount)` | Audit via `D3-Q11` (`FIN-002`); jangan ubah data asal |
| **Cash** | `LaundryApp` `cashbook_entries` **DAN** `cash_transactions` + `expenses` + `cash_closings` | Single ledger `Idola-One` | `LaundryApp` *(perlu keputusan jika 2 tabel berselisih)* | **2 tabel kas paralel** di skema lama | Bandingkan via `D3-Q10` & `D3-Q11` (`FIN-005`) sebelum migrasi |
| **Attendance** | `LaundryApp` `attendance_records` (2 baris/hari: `CHECK_IN`, `CHECK_OUT`) | 1 baris/shift (Redesign) | `LaundryApp` | Sesi terbuka tanpa `CHECK_OUT` / foto lama kosong | Audit via `D3-Q14`; pertahankan histori tanpa hitung ulang payroll |
| **Inventory** | `LaundryApp` `inventory_items` + `inventory_movements` | `Idola-One` Inventory | `LaundryApp` | Potensi stok negatif / selisih saldo vs ledger | Audit per satuan kompatibel via `D3-Q15` |
| **Attachment** | Supabase Storage bucket `attendance-photos` | `/var/lib/idola-one/storage` | `LaundryApp` | File hilang / metadata orphan | Audit metadata via `D3-Q16`; copy-only + SHA-256 saat D4 |
| **Printer configuration** | Perangkat Android toko (Bluetooth Classic) | PWA RawBT / Wrapper (`DEC-002`) | Perangkat Lokal | Tidak dapat dibaca otomatis oleh browser | Pengaturan ulang 1× saat UAT fisik (`physical-printer-uat.md`) |

---

## 4. Database Schema Inventory (D3.2 — Verified From 38 SQL Migrations)

Seluruh **35 tabel** `LaundryApp` di schema `public` telah diverifikasi langsung dari `LaundryApp/supabase/migrations/`:

| Kelompok Domain | Daftar Tabel Aktual (`public.*`) | Jumlah Tabel | Estimated Rows / Size |
|---|---|---|---|
| **Business & Config** | `shops`, `shop_settings`, `businesses`, `business_daily_operations` | 4 | `UNVERIFIED` (`D3-Q02`, `D3-Q03`, `D3-Q04`) |
| **Auth, HR & Payroll** | `profiles`, `business_members`, `employees`, `weekly_shifts`, `employee_requests`, `payroll_payments` | 6 | `UNVERIFIED` (`D3-Q05`) |
| **Customer & Loyalty** | `customers`, `customer_point_balances`, `customer_point_events` | 3 | `UNVERIFIED` (`D3-Q06`) |
| **Laundry Services & Orders** | `service_categories`, `services`, `orders`, `order_items`, `order_item_incentives` | 5 | `UNVERIFIED` (`D3-Q07`) |
| **Payments & Cash Ledger** | `payments`, `cashbook_entries`, `cash_transactions`, `cash_closings`, `expenses` | 5 | `UNVERIFIED` (`D3-Q08`, `D3-Q09`, `D3-Q10`) |
| **Attendance** | `attendance_records` | 1 | `UNVERIFIED` (`D3-Q14`) |
| **Inventory** | `inventory_items`, `inventory_movements` | 2 | `UNVERIFIED` (`D3-Q15`) |
| **B2B Projects** | `laundry_projects`, `laundry_project_batches`, `laundry_project_payments` | 3 | `UNVERIFIED` (`D3-Q06`, `D3-Q07`, `D3-Q08`) |
| **POS Minuman** | `pos_products`, `pos_sales`, `pos_sale_items` | 3 | `UNVERIFIED` (`D3-Q07`, `D3-Q08`) |
| **Audit, Notif & Archive** | `audit_logs`, `notifications`, `database_repair_archive` | 3 | `UNVERIFIED` (`D3-Q17`) |
| **TOTAL** | **35 tabel** | **35** | **Menunggu eksekusi read-only live** |

---

## 5. Financial Baseline Specification & Anti-Double-Counting Rules (D3.5)

- **Status Data Aktual**: **`UNVERIFIED — PENDING READ-ONLY ACCESS`** (belum ada angka produksi nyata yang ditarik).
- **Aturan Anti-Double-Counting (`D3-Q09`, `D3-Q11`)**:
  1. Agregasi `order_items` (`SUM(subtotal)`) wajib dilakukan di CTE `item_totals` pada level `order_id` terlebih dahulu.
  2. Agregasi `payments` (`SUM(amount)`) wajib dilakukan di CTE `payment_totals` pada level `order_id` terlebih dahulu.
  3. Kategori metode pembayaran (`Tunai`, `Transfer`, `QRIS`) tidak pernah dijumlahkan ulang dengan kategori status (`DP`, `Pelunasan`).
  4. Periode transaksi (`orders.created_at AT TIME ZONE 'Asia/Jakarta'`) dipisahkan tegas dari periode penerimaan pembayaran (`payments.created_at AT TIME ZONE 'Asia/Jakarta'`).
  5. Kedua tabel kas lama (`cashbook_entries` dan `cash_transactions`) diperiksa terpisah dan dibandingkan net balance-nya (`FIN-005`).

---

## 6. Storage Metadata & Backup Capacity Planning (D3.7–D3.8)

- **Status Storage Audit**: **`PENDING STORAGE AUDIT APPROVAL & READ-ONLY ACCESS`** (`D3-Q16` siap dijalankan tanpa mengunduh file).
- **Kapasitas VPS Terverifikasi (`vps-inspection-report-7d.md`, 2026-12-22)**:
  - Disk `dandi-vps`: **59 GB total**, **21 GB terpakai (37%)**, **36 GB kosong**.
  - RAM `dandi-vps`: **3,6 GiB total**, **2,8 GiB tersedia**.
- **Estimasi Kebutuhan Storage (Sementara — Asumsi Konservatif Sebelum Pengukuran Live)**:
  - Database sumber + backup 14 hari + recovery DB + migration rehearsal DB + storage foto selfie (retensi 90 hari `DEC-005`) + temporary files + WAL/log overhead + safety headroom: **estimasi awal 15–20 GB** *(asumsi: belum termasuk potensi pertumbuhan foto/DB historis yang belum terukur; wajib dihitung ulang setelah `D3-Q01`, `D3-Q03`, dan `D3-Q16` dijalankan)*.
  - Off-site backup: Google Drive terenkripsi via `rclone` (`DEC-008`, `rclone` belum terpasang di VPS).

---

## 7. Legacy Data & Infrastructure Issue Register (Section 28)

| Issue ID | Modul | Temuan | Severity | Dampak | Rekomendasi | Status |
|---|---|---|---|---|---|---|
| `D3-ISS-001` | Access / Audit | Akses read-only database & storage production belum terkonfigurasi di environment audit (`psql`/`supabase`/`.env` tidak tersedia) | **P0** | Audit live D3 & pengukuran kapasitas D4 belum dapat diselesaikan | Sediakan koneksi read-only (role non-superuser) atau jalankan `migration/sql/d3/*.sql` pada Supabase SQL Editor / environment berotorisasi | **OPEN (BLOCKER)** |
| `D3-ISS-002` | Cash Ledger | Skema `LaundryApp` memiliki **dua tabel kas paralel** (`cashbook_entries` dan `cash_transactions`) | **P0** | Risiko double-counting atau kehilangan histori kas saat konsolidasi | Jalankan `D3-Q10` & `D3-Q11` (`FIN-005`) untuk menentukan ledger otoritatif | **OPEN (NEEDS D3 LIVE)** |
| `D3-ISS-003` | Schema / Adapter | Skema `Idola-One` saat ini (`server/sql/001_initial_schema.sql`) menyimpan data bisnis pada `state_snapshots` JSONB (8 tabel), belum relasional 35 tabel | **P1** | Data B2B (`laundry_projects*`), POS (`pos_*`), loyalty points, `cash_closings`, & `database_repair_archive` berpotensi tidak ikut termigrasi bila hanya memakai `sql-adapter.mjs` saat ini | Verifikasi volume tabel-tabel tersebut di D3 live (`D3-Q17`), lalu lengkapi mapping/adapter sebelum D6 | **OPEN** |
| `D3-ISS-004` | UAT / Printing | Owner UAT (`uat-checklists-and-signoff.md`) & Physical Printer UAT (`physical-printer-uat.md`) masih belum diisi/diuji | **P1** | Tidak memenuhi kriteria Go-Live & paritas nota fisik | Selesaikan UAT Owner & cetak berdampingan di printer toko sebelum cutover | **OPEN** |
| `D3-ISS-005` | Attendance | Model absensi lama menggunakan 2 baris/hari (`CHECK_IN`, `CHECK_OUT`) dengan `photo_path` ke bucket privat `attendance-photos` | **P2** | Membutuhkan transformasi berpasangan + handling sesi terbuka & foto lama kosong | Audit lewat `D3-Q14` & `D3-Q16` sebelum D6 | **OPEN** |

---

## 8. Read-Only Audit Query Register (D3.9)

Seluruh **17 script SQL modular** (`D3-Q01` s.d. `D3-Q17`) tersimpan di [`migration/sql/d3/`](../../../migration/sql/d3/README.md) dan telah lulus uji statis otomatis (`node --test migration/test/d3-d7-readiness.test.mjs` — **8/8 PASS**):
- **0 query live dieksekusi** (semua `NOT EXECUTED — PENDING READ-ONLY ACCESS`).
- **100% terverifikasi**: `REPEATABLE READ READ ONLY`, `statement_timeout = '15s'`, `lock_timeout = '2s'`, `ROLLBACK`, zero DML/DDL, zero `SELECT *`, zero `auth.users` / `password_hash` / PII.

---

## 9. Server Phase D4 Prerequisites (Belum Boleh Dimulai)

Sebelum persetujuan **Server Phase D4 (Production Backup Execution)**:
1. Selesaikan eksekusi live `migration/sql/d3/01_*.sql` s.d. `17_*.sql` menggunakan akun read-only.
2. Konfirmasi ukuran aktual database (`D3-Q01`, `D3-Q03`) dan storage (`D3-Q16`) terhadap 36 GB disk kosong di `dandi-vps`.
3. Tentukan keputusan Owner atas temuan anomali data (jika ada `P0`/`P1`, termasuk konsolidasi `cashbook_entries` vs `cash_transactions`).
4. Konfirmasi target & jadwal maintenance window untuk backup konsisten serta lokasi backup kedua (`rclone` Google Drive sesuai `DEC-008`).
