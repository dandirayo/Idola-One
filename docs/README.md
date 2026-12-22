---
title: Idola One — Master Documentation Hub (Start Here)
document_id: DOC-HUB-001
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./DOCUMENTATION_INDEX.md
  - ./MASTER_DEVELOPMENT_PLAN.md
  - ./IMPLEMENTATION_ROADMAP.md
  - ./PRODUCTION_READINESS.md
  - ./17-ai-context/ai-handoff.md
---

# Idola One — Pusat Dokumentasi Utama (START HERE)

> **Single Source of Truth** untuk seluruh pengetahuan bisnis, produk, arsitektur, keamanan, printing thermal, infrastruktur VPS mandiri, operasi, dan konteks pengembangan AI pada proyek **Idola One** (`dandirayo/Idola-One`).

Dokumen ini berfungsi sebagai pintu masuk utama (`START_HERE`) bagi Owner, Developer baru, DevOps/Admin, Karyawan, maupun AI Coding Agent.

---

## 1. Gambaran Singkat Proyek

- **Nama Proyek**: Idola One (`dandirayo/Idola-One`)
- **Domain Bisnis**: Laundry Management System & Multi-Business POS (Idola Laundry + Usaha Minuman)
- **Status Aktual (`AS-IS`, commit `b1b6984`)**: Aplikasi web SPA responsif (**36 halaman**, **28 suite unit/property test** Vitest) berjalan live sebagai pratinjau di **`https://idola-one.my.id`** (`dandi-vps`). Seluruh data operasional saat ini masih disimpan client-side di `localStorage` browser (`src/data/persist.ts`), **belum memiliki backend API, PostgreSQL aktif, autentikasi berpassword, maupun cetak langsung Bluetooth Thermal ESC/POS**.
- **Baseline Operasional (`LEGACY`)**: `dandirayo/LaundryApp` (commit `75bbb45`) — Flutter Android `2.1.15+31` + `admin_dashboard_web` + Supabase (35 tabel PostgreSQL, 32 fungsi/trigger/RPC, 2 Edge Functions, Bluetooth Classic ESC/POS `print_bluetooth_thermal`).
- **Target Produksi (`TO-BE`)**: Satu aplikasi web/PWA mobile-first yang menggantikan aplikasi Android dan dashboard lama sepenuhnya di **VPS self-hosted (`dandi-vps`, 2 vCPU / 4 GB RAM / 60 GB SSD)** dengan backend **Node.js + Fastify + TypeScript + PostgreSQL 16 mandiri** (tanpa langganan Supabase/cloud eksternal), serta jalur cetak thermal ESC/POS hybrid (RawBT / Thin Android Wrapper).

---

## 2. Jalur Membaca Berdasarkan Peran

### Untuk Business Owner (`dandirayo`)
1. [Business Overview](./01-business/business-overview.md) & [Business Model Canvas](./01-business/business-model-canvas.md)
2. [Business Requirements (BRD)](./01-business/business-requirements.md) & [Business Process](./01-business/business-process.md)
3. [Business Rules](./01-business/business-rules.md) & [Financial Model](./01-business/financial-model.md)
4. [Decision Log (Keputusan Terbuka)](./DECISION_LOG.md) & [Production Readiness](./PRODUCTION_READINESS.md)
5. [Master Development Plan](./MASTER_DEVELOPMENT_PLAN.md) & [Implementation Roadmap](./IMPLEMENTATION_ROADMAP.md)

### Untuk Developer (Baru / Lanjutan)
1. [AI Handoff / Ringkasan Cepat](./17-ai-context/ai-handoff.md) & [Project Context](./17-ai-context/project-context.md)
2. [Architecture Overview (AS-IS vs TO-BE)](./04-architecture/architecture-overview.md) & [HLD/LLD](./04-architecture/high-level-and-low-level-design.md)
3. [Local Development & Setup](./11-devops/local-development-and-setup.md)
4. [Frontend Overview](./05-frontend/frontend-overview.md) & [State & Components](./05-frontend/state-and-components.md)
5. [Backend Overview](./06-backend/backend-overview.md), [Database Overview](./07-database/database-overview.md), [API Overview](./08-api/api-overview.md)
6. [Printer & Golden Receipt Reference](./20-printing/golden-receipt-reference.md)
7. [Testing Strategy](./12-testing/testing-strategy-and-plan.md) & [Coding Standards](./16-governance/coding-and-doc-standards.md)

### Untuk DevOps / Administrator VPS
1. [Infrastructure Overview](./10-infrastructure/infrastructure-overview.md) & [VPS & Network Architecture](./10-infrastructure/vps-and-network-architecture.md)
2. [Deployment & Rollback Guide](./11-devops/deployment-and-rollback.md) & [CI/CD & Git Workflow](./11-devops/cicd-and-git-workflow.md)
3. [Environment Variables](./11-devops/environment-variables.md)
4. [Backup & Restore](./07-database/backup-and-restore.md) & [Incident Response & DR](./09-security/incident-response-and-dr.md)
5. [Operational SOP](./13-operations/operational-sop.md) & [Monitoring & Troubleshooting](./13-operations/monitoring-and-troubleshooting.md)

### Untuk Karyawan & Kasir
1. [Getting Started](./14-user-guides/getting-started.md)
2. [Panduan Karyawan & Kasir POS](./14-user-guides/employee-and-cashier-guide.md)
3. [Panduan Owner / Admin](./14-user-guides/owner-guide.md)
4. [FAQ Operasional](./14-user-guides/faq.md)

### Untuk AI Coding Agent (Codex / Antigravity / Claude)
1. **[WAJIB BACA PERTAMA] [AI Handoff](./17-ai-context/ai-handoff.md)**
2. [Project Context](./17-ai-context/project-context.md) & [Module Map](./17-ai-context/module-map.md)
3. [Critical Constraints](./17-ai-context/critical-constraints.md) & [Development Rules](./17-ai-context/development-rules.md)
4. [Progress Tracker](./PROGRESS_TRACKER.md) & [Regression Register](./REGRESSION_REGISTER.md)
5. [Decision Log](./DECISION_LOG.md)

---

## 3. Dokumen Kritis & Master Planning

| Dokumen | Fungsi Utama | Prioritas |
|---|---|---|
| [DOCUMENTATION_INDEX.md](./DOCUMENTATION_INDEX.md) | Indeks lengkap seluruh dokumen beserta status & ID | P0 |
| [MASTER_DEVELOPMENT_PLAN.md](./MASTER_DEVELOPMENT_PLAN.md) | Daftar seluruh task P0–P3 lengkap dengan acceptance criteria & rollback | P0 |
| [IMPLEMENTATION_ROADMAP.md](./IMPLEMENTATION_ROADMAP.md) | Peta jalan bertahap Phase A s.d. Phase I | P0 |
| [FEATURE_PARITY_MATRIX.md](./FEATURE_PARITY_MATRIX.md) | Matriks paritas fitur lengkap `LaundryApp` vs `Idola-One` | P0 |
| [REGRESSION_REGISTER.md](./REGRESSION_REGISTER.md) | Daftar penurunan fungsi/kualitas yang wajib ditutup sebelum go-live | P0 |
| [PRODUCTION_READINESS.md](./PRODUCTION_READINESS.md) | Penilaian kesiapan produksi 20 area, Definition of Done & Cutover | P0 |
| [DECISION_LOG.md](./DECISION_LOG.md) | Daftar keputusan Owner yang sudah disetujui & yang masih pending | P0 |
| [PROGRESS_TRACKER.md](./PROGRESS_TRACKER.md) | Pelacak progres sesi agar lintas sesi AI/developer tidak putus konteks | P0 |
| [DOCUMENTATION_AUDIT.md](./DOCUMENTATION_AUDIT.md) | Hasil audit Stage 1, Stage 2, dan Stage 2B | P1 |

---

## 4. Ringkasan Stack & Arsitektur

- **Frontend (`IMPLEMENTED`)**: React `19.3.1`, TypeScript `7.0.2` (strict), Vite `8.3.8`, React Router `8.5.1`, Tailwind CSS `4.3.5`, Lucide React `1.73.0`, Vitest `5.1.0`, Oxlint `1.93.0`.
- **Backend Target (`PLANNED` / `TO-BE`)**: Node.js 22 LTS + Fastify + TypeScript + PostgreSQL 16 (self-hosted di `dandi-vps`), Auth `argon2` + `HttpOnly` cookie, SSE (`LISTEN/NOTIFY`), local disk storage `/srv/storage/idola-one`.
- **Infrastruktur Aktif (`OWNER CONFIRMED` / `IMPLEMENTED`)**: `dandi-vps` (Ubuntu 24.04.5 LTS, 2 vCPU, 4 GB RAM, 60 GB disk, Swap 5.9 GiB), Caddy Auto-HTTPS (`https://idola-one.my.id`), UFW, Fail2ban, Unattended Upgrades, cron auto-pull 5 menit.

---

## 5. Known Blockers & Pending Decisions Ringkas

- **Critical Blockers Go-Live** (rincian di [PRODUCTION_READINESS.md](./PRODUCTION_READINESS.md)):
  1. Backend API + PostgreSQL + Auth/RBAC produksi belum dibangun.
  2. Koneksi langsung Bluetooth Classic Thermal Printer ESC/POS belum tersedia di web (butuh jalur RawBT atau Thin Android Wrapper + uji fisik printer).
  3. Migrasi & rekonsiliasi data produksi dari Supabase `LaundryApp` ke PostgreSQL `dandi-vps` belum dilakukan.
  4. Penyimpanan foto selfie absensi masih base64 di `localStorage`.
- **Pending Owner Decisions** (rincian lengkap di [DECISION_LOG.md](./DECISION_LOG.md)):
  - Aturan Minimum 3 kg (`LaundryApp` tolak `< 3 kg` vs `Idola-One` tambah baris `Minimal 3 kg`), jalur printer (RawBT vs Thin Wrapper + tipe printer toko), label status `ready` (`Siap Diambil` vs `Selesai`), visibilitas repo GitHub (`Public` vs `Private`), grace period absensi & retensi foto 90 hari, serta konfirmasi 4 aturan `06-ADMIN-CRUD.md`.

---

## 6. Navigasi Folder Dokumentasi

| Folder | Cakupan |
|---|---|
| `01-business/` | Gambaran bisnis, BMC, BRD, proses bisnis, aturan bisnis (`BR-xxx`), model finansial |
| `02-product/` | PRD, inventaris fitur, persona & user journey |
| `03-requirements/` | SRS (FR/NFR), Use Cases, Requirements Traceability Matrix |
| `04-architecture/` | C4 Model, HLD/LLD, AS-IS vs TO-BE, ADR (`decisions/`) |
| `05-frontend/` | Arsitektur React/Vite, State & Komponen, Design System, PWA |
| `06-backend/` | Rancangan API server, logika bisnis & validasi, integrasi eksternal |
| `07-database/` | Schema AS-IS/TO-BE, ERD Mermaid, Data Dictionary, Integritas, Backup & Restore |
| `08-api/` | Kontrak Data Layer AS-IS & Spesifikasi REST API TO-BE |
| `09-security/` | Policy, Arsitektur Keamanan, Auth/RBAC Matrix, Privasi, Secrets, Audit, IR & DR |
| `10-infrastructure/` | VPS `dandi-vps`, Jaringan/DNS/Caddy/SSL, Storage & Environment |
| `11-devops/` | Setup lokal, Deployment & Rollback, CI/CD & Git Workflow, Env Variables |
| `12-testing/` | Strategi testing, Test Plan, Katalog Test Cases & UAT |
| `13-operations/` | SOP harian, Monitoring & Troubleshooting, Maintenance & Continuity |
| `14-user-guides/` | Panduan Mulai, Owner/Admin, Karyawan/Kasir POS, FAQ |
| `15-diagrams/` | Koleksi diagram Mermaid (Arsitektur, Alur Bisnis, Sequence, State, Backup, CI/CD) |
| `16-governance/` | Coding & Doc Standards, Technical Debt & Risk Register, Dependencies, Changelog |
| `17-ai-context/` | Paket konteks lengkap untuk AI Coding Agent (`ai-handoff.md` dkk.) |
| `18-roadmap/` | Rancangan redesign khusus Absensi & Inventory (terhubung ke Roadmap utama) |
| `19-legacy-comparison/` | Perbandingan mendalam `LaundryApp` vs `Idola-One`, DB Mapping, Platform Gap, Retirement Plan |
| `20-printing/` | Spesifikasi ESC/POS Bluetooth, Kompatibilitas, Golden Receipt Reference, Uji Cetak |
| `99-archive/` | Arsip utuh 7 dokumen lama (`01-PRD.md` s.d. `07-GOOGLE-CONTACTS.md`) |

*Terakhir diperbarui: 2026-12-22 (Commit terverifikasi: `b1b6984`).*
