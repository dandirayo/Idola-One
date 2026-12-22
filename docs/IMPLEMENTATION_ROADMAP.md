---
title: Implementation Roadmap (Phase A–I) — Idola One
document_id: DOC-RDM-001
version: 1.0.0
status: In Review
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./MASTER_DEVELOPMENT_PLAN.md
  - ./PRODUCTION_READINESS.md
  - ./PROGRESS_TRACKER.md
  - ./DECISION_LOG.md
---

# Implementation Roadmap — Idola One (Phase A s.d. Phase I)

> **Catatan Estimasi**: Sesuai prinsip akurasi, roadmap ini **tidak mencantumkan janji tanggal fiktif**. Setiap fase diikat oleh **Dependencies**, **Acceptance Criteria**, dan **Definition of Done** yang terukur.

---

## Phase A — Baseline Preservation (Dokumentasi & Kontrak Awal)
- **Objective**: Mengonsolidasikan seluruh pengetahuan bisnis, teknis, keamanan, Golden Receipt, dan perbandingan `LaundryApp` vs `Idola-One` ke `docs/`.
- **Scope**: Stage 1 s.d. Stage 9 (`DOCUMENTATION ONLY`).
- **Tasks**: Audit repo, konsolidasi `docs/`, Golden Receipt 13 skenario, Blueprint Redesign Absensi & Inventory, Master Plan & Roadmap.
- **Dependencies**: Tidak ada.
- **Risks**: Keputusan terbuka (`DEC-001`..`DEC-009`) belum dikonfirmasi sebelum masuk Phase B.
- **Priority**: `P0` | **Complexity**: Sedang | **Status**: **Hampir Selesai (Stage 9)**
- **Acceptance Criteria & DoD**: 0 broken links, 0 perubahan di luar `docs/`, 0 secret, semua modul terpetakan.
- **Owner Confirmation Required**: Konfirmasi `DEC-001` s.d. `DEC-010` + persetujuan mulai Phase B.
- **Documentation Affected**: Seluruh `docs/`.

## Phase B — Backend Core & Critical Functional Parity
- **Objective**: Membangun Fastify API + PostgreSQL 16 (`dandi-vps`), Auth `argon2id` + RBAC server, dan transaksi atomik Order, Customer, Payment, Cash (`cash_closings`), Sampah, Audit.
- **Scope**: `TASK-P0-01`, `TASK-P0-02`, `TASK-P0-03`.
- **Dependencies**: Phase A + `DEC-001`, `DEC-003`, `DEC-007`.
- **Risks**: Bug transaksi uang/concurrency; salah implementasi RBAC.
- **Priority**: `P0 (Release Blocker)` | **Complexity**: Tinggi
- **Acceptance Criteria & DoD**: Integration tests + 300-step cash invariant + negative RBAC test lulus di PostgreSQL nyata.
- **Owner Confirmation Required**: Persetujuan mulai implementasi kode & konfirmasi aturan Min 3 kg (`DEC-001`).
- **Documentation Affected**: `06-backend/`, `07-database/`, `08-api/`, `09-security/`.

## Phase C — Printing Compatibility (ESC/POS Hybrid)
- **Objective**: Mengembalikan paritas cetak Bluetooth thermal 58/80 mm (logo raster `GS v 0`, Label 2×2 `GS ! 17`, auto-reconnect, anti-double print).
- **Scope**: `TASK-P0-04`.
- **Dependencies**: `DEC-002` (merek/tipe printer toko + pilih RawBT vs Thin Wrapper).
- **Risks**: Perbedaan perilaku antar model printer thermal Bluetooth Classic.
- **Priority**: `P0 (Release Blocker)` | **Complexity**: Sedang–Tinggi
- **Acceptance Criteria & DoD**: 8/8 uji fisik `PRT-01`..`PRT-08` lulus pada printer toko dan cocok dengan Golden Receipt Reference.
- **Owner Confirmation Required**: Uji fisik bersama Owner/karyawan di toko.
- **Documentation Affected**: `20-printing/*`, `REGRESSION_REGISTER.md`.

## Phase D — Attendance & Inventory Redesign
- **Objective**: Mengimplementasikan rancangan baru Absensi (1 baris/shift, storage foto VPS, retensi 90 hari) & Inventory Ledger (kategori, konversi opsional, `WASTE`/`OPNAME`, `FOR UPDATE`).
- **Scope**: `TASK-P1-01`, `TASK-P1-02`.
- **Dependencies**: Phase B + `DEC-005`, `DEC-006`.
- **Risks**: Kendala izin kamera browser HP karyawan.
- **Priority**: `P1` | **Complexity**: Sedang
- **Acceptance Criteria & DoD**: Uji kamera fisik HP toko lulus; uji concurrency stok `FOR UPDATE` lulus; foto tersimpan di luar `/var/www/`.
- **Owner Confirmation Required**: Konfirmasi grace period, retensi 90 hari & periode opname.
- **Documentation Affected**: `18-roadmap/`, `07-database/`, `14-user-guides/`.

## Phase E — Remaining Domain Parity, Realtime, PWA & UI Polish
- **Objective**: Menyambungkan seluruh modul sisa (Payroll, Requests, Projects B2B, POS Minuman, Reports SQL), SSE Realtime, PWA Service Worker + Web Push, dan polish teknis (`TD-04`..`TD-07`).
- **Scope**: `TASK-P1-03`, `TASK-P2-01`, `TASK-P2-02`.
- **Dependencies**: Phase B, Phase D.
- **Risks**: Service Worker salah cache endpoint API (wajib network-only untuk mutasi).
- **Priority**: `P1–P2` | **Complexity**: Sedang
- **Acceptance Criteria & DoD**: 100% dari 36 halaman tersambung DB nyata; angka laporan cocok 0 selisih dengan Android.
- **Owner Confirmation Required**: Verifikasi tampilan & alur di HP/laptop Owner.
- **Documentation Affected**: `05-frontend/`, `02-product/feature-inventory.md`, `14-user-guides/`.

## Phase F — Data Integrity & Migration Dry Run
- **Objective**: Ekspor data produksi Supabase → restore staging `dandi-vps` → transformasi terkontrol → rekonsiliasi 0 selisih.
- **Scope**: `TASK-P0-05` (tahap dry-run).
- **Dependencies**: Phase B, Phase D, Phase E + `DEC-008`.
- **Risks**: Selisih nominal atau file foto hilang saat migrasi.
- **Priority**: `P0 (Release Blocker)` | **Complexity**: Tinggi
- **Acceptance Criteria & DoD**: 13/13 baris checklist rekonsiliasi berselisih `0`.
- **Owner Confirmation Required**: Izin eksplisit ekspor data Supabase.
- **Documentation Affected**: `07-database/backup-and-restore.md`, `19-legacy-comparison/database-mapping.md`.

## Phase G — Security Hardening, Monitoring & Off-Site Backup
- **Objective**: Audit akhir RBAC/CSRF/CSP, aktifkan off-site backup terenkripsi (`rclone`), uji restore bulanan pertama, dan aktifkan alert disk/healthcheck.
- **Scope**: `TASK-P0-05` (off-site) + `TASK-P2-02` (monitoring).
- **Dependencies**: Phase B, Phase F + `DEC-008`.
- **Risks**: Backup off-site gagal diam-diam tanpa notifikasi.
- **Priority**: `P0 (Release Blocker)` | **Complexity**: Sedang
- **Acceptance Criteria & DoD**: Security review checklist (`09-security/secure-development-checklist.md`) lulus 100% + restore off-site teruji.
- **Owner Confirmation Required**: Tujuan off-site backup.
- **Documentation Affected**: `09-security/`, `13-operations/`.

## Phase H — Testing, Physical UAT & Parallel Pilot
- **Objective**: Eksekusi 12 test case kritis (`TC-01`..`TC-12`), UAT Owner & karyawan, serta pilot paralel terkontrol di toko selama minimal 7 hari.
- **Scope**: `12-testing/test-cases-and-uat.md`.
- **Dependencies**: Phase B–G.
- **Risks**: Penulisan ganda bila Android & web menulis ke 2 DB berbeda (wajib 1 sumber kebenaran saat pilot).
- **Priority**: `P0 (Release Blocker)` | **Complexity**: Sedang
- **Acceptance Criteria & DoD**: Sign-off UAT tertulis dari Owner + 7 hari rekonsiliasi kas selisih Rp 0.
- **Owner Confirmation Required**: Sign-off UAT untuk lanjut Cutover.
- **Documentation Affected**: `12-testing/`, `PRODUCTION_READINESS.md`.

## Phase I — Production Cutover, Stabilization & Legacy Retirement
- **Objective**: Cutover produksi penuh ke `https://idola-one.my.id`, monitoring ketat 14–30 hari, lalu arsipkan APK `LaundryApp` & tutup Supabase setelah aman.
- **Scope**: `19-legacy-comparison/legacy-retirement-plan.md`.
- **Dependencies**: Sign-off Phase H.
- **Risks**: Gangguan operasional hari pertama cutover (mitigasi: rollback cepat & buku nota cadangan).
- **Priority**: `P0` | **Complexity**: Rendah–Sedang
- **Acceptance Criteria & DoD**: ≥ 14 hari operasional penuh tanpa kembali ke APK, 0 insiden data hilang, arsip final Supabase tersimpan di 2 lokasi.
- **Owner Confirmation Required**: Persetujuan cutover & persetujuan terpisah untuk penutupan Supabase.
- **Documentation Affected**: `19-legacy-comparison/legacy-retirement-plan.md`, `PROGRESS_TRACKER.md`, `16-governance/changelog.md`.
