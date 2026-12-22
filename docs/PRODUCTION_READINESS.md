---
title: Production Readiness Assessment, Definition of Done & Cutover Plan — Idola One
document_id: DOC-PRD-RDY
version: 1.0.0
status: In Review
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./MASTER_DEVELOPMENT_PLAN.md
  - ./IMPLEMENTATION_ROADMAP.md
  - ./REGRESSION_REGISTER.md
  - ./07-database/backup-and-restore.md
  - ./19-legacy-comparison/legacy-retirement-plan.md
---

# Production Readiness Assessment & Go-Live Criteria

> **Verdict Objektif (`2026-12-22`)**: **`NOT READY FOR PRODUCTION CUTOVER`**. Meskipun frontend (`https://idola-one.my.id`) sudah live HTTPS di `dandi-vps` dengan kualitas UI & test yang sangat baik, **Idola One belum boleh menggantikan `LaundryApp`** hingga 5 Critical Blockers diselesaikan dan lulus UAT + pilot paralel.

---

## 1. Matriks Penilaian Kesiapan Produksi (20 Area)

| Area | Status | Evidence | Blocker | Required Action |
|---|---|---|---|---|
| **Authentication** | `NOT READY` | `src/lib/auth.tsx` tanpa password | **Ya (P0)** | `TASK-P0-02` (`argon2id` + `HttpOnly` cookie) |
| **Authorization** | `NOT READY` | `src/lib/access.ts` UI guard saja | **Ya (P0)** | `TASK-P0-02` (RBAC server per `shop_id`/`business_id`) |
| **Customer** | `PARTIALLY READY` | UI & logic lengkap, belum ada DB | Backend & migrasi | `TASK-P1-03` & `TASK-P0-05` |
| **Order** | `PARTIALLY READY` | UI & 28 unit test lengkap; beda aturan Min 3 kg | Backend + `DEC-001` | `TASK-P0-03` & konfirmasi `DEC-001` |
| **Payment** | `NOT READY` | Logic bagus di `localStorage`, tanpa `Idempotency-Key` | **Ya (P0)** | `TASK-P0-03` (SQL ACID + Idempotency) |
| **Cash** | `PARTIALLY READY` | Buku kas & pembalikan 300-step teruji; tanpa `cash_closings` | Backend + tutup kas | `TASK-P0-03` |
| **Printing** | `BLOCKED` | Hanya `window.print()` CSS; belum BT ESC/POS | **Ya (P0)** | `TASK-P0-04` (ESC/POS + RawBT/Wrapper + uji fisik) |
| **Reporting** | `PARTIALLY READY` | UI & rumus lengkap, data client-only | SQL aggregate | `TASK-P1-03` |
| **Attendance** | `NOT READY` | Base64 di `localStorage`; kamera belum uji fisik | **Ya (P0/P1)** | `TASK-P1-01` (Redesign + storage VPS + uji HP) |
| **Inventory** | `NOT READY` | Tanpa row-lock DB & redesign belum dibuat | Backend `FOR UPDATE` | `TASK-P1-02` |
| **Payroll** | `PARTIALLY READY` | UI & kalkulasi ada, belum ada DB | Backend atomik | `TASK-P1-03` |
| **POS** | `PARTIALLY READY` | UI 3 halaman lengkap, belum ada DB | Backend atomik | `TASK-P1-03` |
| **Database** | `NOT READY` | Belum ada DB aktif untuk `Idola-One` | **Ya (P0)** | `TASK-P0-01` & `TASK-P0-05` |
| **Storage** | `NOT READY` | Belum ada `/srv/storage/idola-one` & auth endpoint | **Ya (P0)** | `TASK-P1-01` |
| **Backup** | `PARTIALLY READY` | Cron lokal VPS & UI JSON/CSV siap; tanpa off-site | Off-site & uji restore | `TASK-P0-05` (`rclone` + uji restore) |
| **Recovery** | `UNVERIFIED` | Belum ada uji restore DB `Idola-One` | Uji restore | `TASK-P0-05` |
| **Security** | `NOT READY` | Belum ada Auth/RBAC API; repo masih Public (`DEC-003`) | **Ya (P0)** | `TASK-P0-02` + `DEC-003` |
| **Infrastructure** | `READY` *(Frontend)* / `PARTIALLY READY` *(Full)* | `dandi-vps` & `https://idola-one.my.id` live HTTPS, RAM lega | Container API + PG belum dinyalakan | `TASK-P0-01` |
| **Documentation** | `READY` *(In Review)* | Single Source of Truth lengkap di `docs/` | Approval Owner | Review & konfirmasi `DECISION_LOG.md` |
| **Testing** | `PARTIALLY READY` | 28 unit test Vitest & 87 foto visual audit | E2E API, uji printer & kamera fisik | Phase H (`TC-01`..`TC-12`) |

---

## 2. Definition of Done (Kriteria Wajib Sebelum Menggantikan `LaundryApp`)

### Release Blockers (Wajib 100% Lulus Sebelum Go-Live)
- **Functional Acceptance**: Seluruh fitur P0–P1 berjalan di atas PostgreSQL `dandi-vps`; 0 regresi P0 terbuka; aturan Min 3 kg (`DEC-001`) seragam; laporan web cocok 100% dengan Android.
- **Printing Acceptance**: 8/8 skenario fisik (`PRT-01`..`PRT-08`) lulus pada printer Bluetooth toko; Label 2×2 terbaca jelas; cetak ulang tidak pernah buat transaksi baru.
- **Data Acceptance**: 13/13 item rekonsiliasi migrasi berselisih `0`; foto selfie lama terbaca; backup lokal + off-site terbukti bisa di-restore ke DB uji.
- **Security Acceptance**: 100% negative RBAC test lulus (`401`/`403`); tidak ada secret di repo; seluruh akses via HTTPS.
- **Operational Acceptance**: UAT Owner & karyawan ditandatangani; pilot paralel ≥ 7 hari dengan selisih kas Rp 0; SOP & Rollback Plan siap.

### Post-Release (Boleh Dilakukan Setelah Go-Live Stabil)
- Web Push Notification (VAPID), optimasi code splitting (`TD-04`), kalkulator kembalian tunai & nota POS (`TASK-P3-01`), dan 3 polish visual minor (`TD-07`).

---

## 3. Cutover & Rollback Plan Ringkas
- **Cutover**: Dilakukan malam hari setelah toko tutup (write freeze) → final `pg_dump` & sync Supabase → final rekonsiliasi 0 selisih → buka produksi `https://idola-one.my.id` → pantau intensif 14 hari → pensiunkan APK sesuai [19-legacy-comparison/legacy-retirement-plan.md](./19-legacy-comparison/legacy-retirement-plan.md).
- **Rollback**: Jika ditemukan cacat kritis pada 48 jam pertama cutover, hentikan penulisan di web (mode maintenance Caddy), kembalikan operasional kasir ke APK `LaundryApp` (atau rollback image API + restore snapshot pra-cutover), lalu lakukan RCA sebelum percobaan ulang.
