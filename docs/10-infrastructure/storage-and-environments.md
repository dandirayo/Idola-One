---
title: Storage Architecture & Environment Management — Idola One
document_id: DOC-INF-003
version: 1.0.0
status: In Review
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./infrastructure-overview.md
  - ../07-database/backup-and-restore.md
  - ../09-security/security-architecture.md
---

# Storage Architecture & Environment Management

## 1. Struktur Direktori di `dandi-vps` (`IMPLEMENTED` & `TO-BE`)

| Direktori | Fungsi | Status |
|---|---|---|
| `/srv/apps/Idola-One` | Clone Git repository `Idola-One` (terhubung symlink `~/github/Idola-One`) | `IMPLEMENTED` |
| `/var/www/idola-one` | Output build statis `dist/` yang dilayani Caddy (publik) | `IMPLEMENTED` |
| `/srv/vps-stack/` | Script deploy, bootstrap, backup, & konfigurasi stack (`chmod 600` untuk `.env*`) | `IMPLEMENTED` |
| `/srv/backups/` | Hasil backup harian `pg_dump` & arsip file (retensi 7 hari) | `IMPLEMENTED` |
| `/srv/storage/idola-one/` | Penyimpanan privat file upload (`attendance/YYYY/MM/*.webp`, `shop/logo.*`) — **di luar `/var/www/`** | `PLANNED` (Phase B/D) |

## 2. Manajemen Environment (`Development`, `Staging`, `Production`)

| Environment | Lokasi | Database | Tujuan |
|---|---|---|---|
| **Development** | Lokal developer / Termux (`npm run dev`, `:5173`) | Data contoh `localStorage` / PG lokal dev | Pengembangan fitur, lint, unit test (`vitest`) |
| **Staging (`TO-BE`)** | Database terpisah `idola_staging` + port/subdomain internal (atau VPN) di `dandi-vps` | Salinan data untuk uji migration & dry-run | **Wajib lulus uji migration & rekonsiliasi sebelum menyentuh produksi** |
| **Production** | `https://idola-one.my.id` di `dandi-vps` | `idola_one` di `shared_postgres` (`TO-BE`) | Operasional harian Owner & karyawan toko |
