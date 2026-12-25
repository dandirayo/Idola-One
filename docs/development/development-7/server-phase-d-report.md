---
title: Server Phase D — Backup, Data Audit, Migration Rehearsal & Reconciliation (D1–D2 Report)
document_id: DOC-DEV7F-D1D2
version: 1.0.0
status: D1-D2 Completed — Stopped at Approval Gate D1
owner: dandirayo
created_at: 2026-12-24
last_updated: 2026-12-24
last_verified_commit: b47710c
classification: Internal
related_documents:
  - ./README.md
  - ./migration-plan-and-mapping.md
  - ./dry-run-and-reconciliation-report.md
  - ./vps-inspection-report-7d.md
  - ./vps-cutover-and-rollback-runbook.md
  - ../development-2/physical-printer-uat.md
  - ../development-6/uat-checklists-and-signoff.md
  - ../../PROGRESS_TRACKER.md
---

# Server Phase D1–D2 — Final Staging Verification, Source of Truth Mapping & Backup Preparation

**Status Resmi**: **`SERVER PHASE D1–D2 PARTIALLY COMPLETED — PENDING OWNER UAT & DATA SOURCE CONFIRMATION`** *(Berhenti tepat di **APPROVAL GATE D1**. Tidak ada akses ke database production, storage production, authentication user nyata, maupun eksekusi D3–D7.)*

---

## 1. Approval Register — Server Phase D

| Tahap | Scope | Status Aktual | Evidence / Catatan |
|---|---|---|---|
| **D1** | Final Staging & UAT Verification | **APPROVED (DONE — Evidence Verified)** | Commit `b47710c`, Backend API test `4/4 PASS`, UAT & Printer fisik masih pending Owner |
| **D2** | Data Source Mapping & Backup Preparation | **APPROVED (DONE)** | Source of Truth, 35-tabel `LaundryApp` terpetakan, bug `RECONCILE`/`VERIFY` & guard `backup-local.mjs` diperbaiki, synthetic rehearsal `0` selisih |
| **D3** | Production Read-Only Data Audit | **PARTIALLY COMPLETED (PENDING READ-ONLY ACCESS)** | 17 modular SQL audit scripts (`migration/sql/d3/01..17`), static safety & API tests `8/8 PASS`, laporan D3 di `server-phase-d3-audit-report.md`; menunggu akses read-only DB & storage production |
| **D4** | Production Backup Execution | **PENDING** | Menunggu D3 selesai & persetujuan D4 |
| **D5** | Isolated Restore Verification | **PENDING** | Menunggu D4 selesai & persetujuan D5 |
| **D6** | Full Migration Rehearsal | **PENDING** | Menunggu D5 terverifikasi & persetujuan D6 |
| **D7** | Final Reconciliation & Migration Readiness | **PENDING PREREQUISITES** | Hanya setelah D3–D6 terverifikasi |
| **Server Phase E** | Final Production Migration | **NOT AUTHORIZED** | — |
| **Server Phase F** | Production Cutover & Go-Live | **NOT AUTHORIZED** | — |
| **Server Phase G** | Post-Go-Live Monitoring | **NOT AUTHORIZED** | — |
| **Legacy Shutdown** | Penghentian `LaundryApp` / Supabase | **NOT AUTHORIZED** | — |
| **Legacy Data Deletion** | Penghapusan data lama | **NOT AUTHORIZED** | — |

---

## 2. Final Staging Readiness Matrix (D1)

| Komponen | Status Phase C (berdasarkan git log `b47710c`) | Verifikasi D1 | Evidence | Blocker |
|---|---|---|---|---|
| **Frontend** | Di-wire ke API (`src/lib/api.ts`) | **PARTIAL** | `a28edb1`, `ab84677`; `node_modules` tidak terpasang di Termux ARM64 sehingga Vitest/`oxlint`/`tsc` tidak dapat dijalankan ulang di sesi ini | Jalankan CI/build di x86_64 Linux |
| **Backend** | Phase B API (`server/src/app.mjs`) | **PASS (Automated)** | `cd2fdf0`, `b47710c`; `node --test server/test/api.test.mjs` **4/4 PASS** (live HTTP integration) | Uji live PostgreSQL di staging VPS |
| **Database staging** | Compose `postgres:16-alpine` (`infra/docker-compose.selfhosted.yml`) | **PASS (Template)** | Skema `server/sql/001_initial_schema.sql` additive (`CREATE TABLE IF NOT EXISTS`, 8 tabel, data bisnis disimpan sebagai `state_snapshots` JSONB) | Belum ada adapter SQL baris-ke-baris untuk 35 tabel legacy |
| **Authentication** | Session cookie `HttpOnly` + scrypt/hash | **PARTIAL** | Test #2 PASS (401/403/HttpOnly); **catatan keamanan**: `b47710c` mengizinkan password operasional minimal 4 karakter | Verifikasi kebijakan password kuat untuk akun Owner sebelum Go-Live |
| **Private storage** | `server/src/storage.mjs` + `/var/lib/idola-one/storage` | **PASS (Automated)** | Test #4 PASS (magic bytes, size limit, authorized download, cross-business denial) | Uji volume persisten di staging VPS |
| **HTTPS / PWA / Monitoring** | Caddy v2.11.9 di `dandi-vps` | **PENDING INFRASTRUCTURE VERIFICATION** | Laporan 7D (`vps-inspection-report-7d.md`): port 22/80/443 aktif, `ufw`/`fail2ban` aktif | Belum diverifikasi ulang langsung di VPS pada sesi D1 |
| **Owner dashboard, Customer, Transaction, Payment, Financial report, Attendance, Inventory** | Implemented (client + API snapshot) | **PENDING OWNER UAT** | `uat-checklists-and-signoff.md` masih kosong | Owner UAT manual belum ditandatangani |
| **Bluetooth printer & Receipt parity** | ESC/POS Golden Reference | **PENDING HARDWARE VERIFICATION** | `physical-printer-uat.md` semua baris masih `NOT TESTED` | Uji cetak fisik berdampingan dengan `LaundryApp` |
| **Backup & Restore (lokal sintetis)** | `scripts/backup-local.mjs`, `scripts/restore-local.mjs` | **PASS (Synthetic)** | Drill lokal D1–D2: backup 39 ms, restore 17 ms, SHA-256 10/10, selisih `0` | `pg_dump`/`pg_restore` real PostgreSQL & off-site `rclone` belum diuji live |
| **Existing website impact** | Isolasi `idola_one_internal` | **PASS (Design)** | Nama network, volume, dan container unik (`idola-one-*`); 10 container lain berstatus `Exited` per 7D | Tidak ada |

---

## 3. Source of Truth & Migration Scenario (D2)

### Temuan Factual dari Repositori (Read-Only)
- **`LaundryApp` (referensi lama)**: Memiliki **38 migrasi SQL** di `supabase/migrations/` dengan **35 tabel PostgreSQL** (`attendance_records`, `audit_logs`, `cash_closings`, `cash_transactions`, `cashbook_entries`, `customers`, `database_repair_archive`, `employee_requests`, `employees`, `expenses`, `inventory_items`, `inventory_movements`, `notifications`, `order_items`, `orders`, `payments`, `payroll_payments`, `profiles`, `service_categories`, `services`, `shop_settings`, `shops`, `weekly_shifts`, `business_daily_operations`, `business_members`, `businesses`, `customer_point_balances`, `customer_point_events`, `laundry_project_batches`, `laundry_project_payments`, `laundry_projects`, `order_item_incentives`, `pos_products`, `pos_sale_items`, `pos_sales`), **1 bucket privat** (`attendance-photos`), dan **2 Edge Functions** (`create-employee-user`, `join-employee-user`).
- **`Idola-One` (sistem baru)**: **0 referensi Supabase** di `src/`, `server/`, `package.json`, dan `infra/`. Menggunakan PostgreSQL 16 self-hosted (`server/sql/001_initial_schema.sql`) dan Private FS storage.
- **Skenario Migrasi Awal**: **Scenario B / E (Hybrid — `UNVERIFIED` hingga D3)** — *berbeda database*, di mana `LaundryApp` (Supabase) diduga sebagai sumber otoritatif data operasional lama, sementara `Idola-One` belum dikonfirmasi apakah sudah menerima transaksi nyata. Data printer & draft offline juga berpotensi masih tersimpan lokal di perangkat Android toko.

| Data | Sumber Lama (`LaundryApp`) | Sumber Baru (`Idola-One`) | Sumber Otoritatif | Status Verifikasi |
|---|---|---|---|---|
| User / Auth | Supabase Auth + `profiles` | `users` + `sessions` (self-hosted) | `LaundryApp` (mapping via password reset terkendali) | `UNVERIFIED` (butuh D3) |
| Customer / Employee | Supabase `customers`, `employees` | `state_snapshots` JSONB | `LaundryApp` | `UNVERIFIED` (butuh D3) |
| Transaction / Payment / Cash | Supabase `orders`, `order_items`, `payments`, `cashbook_entries`, `cash_transactions`, `cash_closings`, `expenses` | `state_snapshots` JSONB | `LaundryApp` | `UNVERIFIED` (butuh D3) |
| Attendance / Inventory | Supabase `attendance_records`, `inventory_items`, `inventory_movements` | `state_snapshots` JSONB | `LaundryApp` | `UNVERIFIED` (butuh D3) |
| Attachment / Foto Selfie | Supabase Storage bucket `attendance-photos` (privat) | `/var/lib/idola-one/storage` + tabel `attachments` | `LaundryApp` | `UNVERIFIED` (butuh D3) |
| Printer Settings / Offline Draft | Perangkat Android (SharedPrefs / SQLite lokal) | Browser `localStorage` | Perangkat Lokal | `UNVERIFIED` (cek fisik di toko) |

---

## 4. Perbaikan Tooling Aman pada Sesi D2

1. **`migration/lib/engine.mjs`**: Memperbaiki bug di mana mode `RECONCILE` dan `VERIFY` sebelumnya jatuh ke jalur tulis `APPLY_TEST`. Sekarang keduanya berjalan **100% read-only** (`persisted: false`) terhadap `target-state.json` yang sudah ada serta memverifikasi checksum SHA-256 attachment.
2. **`scripts/backup-local.mjs`**: Menambahkan guard blokir `APPLICATION_ENV=production` (exit code `3`), konsisten dengan `restore-local.mjs` dan `migration/lib/engine.mjs`.

---

## 5. Hasil Synthetic Backup, Restore & Migration Rehearsal (Terisolasi di `$TMPDIR`)

- **Dataset sintetis**: `250` order (termasuk `cancelled` dan `DP/piutang`), `50` pelanggan, `5` karyawan, `50` absensi, `100` stock movement, `10` file JPEG sintetis (`snapshot.json` = **`127.553 bytes`**).
- **Backup (`backup-local.mjs`)**: **`status: ok`**, **`39 ms`**, `attachmentCount: 10`, guard `APPLICATION_ENV=production` **`BLOCKED` (exit 3)**.
- **Restore (`restore-local.mjs`)**: **`status: ok`**, **`17 ms`**, `attachmentsVerified: 10/10`, `reconciliationOk: true`.
- **Migration (`migration/cli.mjs`)**:
  - `DRY_RUN`: **`ok: true`**, `14 ms`.
  - Crash simulasi (`--fail-after-batch 2`): berhenti aman di batch ke-2 (`interrupted: true`).
  - Resume dari checkpoint: **`ok: true`**, `inserted: 693`, `skipped: 6`, `70 ms`.
  - Idempotent re-run: **`inserted: 0`**, **`skipped: 699`** (`0` duplikasi).
  - Read-only `RECONCILE`: **`ok: true`**, **`persisted: false`**, **`perOrderMismatches: 0`**.
  - **Rekonsiliasi Finansial (seluruhnya `diff: 0`)**: Total transaksi `Rp9.595.000`, Total pembayaran `Rp8.792.500`, Piutang `Rp802.500`, Kas masuk `Rp8.792.500`, Kas keluar `Rp50.000`, Saldo akhir kas `Rp8.742.500`, Saldo stok `125,5` (`diff: 0`), Storage `10/10 verified`.

---

## 6. Kapasitas Storage & Rencana Backup 3-2-1

Berdasarkan inspeksi read-only VPS (`vps-inspection-report-7d.md`, **36 GB kosong** dari 59 GB total):
- Estimasi kebutuhan awal (DB + backup 14 hari + restore rehearsal + foto selfie retensi 90 hari + safety headroom): **15–20 GB** → **cukup** di `dandi-vps` untuk tahap awal, **namun wajib diukur ulang berdasarkan ukuran nyata saat D3** sebelum menjalankan D4.
- Strategi **3-2-1**:
  1. Salinan utama: PostgreSQL + Private FS di `dandi-vps`.
  2. Salinan lokal terpisah: `/var/backups/idola-one` (izin `0700`, tidak menimpa backup lama).
  3. Salinan off-site terenkripsi: Google Drive via `rclone` (`DEC-008`) — *memerlukan instalasi `rclone` & persetujuan D4*.

---

## 7. Status Tooling D3–D7 & Rencana Eksekusi Live

Seluruh **tooling & paket audit D3–D7 lokal** kini sudah selesai dibangun dan lulus **7/7 automated tests** (`node --test migration/test/d3-d7-readiness.test.mjs server/test/api.test.mjs`), tanpa menyentuh database production nyata:

| Komponen Baru / Diperbarui | Path | Status |
|---|---|---|
| **D3 Read-Only SQL Audit Pack** | `migration/sql/d3_readonly_audit.sql` | **READY** (`BEGIN READ ONLY ... ROLLBACK`, zero PII, cek exact count 13 tabel inti, kualitas data, financial baseline tanpa join fan-out, & `storage.objects`) |
| **SQL-to-Snapshot Adapter (Schema Asli `LaundryApp`)** | `migration/lib/sql-adapter.mjs` | **READY & TESTED** (memetakan `shops`, `employees`, `customers`, `services`, `orders`, `order_items`, `payments`, `cashbook_entries`/`cash_transactions`, `attendance_records`, `inventory_items`, `inventory_movements`, & deteksi mismatch `paid_amount`/`photo_path` tanpa recalculation) |
| **D3–D7 Pipeline Integration Test** | `migration/test/d3-d7-readiness.test.mjs` | **3/3 PASS** (SQL static safety, adapter mismatch warning, full `PLAN→DRY_RUN→APPLY_TEST(crash-resume)→idempotent→RECONCILE→backup→restore`, prod guard) |
| **Backend Phase B HTTP Integration Test** | `server/test/api.test.mjs` | **4/4 PASS** |

### Tahap Live yang Masih Menunggu Akses & Konfirmasi Owner
1. **D3 (Live Read-Only Audit)**: Jalankan `migration/sql/d3_readonly_audit.sql` pada DB sumber (read-only) setelah Owner mengonfirmasi lokasi DB & memberi izin akses.
2. **D4 (Production Backup)**: Snapshot konsisten DB + copy-only storage (`attendance-photos`) + manifest SHA-256 + enkripsi + off-site `rclone` (`DEC-008`).
3. **D5 (Isolated Restore Verification)**: Restore ke environment baru terpisah (non-publik, tanpa WA/email/worker/cetak nyata), selisih finansial **Rp0** per invoice.
4. **D6 (Full Migration Rehearsal)**: Migrasi penuh dari salinan restore D5 menggunakan `sql-adapter.mjs` + `engine.mjs`, idempotency, & uji nota historis.
5. **D7 (Final Reconciliation & Go/No-Go)**: Rekonsiliasi menyeluruh, estimasi downtime aktual, maintenance window, rollback 2-mode, & rekomendasi Server Phase E.
6. **Owner UAT & UAT Fisik Printer Bluetooth**: Tetap wajib diselesaikan langsung oleh Owner pada HP & printer toko sebelum cutover (Server Phase F).
