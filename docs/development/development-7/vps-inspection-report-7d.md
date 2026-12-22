# Development 7D — Laporan Inspeksi Read-Only VPS (`dandi-vps`)

**Tanggal Inspeksi**: 2026-12-22
**Target**: `dandi-vps` (`Ubuntu 24.04.5 LTS`, x86_64)
**Mode**: **100% READ-ONLY** (0 perubahan file, 0 instalasi, 0 restart service, 0 perubahan firewall/DNS/SSL/Docker)

---

## 1. Hasil Pemeriksaan Aktual VPS (Section 32)

| Komponen | Kondisi Aktual `dandi-vps` | Kebutuhan Idola One | Gap | Risiko Konflik |
|---|---|---|---|---|
| **Operating System** | Ubuntu 24.04.5 LTS (`6.8.0-138-generic x86_64`) | Ubuntu 24.04 LTS | **Tidak ada** | Nihil |
| **CPU & RAM** | 2 vCPU, 3,6 GiB RAM (**2,8 GiB tersedia**), Swap 5,9 GiB (35 MiB terpakai) | `<= 1,25 vCPU`, `<= 768 MB RAM` | **Tidak ada** (sangat lega) | Rendah |
| **Disk / Storage** | 59 GB total, 21 GB terpakai (`37%`), **36 GB kosong** | 15–20 GB (DB + foto 90 hari + backup 14 hari) | **Tidak ada** | Rendah |
| **Docker & Compose** | Docker `29.10.2` + Docker Compose `v5.8.1` (`active`), image `postgres:16-alpine` sudah tersedia di lokal VPS | Docker Engine + Compose v2 + `postgres:16-alpine` | **Tidak ada** | Nihil (nama container/volume/network `idola-one` unik) |
| **Reverse Proxy & SSL** | Caddy `v2.11.9` (`active`), melayani `idola-one.my.id` & `www.idola-one.my.id` pada port 80/443 | Isolasi vhost + staging `staging.idola-one.my.id` | Tambah blok staging & security headers saat disetujui | Rendah |
| **Firewall & Security** | `ufw: active`, `fail2ban: active`; port publik hanya `22`, `80`, `443` (0 port DB terbuka!) | Minimal exposure (22/80/443 saja) | **Tidak ada** | Nihil |
| **Runtime & Git** | Node.js `v22.24.0`, `npm 10.9.9`, Git `2.43.0` | Node 22/24 + Git | **Tidak ada** (build di Docker memakai `node:24-alpine`) | Nihil |
| **Off-Site Backup Tool** | `rclone` belum terpasang | `rclone` + enkripsi Google Drive (`DEC-008`) | **Perlu install `rclone`** saat provisioning | Nihil |
| **Direktori Terisolasi** | `/opt/idola-one`, `/var/lib/idola-one`, `/var/backups/idola-one`, `/var/log/idola-one` belum dibuat | Struktur direktori terpisah dari `/srv/apps/*` & project lain | **Perlu dibuat** saat provisioning | Nihil |
| **Project Lain di VPS** | 10 container project lain (`occasio`, `peduli-donasi`, `quizzy`, `topalumni`, `portfolio`, `shared_postgres`, `shared_mariadb`) berstatus `Exited` (dipause) dengan 7 volume utuh | Jangan menyentuh/menghapus container atau volume project lain | **Tidak ada** | Nihil bila memakai stack terpisah `idola-one` |

---

## 2. Usulan Perubahan untuk Tahap Provisioning Berikutnya (Menunggu Persetujuan)

1. **Buat direktori terisolasi Idola One** (`/opt/idola-one/{config,deployment}`, `/var/lib/idola-one/{database,storage}`, `/var/log/idola-one`, `/var/backups/idola-one`) dengan izin ketat (`chmod 700` untuk backup & `600` untuk `.env`).
2. **Pasang `rclone`** untuk persiapan off-site backup terenkripsi ke Google Drive (`DEC-008`).
3. **Siapkan Staging (`staging.idola-one.my.id`)** memakai Docker Compose terisolasi (`idola-one-web` di `127.0.0.1:4180` + `idola-one-db` `postgres:16-alpine` di network internal `idola_one_internal`) tanpa menyentuh `idola-one.my.id` maupun container/volume project lain.
4. **Commit & Push perubahan Dev 4–7D** ke `main` agar CI GitHub Actions juga memverifikasi `tsc -b` pada runner Linux x86_64.

> **Status**: Berhenti di **APPROVAL GATE 2 (Pra-Provisioning)**. Menunggu persetujuan eksplisit Owner sebelum menjalankan perubahan apa pun di `dandi-vps`.
