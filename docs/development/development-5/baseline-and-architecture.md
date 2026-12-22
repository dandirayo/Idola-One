# Development 5 — Baseline, Arsitektur Target & Audit Independensi Supabase

## 1. Inventaris Arsitektur Aktual vs Target (Section 7)

| Komponen | Teknologi Aktual (`Idola-One`) | Versi | Fungsi | Target Self-Hosted VPS | Keputusan |
|---|---|---|---|---|---|
| **Frontend / PWA** | React + React Router + Vite + Tailwind CSS | 19.3.1 / 8.5.1 / 8.3.8 / 4.3.5 | UI operasional SPA/PWA + code-splitting (`260 kB`) | Tetap SPA/PWA dilayani Caddy / Nginx container | **KEEP** |
| **Backend / API** | Belum ada server (mode pratinjau `localStorage`) | — | Penyimpanan & aturan bisnis lokal | Fastify + TypeScript di `127.0.0.1:4100` | **ADD (Backend Phase B)** |
| **Database** | Browser `localStorage` (`idola-one:data:v1`, v2) | — | Persistensi lokal pratinjau | Self-hosted **PostgreSQL 16** (`postgres:16-alpine`, internal network) | **MIGRATE LATER** |
| **Authentication** | Preview persona selector (`src/lib/auth.tsx`) | — | Simulasi sesi Owner/Karyawan | Self-hosted `argon2id` + `HttpOnly` cookie session | **REPLACE LATER** |
| **Storage** | Data URL base64 di `localStorage` | — | Foto selfie absensi | Private filesystem `/var/lib/idola-one/storage` + endpoint berotorisasi | **REPLACE LATER** |
| **Realtime** | Tidak digunakan | — | — | Polling ringan / SSE bila dibutuhkan nanti | **NOT REQUIRED** |
| **Background Job** | Tidak digunakan | — | — | Cron/systemd timer (backup harian, cleanup foto 90 hari `DEC-005`) | **IMPROVE** |
| **Printer** | `src/lib/escpos.ts` + `src/lib/printer.ts` (4 transport) | Dev 2 | Cetak thermal ESC/POS persis `LaundryApp` | Dipertahankan 100% tanpa perubahan | **KEEP** |
| **Logging & Audit** | `src/lib/security.ts` (redaksi rahasia) + `audit[]` | Dev 5 | Structured logging & jejak audit bisnis | JSON log terotasi (`/var/log/idola-one/`) + tabel `audit_logs` | **IMPROVE** |
| **Backup** | `src/data/backup.ts` + `scripts/backup-local.mjs` | Dev 5 | Snapshot JSON + SHA-256 + rekonsiliasi | `pg_dump` + rsync storage + off-site terenkripsi Google Drive (`DEC-008`) | **IMPROVE** |
| **Reverse Proxy & SSL** | Caddy Auto-HTTPS (`idola-one.my.id`) | Aktif di VPS | TLS otomatis & isolasi virtual host | Template per-project [`infra/Caddyfile.idola-one.template`](../../../infra/Caddyfile.idola-one.template) | **KEEP & ISOLATE** |
| **CI Quality Check** | GitHub Actions `.github/workflows/ci.yml` | Node 24 | Lint, 35 test suite, build, advisory audit | Pertahankan terpisah dari deployment produksi | **KEEP** |

---

## 2. Audit Ketergantungan Supabase (Section 8)

Pemeriksaan source code (`src/`, `package.json`, `vite.config.ts`, `index.html`) membuktikan **0 referensi SDK/koneksi Supabase** di repository `Idola-One`. Seluruh ketergantungan Supabase **hanya berada di aplikasi lama `LaundryApp`**.

| Dependency | Lokasi | Masih Digunakan di `Idola-One`? | Target Pengganti | Status |
|---|---|---|---|---|
| Supabase JS/Flutter SDK | Hanya `LaundryApp` | **Tidak (0 referensi di `Idola-One`)** | REST API Backend Fastify | **INDEPENDENT (Code)** |
| Managed PostgreSQL (Supabase) | Data produksi lama `LaundryApp` | **Tidak di `Idola-One`** (masih sumber data lama) | PostgreSQL 16 di `dandi-vps` | **MIGRATE LATER (Dev 7)** |
| Supabase Auth | Hanya `LaundryApp` | **Tidak** | Auth backend `argon2id` + cookie | **READY TO BUILD** |
| Supabase Storage | Hanya `LaundryApp` | **Tidak** | `/var/lib/idola-one/storage` (privat) | **READY TO BUILD** |
| Edge Functions / RLS | Hanya `LaundryApp` | **Tidak** | Middleware RBAC + PostgreSQL role separation | **READY TO BUILD** |

> **Jawaban Eksplisit**: `Idola-One` **sudah 100% bebas SDK Supabase**, namun Supabase lama milik `LaundryApp` **BELUM boleh dihentikan** sampai Backend PostgreSQL dibangun, uji migrasi data (`dry-run`) lulus rekonsiliasi, UAT fisik printer selesai, dan Owner menyetujui cutover (Development 7).

---

## 3. Diagram Arsitektur Target Self-Hosted VPS (Section 29)

```mermaid
flowchart LR
  User["HP / Tablet / Desktop (PWA + RawBT Printer)"] -->|HTTPS 443| Caddy["Caddy Reverse Proxy (Auto-HTTPS, Per-Project VHost)"]
  Caddy -->|/ & /assets| Web["idola-one-web (Nginx Non-Root :4180)"]
  Caddy -->|/api/*| API["idola-one-api (Fastify :4100 — Phase B)"]
  API -->|Internal Network Only| DB["PostgreSQL 16 (idola_app role)"]
  API -->|Private FS| Storage["/var/lib/idola-one/storage"]
  Cron["Backup Timer (idola_backup role)"] --> DB
  Cron --> Storage
  Cron -->|SHA-256 + Manifest| LocalBkp["/var/backups/idola-one"]
  LocalBkp -->|Encrypted rclone DEC-008| Offsite["Google Drive Off-Site"]
```

---

## 4. Matriks Software & Resource Planning VPS (`dandi-vps`) (Sections 30–32)

### Software Matrix
| Tool | Wajib/Opsional | Versi Rekomendasi | Alasan | Resource |
|---|---|---|---|---|
| Ubuntu LTS | Wajib | 24.04 LTS | Sudah terpasang di `dandi-vps`, dukungan jangka panjang | ~200 MB RAM |
| Caddy | Wajib | v2.8+ | Sudah aktif dengan Auto-HTTPS untuk `idola-one.my.id` | ~30 MB RAM |
| Docker Engine + Compose | Wajib (direkomendasikan) | Docker 27+ / Compose v2 | Isolasi antar-project, port/volume tidak bentrok | ~80 MB RAM |
| PostgreSQL | Wajib | `postgres:16-alpine` | ACID, `SELECT ... FOR UPDATE`, `pg_dump`/`pg_restore` | 256–512 MB RAM |
| Node.js | Wajib | 24 LTS (`node:24-alpine`) | Cocok dengan CI & build Vite/backend | 128–256 MB RAM |
| UFW + Fail2ban | Wajib | Bawaan Ubuntu | Hanya buka port 22, 80, 443; database tidak terbuka ke publik | ~20 MB RAM |
| `rclone` + `gpg`/`age` | Opsional (Disetujui `DEC-008`) | Terbaru stabil | Off-site backup terenkripsi ke Google Drive tanpa biaya langganan | ~30 MB saat jalan |

### Resource Planning (Memperhitungkan Project Lain di `dandi-vps`: 2 vCPU, 4 GB RAM, 60 GB Disk)
| Resource | Minimum (Idola One Saja) | Recommended (`dandi-vps` Aktual + Project Lain) | Growth (>5 Outlet / Volume Tinggi) |
|---|---|---|---|
| **vCPU** | 1 vCPU | **2 vCPU** (limit Idola One: 1.25 vCPU) | 4 vCPU |
| **RAM** | 1 GB | **4 GB** (alokasi Idola One: ~768 MB; sisa ~3 GB untuk OS & web lain) | 8 GB |
| **SSD/NVMe** | 20 GB | **60 GB** (alokasi Idola One: 15–20 GB) | 120 GB |
| **Database Storage** | 2 GB | 5 GB (cukup untuk ratusan ribu transaksi) | 20 GB |
| **File Storage (Selfie 90 hari)** | 2 GB | 5 GB (`<= 150 KB` per foto, rotasi 90 hari `DEC-005`) | 20 GB |
| **Local Backup Storage** | 4 GB | 10 GB (retensi 14 hari lokal + off-site Drive) | 30 GB |

### Struktur Direktori Target Linux (Belum Dibuat di VPS Aktif)
- `/opt/idola-one/{app,config,deployment}` — kode, konfigurasi `.env` (`chmod 600`), template compose
- `/var/lib/idola-one/{database,storage}` — data persisten (terpisah dari folder release)
- `/var/log/idola-one/{application,backup}` — log terotasi
- `/var/backups/idola-one/{database,storage,manifests}` — backup lokal privat (`chmod 700`)
