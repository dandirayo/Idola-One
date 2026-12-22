---
title: Incident Response & Disaster Recovery Plan — Idola One
document_id: DOC-SEC-007
version: 1.0.0
status: In Review
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ../07-database/backup-and-restore.md
  - ../13-operations/monitoring-and-troubleshooting.md
  - ./secret-management.md
---

# Incident Response & Disaster Recovery Plan

## 1. Klasifikasi Insiden
- **SEV-1 (Critical)**: Aplikasi down total saat jam buka toko, kebocoran data/kredensial, database corrupt, atau selisih kas akibat bug transaksi.
- **SEV-2 (High)**: Gagal cetak thermal massal, upload selfie gagal, atau 1 modul non-inti error.
- **SEV-3 (Low)**: Masalah tampilan minor atau keterlambatan notifikasi.

## 2. Prosedur Incident Response (8 Tahap)
1. **Identification**: Deteksi melalui laporan kasir/owner, healthcheck `/api/health`, atau lonjakan error di `journalctl`/`docker logs`.
2. **Classification**: Tetapkan tingkat SEV-1/2/3 dan catat waktu mulai insiden.
3. **Escalation**: Laporkan segera kepada Owner (`dandirayo`) untuk persetujuan tindakan mitigasi bila menyentuh data produksi.
4. **Containment**: Hentikan dampak — misal cabut sesi pengguna bermasalah, blokir IP di UFW/Fail2ban, atau aktifkan mode baca-saja/maintenance sementara.
5. **Recovery**: Perbaiki akar masalah (rollback kode via Git/Docker tag sebelumnya, atau restore PostgreSQL dari `/srv/backups/` tervalidasi).
6. **Verification**: Uji healthcheck, login, alur transaksi contoh, dan **rekonsiliasi saldo kas**.
7. **Post-Incident Review**: Buat catatan singkat *Root Cause Analysis* (apa yang terjadi, penyebab, dampak data, perbaikan).
8. **Preventive Action**: Tambahkan automated test regresi & perbarui SOP/dokumentasi.

## 3. Disaster Recovery Plan (VPS Rusak Total / Disk Corrupt)
- **Target**: `RPO <= 24 jam`, `RTO <= 2 jam` (`PROPOSED` — wajib diuji sebelum go-live).
- **Langkah Pemulihan di VPS Pengganti**:
  1. Siapkan VPS Ubuntu 24.04 baru dan arahkan DNS A Record `idola-one.my.id` ke IP VPS baru.
  2. Jalankan bootstrap (`01-bootstrap-vps.sh`: Swap, UFW, Fail2ban, Docker, Caddy, Node.js).
  3. Restore file `.env` dari brankas privat Owner, nyalakan `shared_postgres` dan `idola_api`.
  4. Unduh arsip backup terbaru dari **off-site backup**, jalankan `gunzip < postgres_idola.sql.gz | psql`, dan ekstrak `/srv/storage/idola-one`.
  5. Jalankan checklist rekonsiliasi data ([backup-and-restore.md](../07-database/backup-and-restore.md)) dan verifikasi `https://idola-one.my.id`.
- **Kontinuitas Kasir Selama Downtime**: Catat pesanan sementara di buku nota fisik toko, lalu input ulang setelah layanan pulih.
