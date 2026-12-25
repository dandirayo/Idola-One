---
title: Daftar Lengkap Item yang Belum Selesai (Not Yet) — Idola One
document_id: DOC-DEV7-NOTYET
version: 1.0.0
status: Active Checklist
owner: dandirayo
created_at: 2026-12-25
last_updated: 2026-12-25
last_verified_commit: 3a1354b
classification: Internal
related_documents:
  - ./README.md
  - ./server-phase-d-report.md
  - ./server-phase-d3-audit-report.md
  - ./vps-inspection-report-7d.md
  - ../development-2/physical-printer-uat.md
  - ../development-6/uat-checklists-and-signoff.md
  - ../../PROGRESS_TRACKER.md
  - ../../PRODUCTION_READINESS.md
  - ../../DECISION_LOG.md
---

# Daftar Lengkap Yang Belum Selesai (`Not Yet`) — Idola One

Ringkasan menyeluruh seluruh pekerjaan, verifikasi, akses, infrastruktur, dan approval yang **belum selesai / belum dijalankan** per **2026-12-25** sebelum Idola One siap menggantikan `LaundryApp` di production.

---

## 1. Blocker Utama Saat Ini — Server Phase D3 Live (Read-Only Data Audit)

- [ ] **`[P0]` Akses Read-Only Database Production**: Menyiapkan akses `psql` read-only (role non-superuser) atau eksekusi manual di Supabase SQL Editor untuk database `LaundryApp`.
- [ ] **`[P0]` Eksekusi Live 17 Script SQL Read-Only (`D3-Q01` s.d. `D3-Q17`)**: Menjalankan seluruh file di [`migration/sql/d3/`](../../../migration/sql/d3/README.md) di luar jam puncak operasional toko.
- [ ] **`[P0]` Verifikasi Live Database `Idola-One` di VPS**: Memastikan apakah database `Idola-One` di `dandi-vps` masih kosong/testing atau sudah berisi transaksi operasional nyata.
- [ ] **`[P0]` Pengukuran Data Aktual (22 Pertanyaan D3)**: Mendapatkan angka nyata (bukan estimasi) untuk jumlah bisnis/outlet, user, karyawan, pelanggan, transaksi, detail transaksi, pembayaran, nilai transaksi, total pembayaran, piutang, saldo kas, absensi, master stok, pergerakan stok, attachment, ukuran DB aktual, dan ukuran storage aktual.
- [ ] **`[P0]` Rekonsiliasi Dual Cash Ledger (`D3-ISS-002`)**: Membandingkan `public.cashbook_entries` vs `public.cash_transactions` via `D3-Q10` & `D3-Q11` (`FIN-005`) dan menetapkan ledger kas otoritatif.
- [ ] **`[P0]` Audit Anomali Kualitas Data & Finansial**: Menjalankan pengecekan duplikat (`DUP-001`–`DUP-006`), orphan FK & completeness (`REF-001`–`REF-009`, `CMP-001`–`CMP-003`), serta rekonsiliasi finansial (`FIN-001`–`FIN-007`).
- [ ] **`[P1]` Persetujuan & Eksekusi Audit Metadata Storage (`D3-Q16`)**: Memeriksa jumlah file, total byte, dan kecocokan `attendance_records.photo_path` terhadap bucket privat `attendance-photos` (metadata saja, tanpa unduh file).
- [ ] **`[P1]` Pemeriksaan Perangkat Android Toko**: Memastikan tidak ada draft transaksi/absensi offline di HP toko (`LaundryApp`) yang belum tersinkronisasi, serta mencatat konfigurasi printer Bluetooth aktif.
- [ ] **`[P1]` Hitung Ulang Kapasitas Backup & Estimasi Durasi Migrasi**: Memperbarui tabel kapasitas storage & estimasi downtime berdasarkan ukuran DB + storage aktual hasil D3 live.

---

## 2. UAT Manual Owner, Karyawan & Uji Fisik Printer Bluetooth

- [ ] **`[P0]` Physical Printer Side-by-Side UAT**: Uji cetak berdampingan `LaundryApp` vs `Idola One` pada HP Android & printer Bluetooth toko (`58 mm` / `80 mm`, RawBT / BLE) untuk **20 parameter fisik** di [`physical-printer-uat.md`](../development-2/physical-printer-uat.md) (Nota Pelanggan, Label Cucian 2×2, Bukti Pengambilan, cetak ulang, lock `_busy`, uji saat printer dimatikan).
- [ ] **`[P1]` Owner UAT Checklist & Sign-Off**: Mengisi & menandatangani 10 skenario Owner di [`uat-checklists-and-signoff.md`](../development-6/uat-checklists-and-signoff.md).
- [ ] **`[P1]` Cashier UAT Checklist (HP Android)**: Menguji 8 skenario kasir (kiloan min 3 kg, pembulatan Rp500, kembalian tunai, DP, pelunasan, ubah status, cetak ulang).
- [ ] **`[P1]` Employee UAT Checklist (HP Android)**: Menguji 6 skenario karyawan termasuk **kamera selfie absensi fisik**, pembatasan RBAC menu Owner, pemakaian stok, dan pengajuan izin.
- [ ] **`[P2]` Mobile PWA & Visual/Lighthouse UAT**: Verifikasi performa & tampilan PWA langsung di browser perangkat nyata (Termux tidak memiliki Chromium).

---

## 3. Gap Skema Database, Adapter Migrasi, Keamanan & CI

- [ ] **`[P1]` Perluasan Skema Relasional & Adapter 35 Tabel (`D3-ISS-003`)**: Skema `Idola-One` saat ini ([`server/sql/001_initial_schema.sql`](../../../server/sql/001_initial_schema.sql)) baru memiliki 8 tabel (`state_snapshots` JSONB). Tabel non-core `LaundryApp` yang belum dipetakan baris-ke-baris:
  - Proyek B2B (`laundry_projects`, `laundry_project_batches`, `laundry_project_payments`)
  - POS Minuman (`pos_products`, `pos_sales`, `pos_sale_items`, `business_daily_operations`)
  - Poin Pelanggan (`customer_point_balances`, `customer_point_events`)
  - Keuangan & HR tambahan (`cash_closings`, `expenses`, `payroll_payments`, `order_item_incentives`, `weekly_shifts`, `notifications`, `database_repair_archive`)
- [ ] **`[P0]` Kebijakan Password Kuat Akun Owner**: Meninjau kembali batas password minimal 4 karakter (`b47710c`) agar akun **Owner** memakai password kuat sebelum Go-Live.
- [ ] **`[P0]` Ubah Repositori GitHub ke Private (`DEC-003`)**: Mengubah visibilitas `dandirayo/Idola-One` menjadi **Private** sebelum masuk migrasi data nyata.
- [ ] **`[P1]` Verifikasi CI Linux x86_64 (`tsc -b`, `oxlint`, Vitest)**: Menjalankan full build & test suite frontend di runner Linux x86_64 / GitHub Actions (`node_modules` tidak terpasang di Termux ARM64).
- [ ] **`[P1]` Uji Live Backend Phase B + PostgreSQL 16 + Storage Persisten**: Menjalankan backend & test integrasi terhadap container PostgreSQL 16 nyata dan volume `/var/lib/idola-one/storage` di staging VPS.
- [ ] **`[P2]` Pembaruan Root Docs (`DEC-010`)**: Memperbarui `README.md` root (menunjuk `docs/README.md`) serta menambahkan `SECURITY.md` dan `AGENTS.md` di root repo.

---

## 4. Provisioning & Infrastruktur VPS (`dandi-vps`) — Menunggu Persetujuan

- [ ] **`[P0]` Pembuatan Direktori Terisolasi di `dandi-vps`**: Membuat `/opt/idola-one/{config,deployment}`, `/var/lib/idola-one/{database,storage}`, `/var/log/idola-one`, `/var/backups/idola-one` (`chmod 700` untuk backup, `chmod 600` untuk `.env`).
- [ ] **`[P1]` Instalasi & Konfigurasi `rclone` (`DEC-008`)**: Memasang `rclone` di `dandi-vps` dan menghubungkannya ke Google Drive terenkripsi untuk salinan backup off-site 3-2-1.
- [ ] **`[P1]` Deployment Environment Staging (`staging.idola-one.my.id`)**: Menyalakan Docker Compose terisolasi (`idola-one-web` di `127.0.0.1:4180`, `idola-one-api` di `127.0.0.1:4100`, `idola-one-db` di `idola_one_internal`) + blok vhost Caddy + security headers tanpa menyentuh `idola-one.my.id` maupun container project lain.
- [ ] **`[P1]` Aktivasi Cron Backup & Retensi Otomatis**: Menjadwalkan `pg_dump` harian (retensi lokal 14 hari + sync `rclone`) dan pembersihan otomatis foto selfie > 90 hari (`DEC-005`).
- [ ] **`[P1]` Verifikasi Ulang HTTPS, Firewall & Monitoring VPS**: Konfirmasi ulang health check `/health/ready`, SSL Caddy, `ufw`, dan `fail2ban` setelah staging aktif.

---

## 5. Tahap Migrasi & Go-Live Selanjutnya (Belum Diizinkan / Belum Dijalankan)

- [ ] **`[P0]` Server Phase D4 — Production Backup Execution**: Snapshot konsisten DB (`pg_dump --format=custom --no-owner --no-privileges`), copy-only bucket `attendance-photos`, manifest SHA-256, enkripsi, dan upload off-site `rclone`.
- [ ] **`[P0]` Server Phase D5 — Isolated Restore Verification**: Restore backup D4 ke database & storage baru terisolasi (non-publik, tanpa WA/email/worker/cetak nyata), verifikasi SHA-256 100%, dan selisih finansial **Rp0** per invoice.
- [ ] **`[P0]` Server Phase D6 — Full Migration Rehearsal**: Menjalankan migrasi penuh dari salinan restore D5 ke `Idola-One` PostgreSQL 16 (termasuk uji crash-resume, idempotency, dan uji baca/cetak nota historis).
- [ ] **`[P0]` Server Phase D7 — Final Reconciliation & Go/No-Go Sign-Off**: Rekonsiliasi menyeluruh 0 selisih, estimasi downtime aktual, jadwal maintenance window, dan verifikasi prosedur rollback 2-mode.
- [ ] **`[P0]` Server Phase E (Dev 7G) — Final Production Data Migration**: Migrasi final saat write-freeze malam hari setelah toko tutup.
- [ ] **`[P0]` Server Phase F (Dev 7H) — Production Cutover & Go-Live**: Mengaktifkan `https://idola-one.my.id` sebagai sistem produksi utama.
- [ ] **`[P1]` Server Phase G (Dev 7I) — Post-Go-Live Monitoring & Pilot Paralel**: Pemantauan intensif & pilot paralel minimal 7–14 hari dengan selisih kas **Rp0**.
- [ ] **`[P1]` Legacy Retirement (`NOT AUTHORIZED`)**: Penghentian `LaundryApp` / Supabase (hanya setelah pilot stabil & disetujui eksplisit Owner). Penghapusan data lama tetap **NOT AUTHORIZED**.

---

## 6. Item Post-Release (Opsional — Setelah Go-Live Stabil)

- [ ] **`[P3]` Web Push Notification (VAPID)**.
- [ ] **`[P3]` Optimasi Code Splitting Frontend (`TD-04`)**.
- [ ] **`[P3]` Polish Visual Minor (`TD-07`)**.
- [ ] **`[P3]` Transfer Stok Antar-Outlet (`DEC-310`)**: Ditunda hingga ada cabang laundry kedua.

---

## 7. Sinkronisasi Git

- [ ] **`[P2]` `git push` ke `origin/main`**: Commit lokal D3 (`3a1354b` beserta daftar ini) belum di-push ke GitHub dan menunggu konfirmasi Owner.
