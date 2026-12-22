# Development 5 — Backup, Restore Drill & Disaster Recovery Plan

## 1. Strategi Backup 3-2-1 & Jadwal Usulan (Sections 36–38)

- **3 Salinan**: (1) Data aktif di VPS, (2) Backup lokal `/var/backups/idola-one`, (3) Backup off-site terenkripsi di Google Drive (`DEC-008`, `rclone` + enkripsi).
- **2 Media Berbeda**: Disk NVMe/SSD VPS + Cloud Storage terpisah (Google Drive / perangkat lokal Owner).
- **1 Lokasi Terpisah**: Di luar datacenter VPS (melindungi dari kerusakan/hilangnya VPS secara total).
- **Usulan Retensi (Belum Diaktifkan Auto-Delete di Produksi)**:
  - Harian (DB + Storage): 14 hari
  - Mingguan: 8 minggu
  - Bulanan: 12 bulan
  - Pre-deployment / Pre-migration: dipertahankan sampai rilis terverifikasi

## 2. Target RPO & RTO Usulan (Section 42)

| Komponen | RPO Usulan | RTO Usulan | Catatan Teknis |
|---|---|---|---|
| Database Utama (Transaksi & Pembayaran) | 24 jam (backup harian `pg_dump`) atau **15–60 menit** jika WAL archiving / dump per jam diaktifkan | 2–4 jam | **Tidak mengklaim RPO 15 menit** sebelum WAL archiving / dump berkala benar-benar aktif dan diuji |
| File Storage (Selfie & Bukti) | 24 jam | 4–8 jam | Sinkronisasi harian + retensi foto 90 hari (`DEC-005`) |

---

## 3. Hasil Nyata Local Backup & Restore Drill (Sections 39–41)

Dilaksanakan pada **2026-12-22** menggunakan [`scripts/backup-local.mjs`](../../../scripts/backup-local.mjs) dan [`scripts/restore-local.mjs`](../../../scripts/restore-local.mjs) pada direktori terisolasi dengan fixture sintetis (100 transaksi + 2 attachment JPEG).

- **Ukuran Fixture**: `18.103 bytes` (snapshot JSON) + 2 file JPEG sintetis
- **Waktu Backup**: **`61 ms`** (termasuk lockfile, disk check, SHA-256, `manifest.json`, atomic rename)
- **Waktu Restore + Rekonsiliasi**: **`8 ms`**
- **Verifikasi Integritas**: SHA-256 snapshot & `2/2` attachment **MATCH**
- **Uji Pengamanan Negatif**:
  - `APPLICATION_ENV=production` → **BLOCKED (exit code 3)**
  - Target direktori sudah ada → **BLOCKED (exit code 3)**
  - Snapshot dimodifikasi 1 baris (`TAMPERED`) → **REJECTED oleh SHA-256 (exit code 4)**

### Laporan Rekonsiliasi Data Pasca-Restore (Drill Lokal)

| Komponen | Sebelum Backup | Setelah Restore | Selisih | Status |
|---|---|---|---|---|
| Pelanggan | 40 | 40 | 0 | **MATCH** |
| Karyawan | 2 | 2 | 0 | **MATCH** |
| Jumlah Transaksi | 100 | 100 | 0 | **MATCH** |
| Jumlah Pembayaran | 64 | 64 | 0 | **MATCH** |
| Total Transaksi | Rp2.425.000 | Rp2.425.000 | Rp0 | **MATCH** |
| Total Pembayaran | Rp1.227.500 | Rp1.227.500 | Rp0 | **MATCH** |
| Total Piutang | Rp1.197.500 | Rp1.197.500 | Rp0 | **MATCH** |
| Saldo Kas | Rp1.227.500 | Rp1.227.500 | Rp0 | **MATCH** |
| Absensi | 12 | 12 | 0 | **MATCH** |
| Master Barang | 2 | 2 | 0 | **MATCH** |
| Inventory Movement | 15 | 15 | 0 | **MATCH** |
| Saldo Stok | 34,5 | 34,5 | 0 | **MATCH** |
| Approval / Pengajuan | 1 | 1 | 0 | **MATCH** |
| Attachment SHA-256 | 2 file | 2 file | 0 | **MATCH** |

> **Keterbatasan**: Drill dilakukan pada snapshot JSON + filesystem lokal. Restore drill PostgreSQL (`pg_dump`/`pg_restore`) di VPS staging akan dijalankan setelah Backend PostgreSQL aktif.

---

## 4. Disaster Recovery Plan — 17 Skenario (Section 43)

| # | Skenario | Prioritas | Pengamanan Data & Langkah Pemulihan Singkat | Rollback / Eskalasi |
|---|---|---|---|---|
| 1 | Aplikasi gagal setelah deployment | P0 | Jangan hapus volume data; cek log container/Caddy; kembalikan ke image/commit rilis sebelumnya | `git checkout <tag-lama>` & rebuild |
| 2 | Backend tidak dapat dijalankan | P0 | Cek `.env` (`validateAppEnv`), port konflik (`4100`), dan log systemd/Docker | Kembalikan rilis backend terakhir yang sehat |
| 3 | Database tidak dapat diakses | P0 | Cek status container `idola-one-db`, disk penuh, dan kredensial `idola_app` | Restart container DB (tanpa `down -v`) |
| 4 | Database korup / rusak | P0 | Hentikan write API; buat snapshot mentah kondisi rusak; restore backup terverifikasi ke DB baru | Verifikasi rekonsiliasi 0 selisih sebelum switch |
| 5 | File storage bermasalah | P1 | Cek mount & permission `/var/lib/idola-one/storage`; restore dari backup storage | Jangan hapus orphan file otomatis |
| 6 | Disk VPS penuh | P0 | Cek `df -h`; bersihkan **hanya** log lama / build cache — **JANGAN** hapus DB/backup/storage | Tambah disk / aktifkan log rotation |
| 7 | VPS tidak dapat diakses | P0 | Cek panel Helipod (console VNC/status jaringan/firewall) sebelum reboot | Eskalasi ke support provider bila host mati |
| 8 | VPS harus dibuat ulang | P0 | Provision Ubuntu 24.04 baru → pasang Caddy + Docker → restore DB & storage dari off-site Drive | Uji smoke test + rekonsiliasi sebelum arahkan DNS |
| 9 | SSL kedaluwarsa | P1 | Cek port 80/443 firewall & `systemctl status caddy`; reload Caddy untuk perbarui Let's Encrypt | Cek propagasi DNS A record `idola-one.my.id` |
| 10 | Domain bermasalah | P1 | Cek masa aktif domain & DNS A record di registrar | Perpanjang domain / perbaiki A record |
| 11 | Backup gagal | P1 | Cek log backup & sisa disk; pastikan backup valid sebelumnya tetap utuh | Jalankan backup manual setelah penyebab beres |
| 12 | Restore gagal | P0 | Cek integritas SHA-256; coba arsip backup 1 hari sebelumnya di target terisolasi | Jangan pernah menimpa DB aktif |
| 13 | Service worker / PWA stuck versi lama | P1 | Minta user tutup semua tab & refresh, atau unregister SW lewat DevTools/menu browser | Hindari cache HTML `index.html` di reverse proxy |
| 14 | Konfigurasi `.env` salah | P0 | Aplikasi gagal-aman (`validateAppEnv`); bandingkan dengan `.env.example` | Kembalikan `.env` dari salinan aman |
| 15 | Credential perlu dirotasi | P0 | Generate secret baru (`openssl rand -hex 32`), perbarui `.env` & password role DB, restart terkontrol | Simpan kunci baru di password manager Owner |
| 16 | Migrasi data gagal | P0 | Hentikan cutover; data `LaundryApp` lama tetap aktif & tidak tersentuh | Rollback ke `LaundryApp` sambil perbaiki script |
| 17 | Printer tidak berfungsi setelah update | P0 | Aktifkan rollback flag di `src/lib/printer.ts` atau gunakan RawBT/Browser Print fallback | Kembalikan ke rilis sebelumnya bila ESC/POS berubah |
