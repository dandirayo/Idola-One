---
title: Backup, Recovery & Data Protection — Idola One
document_id: DOC-DB-005
version: 1.0.0
status: In Review
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./data-integrity-and-migration.md
  - ../09-security/incident-response-and-dr.md
  - ../13-operations/operational-sop.md
---

# Backup, Recovery & Data Protection — Idola One

## 1. Aset Data yang Wajib Dibackup

| Aset | Lokasi (`dandi-vps`) | Frekuensi | Retensi Lokal | Retensi Off-Site (`TO-BE`) |
|---|---|---|---|---|
| **Database PostgreSQL** (`idola_one`) | Container `shared_postgres` (`pg_dump -Fc` / `.sql.gz`) | Harian `02:00 WIB` + sebelum setiap deploy/migrasi | 7 hari (`/srv/backups/`) | 30 hari (terenkripsi via `rclone`) |
| **File Storage** (foto selfie < 90 hari, logo toko) | `/srv/storage/idola-one/` | Harian `02:00 WIB` (`tar.gz`) | 7 hari | 30 hari |
| **Konfigurasi Server** (Caddyfile, compose, env terenkripsi) | `/srv/vps-stack/` & `/etc/caddy/Caddyfile` | Setiap perubahan + mingguan | 4 versi | Disimpan privat oleh Owner (tidak di Git publik) |
| **Backup Mandiri UI Owner (`AS-IS`)** | Menu `/backup` (`src/data/backup.ts`) | On-demand (JSON & CSV pelanggan/layanan/pesanan/kas) | Perangkat Owner | Perangkat Owner |

## 2. Target Pemulihan (`PROPOSED` — Belum Diuji di Produksi `Idola-One`)
- **RPO (Recovery Point Objective)**: Maksimal **24 jam** (backup harian `02:00 WIB`; dapat diperketat menjadi 6 jam saat transaksi ramai).
- **RTO (Recovery Time Objective)**: Maksimal **2 jam** (restore dump SQL + file storage pada VPS baru atau existing).
- **Status Verifikasi**: Script `/srv/vps-stack/scripts/backup-daily.sh` telah teruji berjalan di `dandi-vps` pada 21 Des 2026, **tetapi uji restore khusus database produksi `Idola-One` berstatus `NOT RUN`** (wajib diuji sebelum go-live!).

## 3. Prosedur Uji Restore Berkala (`SOP-BCK-01`)
1. Minimal **1× per bulan** (dan wajib 1× sebelum go-live), ambil file `postgres_idola.sql.gz` terbaru dari `/srv/backups/`.
2. Restore ke database sementara `idola_restore_test` di `shared_postgres`.
3. Jalankan checklist rekonsiliasi di bawah dan pastikan jumlah baris & saldo identik.
4. Hapus `idola_restore_test` dan catat tanggal + hasil uji di log pemeliharaan.

## 4. Checklist Validasi & Rekonsiliasi Data (Sebelum & Sesudah Migrasi / Restore)

*Gunakan snapshot waktu yang identik (saat toko tutup / write freeze). Jangan isi angka fiktif.*

| # | Area Data | Sumber (Before) | Target (After) | Selisih | Status |
|---:|---|---|---|---|---|
| 1 | Jumlah pelanggan (aktif & nonaktif) | `[TBD]` | `[TBD]` | `0` | `NOT RUN` |
| 2 | Jumlah akun pengguna & karyawan | `[TBD]` | `[TBD]` | `0` | `NOT RUN` |
| 3 | Jumlah pesanan & detail item pesanan | `[TBD]` | `[TBD]` | `0` | `NOT RUN` |
| 4 | Total nilai tagihan pesanan (`SUM(total)`) | `[TBD]` | `[TBD]` | `0` | `NOT RUN` |
| 5 | Jumlah & total pembayaran (`SUM(amount)`) | `[TBD]` | `[TBD]` | `0` | `NOT RUN` |
| 6 | Total piutang (`SUM(total - paid)`) | `[TBD]` | `[TBD]` | `0` | `NOT RUN` |
| 7 | Total kas masuk, kas keluar & saldo akhir per metode | `[TBD]` | `[TBD]` | `0` | `NOT RUN` |
| 8 | Jumlah item & total kuantitas inventory | `[TBD]` | `[TBD]` | `0` | `NOT RUN` |
| 9 | Jumlah catatan absensi, shift & payroll | `[TBD]` | `[TBD]` | `0` | `NOT RUN` |
| 10 | Jumlah proyek B2B, batch & pembayarannya | `[TBD]` | `[TBD]` | `0` | `NOT RUN` |
| 11 | Jumlah transaksi POS & saldo poin pelanggan | `[TBD]` | `[TBD]` | `0` | `NOT RUN` |
| 12 | Jumlah file foto/lampiran terbaca tanpa broken link | `[TBD]` | `[TBD]` | `0` | `NOT RUN` |
| 13 | Cek integritas: `0` orphan FK & `0` duplikat `order_number` | `0` | `0` | `0` | `NOT RUN` |
