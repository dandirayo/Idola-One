---
title: Preventive Maintenance, RCA & Business Continuity — Idola One
document_id: DOC-OPS-003
version: 1.0.0
status: In Review
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./operational-sop.md
  - ../09-security/incident-response-and-dr.md
---

# Preventive Maintenance, RCA & Business Continuity

## 1. Jadwal Preventive Maintenance
- **Otomatis Harian**: Backup `pg_dump` + arsip file (`02:00 WIB`), patch keamanan Ubuntu (`unattended-upgrades`), cek auto-pull (`*/5 * * * *`).
- **Mingguan**: Tinjau `free -h`, `df -h /`, log error Caddy/API, dan ukuran backup.
- **Bulanan**: Uji restore backup ke `idola_restore_test`, jalankan `npm audit --omit=dev`, dan verifikasi pembersihan retensi foto selfie 90 hari (`TO-BE`).
- **Tahunan**: Rotasi `SESSION_SECRET` & password DB, cek perpanjangan domain `idola-one.my.id` dan masa sewa `dandi-vps`.

## 2. Template Root Cause Analysis (RCA) Singkat
Setiap insiden SEV-1 atau SEV-2 wajib dicatat (di luar repo publik jika memuat data sensitif):
1. Tanggal, durasi downtime, dan modul terdampak.
2. Kronologi kejadian & akar penyebab (*5 Whys*).
3. Dampak pada data/kas (termasuk bukti rekonsiliasi pasca-pemulihan).
4. Tindakan perbaikan permanen & test regresi yang ditambahkan.

## 3. Business Continuity Plan (Saat Gangguan Toko)
- **Listrik / Internet Toko Mati**: Gunakan buku nota fisik cadangan; saat koneksi kembali, input transaksi secara berurutan dengan catatan waktu sebenarnya.
- **Printer Bluetooth Rusak**: Gunakan cadangan cetak PDF/WhatsApp (`wa.me`) kirim rincian nota ke pelanggan sampai printer pengganti terpasang.
- **VPS Down > 2 Jam**: Jalankan prosedur Disaster Recovery ke VPS baru menggunakan off-site backup (`09-security/incident-response-and-dr.md`).
