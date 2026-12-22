---
title: Operational Standard Operating Procedures (SOP) — Idola One
document_id: DOC-OPS-001
version: 1.0.0
status: In Review
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./monitoring-and-troubleshooting.md
  - ./maintenance-and-continuity.md
  - ../07-database/backup-and-restore.md
---

# Operational SOP — Idola One

## `SOP-OPS-001` — Pengecekan Harian Aplikasi & Rekonsiliasi Kas
- **Purpose**: Memastikan aplikasi sehat dan uang fisik laci cocok dengan catatan sistem setiap hari.
- **Scope**: Outlet Idola Laundry, Booth POS, dan VPS `dandi-vps`.
- **Responsible Role**: Owner (dibantu Karyawan untuk laporan pembayaran).
- **Procedure**:
  1. Pagi (sebelum buka): Pastikan `https://idola-one.my.id` dapat dibuka normal di HP kasir dan lakukan 1× tes koneksi printer.
  2. Malam (tutup toko): Karyawan mengirim **Laporan Pembayaran** (`/reports/payments`) via WA ke Owner.
  3. Owner mencocokkan uang fisik laci (`Tunai`), mutasi rekening (`Transfer`), dan mutasi `QRIS` terhadap `/cashbook` (dan mencatat **Tutup Kas Harian** pada `TO-BE`).
  4. Owner meninjau `/requests/review` dan pesanan jatuh tempo / belum lunas.
- **Expected Result**: Selisih kas = `Rp 0`; seluruh pengajuan penting diproses tepat waktu.
- **Failure Handling**: Jika terdapat selisih kas, periksa `/audit` dan riwayat pembayaran pada `/orders`; lakukan koreksi beralasan (jangan ubah manual tanpa catatan Audit).

## `SOP-OPS-002` — Pengecekan Kesehatan VPS, Database, Storage & Backup (Mingguan)
- **Responsible Role**: Administrator / Owner.
- **Procedure**:
  1. Cek ketersediaan HTTPS: `curl -fsSI https://idola-one.my.id/` (harus `200`).
  2. Cek RAM, Swap & Disk di `dandi-vps`: `free -h && df -h /` (target disk terpakai `< 80%`, RAM tersedia `> 1 GB`).
  3. Cek status container & Caddy: `docker ps && sudo systemctl is-active caddy`.
  4. Cek hasil backup terbaru: `ls -lh /srv/backups/` dan verifikasi ukuran dump tidak `0 byte`.
  5. Cek log auto-deploy & error: `tail -n 30 /srv/vps-stack/auto-deploy.log` dan `sudo journalctl -u caddy -p err -n 20`.
- **Escalation**: Jika disk `> 80%`, segera bersihkan Docker build cache lama (`docker builder prune -f`) dan periksa rotasi retensi backup/foto 90 hari.
