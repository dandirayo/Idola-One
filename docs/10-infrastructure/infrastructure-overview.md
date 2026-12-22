---
title: Infrastructure Overview & Capacity Planning — Idola One
document_id: DOC-INF-001
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./vps-and-network-architecture.md
  - ./storage-and-environments.md
  - ../01-business/financial-model.md
---

# Infrastructure Overview & Capacity Planning (`dandi-vps`)

## 1. Spesifikasi Server Aktual (`OWNER CONFIRMED` & Terverifikasi Runtime 2026-12-22)
- **Nama Server**: `dandi-vps` (Provider: Helipod)
- **OS**: Ubuntu `24.04.5 LTS` (Noble Numbat)
- **CPU**: `2 vCPU`
- **RAM**: `4 GB` (terdeteksi kernel `3.6 GiB`) + **Swap `5.9 GiB`** aktif
- **Disk**: `60 GB SSD` (`59 GiB` usable; terpakai `21 GiB`, kosong `36 GiB` saat fokus Idola One)
- **Pemakaian RAM Saat Ini (Fokus Idola One Static + Caddy)**: `~881 MiB / 3.6 GiB` (**`2.7 GiB` tersedia**)

## 2. Matriks Kebutuhan Komponen Infrastruktur

| Component | Technology | Purpose | Current State (`AS-IS`) | Target State (`TO-BE`) | Required / Optional |
|---|---|---|---|---|---|
| Linux Server | Ubuntu 24.04 LTS | Host utama self-hosted | `IMPLEMENTED` | Pertahankan + `unattended-upgrades` | **Required** |
| Reverse Proxy & SSL | Caddy `v2.11` | HTTPS otomatis Let's Encrypt & static serving | `IMPLEMENTED` (`idola-one.my.id`) | Tambah `reverse_proxy /api/*` | **Required** |
| Container Runtime | Docker `29.10` + Compose v2 | Isolasi API & PostgreSQL | `IMPLEMENTED` (`mini_vps_net`) | Jalankan `idola_api` + `shared_postgres` | **Required** |
| App Runtime | Node.js `22 LTS` | Build frontend & runtime Fastify API | `IMPLEMENTED` (host) | Container `node:22-alpine` untuk API | **Required** |
| Database | PostgreSQL `16-alpine` | Penyimpanan transaksional tunggal | Terpasang (stopped sementara) | Aktif di `mini_vps_net` khusus `idola_one` | **Required** |
| Local File Storage | Disk SSD `/srv/storage/idola-one` | Foto selfie (retensi 90 hari) & logo | Belum dibuat | Volume terproteksi + backup harian | **Required** |
| Backup Scheduler | Cron (`02:00 WIB`) | `pg_dump` + arsip storage lokal | `IMPLEMENTED` (lokal) | Tambah `rclone` off-site terenkripsi | **Required** |
| Firewall & IPS | UFW + Fail2ban + Helipod FW | Hanya port `22`, `80`, `443` | `IMPLEMENTED` | Pertahankan | **Required** |
| Redis / Object Storage (MinIO) / SMTP | — | — | Tidak dipakai | **Tidak diperlukan** untuk skala saat ini (sesi di PG, file di disk lokal, reset pass via Owner) | Optional (tidak disarankan v1) |

## 3. Capacity Planning & Estimasi Pertumbuhan (Asumsi 1–3 Outlet)
- **Estimasi RAM Produksi Full (`TO-BE`)**: Ubuntu + Caddy (`~600 MB`) + PostgreSQL 16 (`~150 MB`) + Fastify API (`~120 MB`) = **`~900 MB – 1.1 GB`** dari `3.6 GB` RAM (**headroom > 2.4 GB**).
- **Estimasi Pertumbuhan Disk per Tahun**:
  - Database PostgreSQL (~300 pesanan/bulan × 12 = 3.600 pesanan/tahun): `< 50 MB / tahun`.
  - Foto Selfie Absensi (asumsi 5 karyawan × 2 foto/hari × 150 KB × retensi 90 hari): `~135 MB` stabil (tidak tumbuh tak terbatas karena retensi 90 hari!).
  - Backup 7 hari lokal: `< 500 MB`.
  - **Kesimpulan**: Disk `60 GB` (sisa `36 GB`) dan RAM `4 GB` sangat mencukupi untuk **> 5 tahun** operasional tanpa upgrade server.
