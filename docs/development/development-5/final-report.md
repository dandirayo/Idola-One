# Development 5 — Final Report (Bagian A – O & Checklist DoD)

**Repository**: `dandirayo/Idola-One` (branch lokal `development/05-security-reliability-infrastructure`, baseline `a73a84e`, uncommitted)
**Referensi Lama (READ-ONLY)**: `dandirayo/LaundryApp` (`75bbb45`, 0 perubahan)
**Tanggal**: 2026-12-22
**Status Resmi**: **DEVELOPMENT 5 IMPLEMENTED — PENDING INFRASTRUCTURE VERIFICATION** *(tidak ada akses/perubahan VPS produksi, database nyata, atau `LaundryApp`)*

---

## A. Executive Summary

- **Status Development 5**: Implementasi keamanan aplikasi, logging terstruktur dengan redaksi rahasia, validasi environment fail-closed, isolasi multi-bisnis/multi-outlet, validasi upload storage, idempotency guard, template infrastruktur self-hosted VPS (Docker/Caddy/PostgreSQL roles), otomasi backup/restore lokal terverifikasi SHA-256 + drill rekonsiliasi 0 selisih, CI quality checks, dan panduan operasional VPS ramah pemula telah selesai dan terverifikasi secara otomatis (**35/35 test files, 345/345 tests PASS**, `oxlint` 0 error/0 warning, `vite build` 0 warning).
- **Pemisahan Status Kesiapan**:
  - **Kesiapan Source Code (Security, Reliability, Local Backup/Restore, Templates)**: **PASS (Local Verified)**
  - **Kesiapan Infrastruktur VPS & Backend PostgreSQL**: **PENDING INFRASTRUCTURE VERIFICATION** (template siap; backend server & DB PostgreSQL belum dideploy ke `dandi-vps`)
  - **Kesiapan Operasional Production**: **BELUM PRODUCTION READY** (menunggu Backend Phase B, restore drill PostgreSQL di staging, UAT fisik printer Dev 2, Development 6 E2E/UAT, dan Development 7 migrasi data).

---

## B. Architecture Before vs After

| Komponen | Sebelum Dev 5 | Sesudah Dev 5 | Alasan | Status |
|---|---|---|---|---|
| **Security & Authz** | Filter UI (`access.ts`) saja | Tambah `src/lib/security.ts`: `assertAuthorizedScope`, `validateUploadFile`, `IdempotencyRegistry`, `classifyRetryPolicy` | Menyiapkan kontrak otorisasi multi-bisnis/outlet & upload aman | **PASS** |
| **Logging & Env** | Belum ada masker log & validator env | `createStructuredLog`, `redactSensitive`, `safeUserError`, `validateAppEnv`, `.env.example` | Mencegah kebocoran secret & akses DB prod saat testing | **PASS** |
| **Backup & Restore** | JSON export/import tanpa checksum & CLI drill | Tambah checksum + `reconcileStates` di `src/data/backup.ts` + CLI `scripts/backup-local.mjs` & `scripts/restore-local.mjs` | Memastikan integritas SHA-256 & rekonsiliasi 0 selisih | **PASS (Local)** |
| **VPS Infrastructure** | Belum ada Dockerfile/Compose/Caddy/DB role template | Tambah `infra/` (Dockerfile non-root, Compose terisolasi, Caddy per-project, PostgreSQL least-privilege roles) | Siap self-hosted di `dandi-vps` tanpa bentrok web lain | **TEMPLATE READY** |
| **CI Quality Gate** | `ci.yml` dasar tanpa timeout/concurrency/audit | Diperkuat dengan `timeout-minutes`, `concurrency`, & `npm audit` (non-deploy) | Menjaga kualitas tanpa menyentuh VPS produksi | **PASS** |

Diagram arsitektur aktual & target tersedia di [`baseline-and-architecture.md`](./baseline-and-architecture.md).

---

## C. Security Review Report

Ringkasan lengkap 8 temuan (`SEC-01` s/d `SEC-08`) tersedia di [`security-review-report.md`](./security-review-report.md):
- **CRITICAL (`SEC-02`)**: Isolasi multi-bisnis & multi-outlet → **VERIFIED** dengan automated test (`Business A/B`, `Outlet A1/A2/B1`, `Owner A/B`, `Staff A1/A2/B1`).
- **HIGH (`SEC-03`–`SEC-06`)**: Redaksi log, validasi env fail-closed, magic-bytes upload validation, idempotency guard → **PASS**.
- **HIGH (`SEC-01`)**: Autentikasi password & session server → kontrak siap, eksekusi server masuk Backend Phase B.
- **MEDIUM (`SEC-07`–`SEC-08`)**: Security headers template siap; visibilitas repo ke Private (`DEC-003`) menunggu aksi Owner di GitHub.

---

## D. Supabase Independence Report

- **Apakah Idola One masih menggunakan Supabase?** **TIDAK** (`0` referensi di `src/`, `package.json`, `vite.config.ts`).
- **Bagian mana yang masih bergantung?** Hanya aplikasi lama `LaundryApp` yang masih memegang data produksi aktif di Supabase.
- **Apakah database sudah dapat berjalan secara lokal?** Template `postgres:16-alpine` siap di `infra/docker-compose.selfhosted.yml`; runtime aplikasi saat ini masih memakai `localStorage` pratinjau hingga Backend Phase B.
- **Apakah authentication & storage sudah independen?** Kontrak otorisasi & validator storage sudah independen; eksekusi server (`argon2id` + `/var/lib/idola-one/storage`) dibangun pada Backend Phase B.
- **Syarat sebelum Supabase lama dapat dihentikan**: Backend Phase B aktif + migrasi data dry-run 0 selisih + UAT fisik printer & operasional + pilot ≥ 2 minggu + persetujuan cutover Owner (Development 7).

---

## E. VPS Requirements Report

Detail lengkap ada di [`baseline-and-architecture.md`](./baseline-and-architecture.md):
- **Minimum**: 1 vCPU, 1 GB RAM, 20 GB SSD.
- **Recommended (`dandi-vps` aktual + project lain)**: **2 vCPU, 4 GB RAM, 60 GB disk** (alokasi Idola One dibatasi `<= 1,25 vCPU` dan `<= 768 MB RAM` di `docker-compose.selfhosted.yml` agar aman berbagi dengan project lain).
- **Growth**: 4 vCPU, 8 GB RAM, 120 GB NVMe.
- **Software wajib**: Ubuntu 24.04 LTS, Caddy v2.8+, Docker Engine + Compose v2, PostgreSQL 16 (`postgres:16-alpine`), Node.js 24 LTS, UFW, `rclone` (off-site Google Drive `DEC-008`).

---

## F. Database Integrity Report

| Area | Pemeriksaan | Hasil | Risiko | Status |
|---|---|---|---|---|
| **100 Transaksi Sintetis** | Lunas, DP, parsial, piutang, batal, min 3kg | Selisih Rp0 di seluruh 13 metrik pasca-restore | Rendah | **PASS** |
| **Role Separation** | Template `idola_app`, `idola_migrate`, `idola_backup`, `idola_monitor`, `idola_readonly` | Tersedia di `infra/postgres/init-roles.sql.template` | Nihil (belum dieksekusi di prod) | **TEMPLATE READY** |
| **PostgreSQL Live Schema** | Belum ada backend DB aktif | Menunggu Backend Phase B | — | **PENDING INFRASTRUCTURE VERIFICATION** |

---

## G. Backup & Restore Report

Detail lengkap di [`backup-and-dr-plan.md`](./backup-and-dr-plan.md):
- **Metode**: CLI [`scripts/backup-local.mjs`](../../../scripts/backup-local.mjs) + [`scripts/restore-local.mjs`](../../../scripts/restore-local.mjs) pada lingkungan terisolasi.
- **Fixture**: 100 transaksi (`18.103 bytes`) + 2 attachment JPEG sintetis.
- **Waktu Backup / Restore**: **`61 ms`** / **`8 ms`**.
- **Hasil**: SHA-256 valid, `2/2` attachment cocok, **13/13 metrik rekonsiliasi selisih = 0**; blokir env `production`, blokir overwrite target, dan tolak file backup korup seluruhnya **PASS**.
- **Belum diuji**: `pg_dump`/`pg_restore` PostgreSQL nyata di staging VPS.

---

## H. Reliability Report

- **Duplicate request & konflik payload**: Terverifikasi oleh `IdempotencyRegistry` (replay hasil sama, konflik payload ditolak, eksekusi hanya 1×).
- **Operasi finansial & printer failure**: `classifyRetryPolicy` memastikan `allowAutoRetry: false` & `requireStatusCheckBeforeRetry: true`.
- **Error masking & log redaction**: Connection string, password, token, dan base64 foto otomatis diganti `[REDACTED]`.
- **Offline & restart**: `OfflineBanner` (Dev 4) + `persist.ts` tetap melindungi data lokal tanpa auto-clear; Docker compose memakai `restart: unless-stopped` & named volume persisten.

---

## I. Existing Functionality Regression

| Modul | Sebelum Dev 5 | Sesudah Dev 5 | Hasil Test | Status |
|---|---|---|---|---|
| Development 1 Core | 17/17 PASS | 17/17 PASS | `dev1-regression.test.ts` | **PASS** |
| Development 2 Printing & Golden ESC/POS | 21/21 PASS | 21/21 PASS + identik pasca-restore | `escpos.test.ts`, `dev2-printer-regression.test.ts`, `dev5-security-reliability.test.ts` | **PASS (Code) · PENDING PHYSICAL UAT** |
| Development 3 Attendance & Inventory | 14/14 PASS | 14/14 PASS | `dev3-attendance.test.ts`, `dev3-inventory.test.ts` | **PASS** |
| Development 4 UI/UX & Performance | 4/4 PASS + 260 kB | 4/4 PASS + 260,03 kB (0 warning) | `dev4-perf-regression.test.ts`, `vite build` | **PASS** |
| Development 5 Security & Reconciliation | Baru | 9/9 PASS | `dev5-security-reliability.test.ts` | **PASS** |

---

## J. Data Preservation Report

- `package.json`, `package-lock.json`, `src/data/store.ts`, `src/data/persist.ts`, `src/lib/escpos.ts`, `src/lib/printer.ts`, `src/lib/receipt.ts`, `src/components/PrintDialog.tsx`: **0 perubahan**.
- `LaundryApp`: **0 perubahan**.
- VPS `dandi-vps` & database produksi: **0 akses / 0 perubahan**.

---

## K. File Changes

| File | Jenis | Alasan | Risiko |
|---|---|---|---|
| `src/lib/security.ts` | **Baru** | Logging redaksi, env validator, authz multi-bisnis/outlet, upload validator, idempotency, retry policy | Sangat Rendah |
| `src/data/backup.ts` | Diubah | Tambah checksum manifest, verifikasi integritas, & `reconcileStates` (100% backward-compatible) | Sangat Rendah |
| `src/data/dev5-security-reliability.test.ts` | **Baru** | 15 skenario security matrix + 100 transaksi financial reconciliation + golden receipt test | Nihil |
| `.env.example` | **Baru** | Template pemisahan environment tanpa secret | Nihil |
| `infra/Dockerfile`, `infra/.dockerignore`, `infra/docker-compose.selfhosted.yml`, `infra/Caddyfile.idola-one.template`, `infra/postgres/init-roles.sql.template` | **Baru** | Template infrastruktur self-hosted VPS terisolasi | Nihil |
| `scripts/backup-local.mjs`, `scripts/restore-local.mjs` | **Baru** | Otomasi backup & restore terisolasi + SHA-256 + rekonsiliasi | Nihil |
| `.github/workflows/ci.yml` | Diubah | Tambah `timeout-minutes`, `concurrency`, & advisory audit (non-deploy) | Sangat Rendah |
| `docs/development/development-5/*` + Master Trackers | **Baru / Diubah** | Dokumentasi terpusat & VPS runbook pemula | Nihil |

---

## L. Testing Results

- `oxlint src` → **PASS** (`0 errors, 0 warnings`, 131 files, `36 ms`)
- `vitest run` → **PASS** (**35/35 test files, 345/345 tests passed**, 0 failed, 0 skipped)
- `vite build` → **PASS** (`1,52 s`, **0 warnings**, initial JS `260,03 kB` / gzip `82,53 kB`)
- Local Backup/Restore Drill (`scripts/backup-local.mjs` + `scripts/restore-local.mjs`) → **PASS** (`61 ms` backup, `8 ms` restore, 0 diff, 3 negative safety checks PASS)
- `tsc -b` → **BLOCKED** (Termux ARM64 platform limitation — perlu diverifikasi di CI/Linux x86_64)
- Uji yang membutuhkan VPS/Perangkat Fisik: PostgreSQL `pg_dump`/`pg_restore` staging, Lighthouse/screenshot lintas viewport, uji cetak printer Bluetooth fisik toko.

---

## M. Pending Business & Infrastructure Decisions (Hanya yang Belum Dijawab Owner)

Spesifikasi VPS (`dandi-vps` 2 vCPU / 4 GB RAM / 60 GB Ubuntu 24.04), domain (`idola-one.my.id`), lokasi backup kedua (Google Drive via `rclone` `DEC-008`), dan retensi foto 90 hari (`DEC-005`) **sudah jelas dan tidak ditanyakan ulang**. Hanya 4 keputusan operasional ringan berikut yang perlu konfirmasi Anda sebelum produksi:

| # | Topik | Rekomendasi | Alternatif | Dampak |
|---|---|---|---|---|
| 1 | **Metode Deployment VPS** | **Docker Compose** (`infra/docker-compose.selfhosted.yml`) | Native `systemd` + PostgreSQL host | Docker menjaga isolasi penuh dari website lain di `dandi-vps` dengan overhead sangat ringan (~80 MB RAM) |
| 2 | **Retensi Backup & Target RPO** | **Harian 14 hari + Mingguan 8 minggu + Bulanan 12 bulan** (RPO 24 jam, atau dump per 6 jam untuk RPO 6 jam) | Tambah WAL archiving (RPO 15 menit) | Dump berkala 6 jam hemat disk & mudah dikelola pemula tanpa kompleksitas WAL |
| 3 | **MFA untuk Akun Owner** | **Opsional di Fase 2** (Fase 1 cukup password kuat `argon2id` + rate limit) | Wajib TOTP sejak hari pertama | Menghindari risiko Owner terkunci jika HP hilang sebelum prosedur recovery siap |
| 4 | **Jendela Maintenance Operasional** | **Minggu 22:00–23:30 WIB** (di luar jam buka laundry) | Hari kerja malam setelah tutup | Meminimalkan gangguan transaksi kasir saat update/migrasi |

---

## N. Production Readiness Assessment

| Area | Status | Blocker | Tindakan Berikutnya |
|---|---|---|---|
| Core Business | **PASS (Client)** | Backend server belum aktif | Bangun Backend Phase B |
| Printer | **IMPLEMENTED — PENDING PHYSICAL UAT** | Uji cetak fisik printer toko | Jalankan `physical-printer-uat.md` |
| Attendance & Inventory | **PASS (Client)** | Server timestamp & DB lock | Integrasi API Backend Phase B |
| UI/UX & PWA | **PASS (Code) · PENDING DEVICE UAT** | Browser visual & Lighthouse check | Uji langsung di HP & CI |
| Authentication & Authorization | **CONTRACT VERIFIED** | Backend `argon2id` & cookie session | Implementasi di Backend Phase B |
| Database & Storage | **TEMPLATE READY** | PostgreSQL 16 & `/var/lib/idola-one/storage` belum aktif di VPS | Provision saat persetujuan infrastruktur |
| Backup & Restore | **LOCAL DRILL PASS** | `pg_dump`/`pg_restore` staging | Uji setelah PostgreSQL staging aktif |
| Monitoring, VPS, Deployment | **TEMPLATE & RUNBOOK READY** | Persetujuan eksekusi VPS | Terapkan saat tahap staging/cutover |
| Data Migration & UAT | **NOT STARTED** | Backend Phase B + Dev 6 E2E/UAT | Lanjut Development 6 & 7 |

---

## O. Development 6 Recommendation (Belum Diimplementasikan)

Untuk **Development 6 — End-to-End Testing, UAT & Stabilization**:
1. **E2E & Multi-Role UAT**: Skenario lengkap Owner & Karyawan (buat order → DP → pelunasan → buku kas → laporan → absensi → stok → backup/restore).
2. **Physical Printer UAT**: Cetak berdampingan `LaundryApp` vs `Idola-One` via RawBT pada printer toko (58mm/80mm).
3. **Recovery & Multi-Outlet Test**: Uji putus koneksi, reload di tengah transaksi, isolasi lintas outlet, dan verifikasi `tsc -b` + Lighthouse di Linux/CI.
4. **Blocker Sebelum Migrasi (Dev 7)**: Pembangunan Backend PostgreSQL + Auth + Storage serta dry-run ekspor/impor data `LaundryApp` dengan selisih Rp0.
