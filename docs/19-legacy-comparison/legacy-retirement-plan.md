---
title: Legacy Retirement Plan (LaundryApp APK & Supabase) — Idola One
document_id: DOC-LEG-004
version: 1.0.0
status: In Review
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ../PRODUCTION_READINESS.md
  - ../07-database/data-integrity-and-migration.md
---

# Legacy Retirement Plan (`LaundryApp` & Supabase Cloud)

Rencana penghentian terkontrol aplikasi Android `laundry_app_flutter`, `admin_dashboard_web`, dan proyek Supabase lama agar **nol gangguan operasional dan nol kehilangan data**.

## Syarat Mutlak Sebelum Penghentian (Semua Wajib Terpenuhi)
1. Seluruh **Critical Blockers** di [PRODUCTION_READINESS.md](../PRODUCTION_READINESS.md) berstatus `READY` & terverifikasi.
2. Migrasi data produksi Supabase → PostgreSQL `dandi-vps` selesai dengan **selisih Rp 0 dan 0 baris hilang**.
3. Uji cetak fisik printer Bluetooth thermal di toko lulus 8/8 skenario (`20-printing/printing-testing-and-troubleshooting.md`).
4. Seluruh karyawan toko telah memakai **`https://idola-one.my.id` secara penuh selama minimal 14 hari berturut-turut** tanpa kembali membuka APK Android dan tanpa selisih rekonsiliasi kas.
5. Backup arsip final (dump penuh PostgreSQL Supabase + seluruh file bucket `attendance-photos`) telah diunduh, diverifikasi dapat di-restore, dan disimpan di 2 lokasi terpisah milik Owner.

## Tahapan Pensiun (Hanya Setelah Persetujuan Eksplisit Owner)
1. **Freeze APK**: Umumkan ke karyawan untuk logout & berhenti menggunakan `IdolaOne.apk`.
2. **Arsip Akhir Supabase**: Ambil final `pg_dump` + arsip storage → simpan di off-site backup Owner.
3. **Arsip Repo `LaundryApp`**: Tandai status arsip (*read-only*) di GitHub tanpa menghapus riwayat Git.
4. **Penonaktifan Proyek Supabase**: Dilakukan **paling cepat 30 hari** setelah cutover bersih dan atas izin eksplisit Owner.
