---
title: Architecture Overview (AS-IS vs TO-BE & C4 Model) — Idola One
document_id: DOC-ARC-001
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./high-level-and-low-level-design.md
  - ./decisions/README.md
  - ../15-diagrams/architecture-and-deployment.md
  - ../10-infrastructure/vps-and-network-architecture.md
---

# Architecture Overview — Idola One

## 1. Perbandingan Arsitektur (`AS-IS` vs `LEGACY` vs `TO-BE`)

| Lapisan | `LEGACY` (`LaundryApp` `75bbb45`) | `AS-IS` (`Idola-One` `b1b6984`) | `TO-BE` (Target Produksi `dandi-vps`) |
|---|---|---|---|
| **Client** | Flutter Android APK (`2.1.15+31`) + `admin_dashboard_web` React | Unified React 19 SPA + PWA Manifest (`https://idola-one.my.id`) | Unified React 19 + PWA Service Worker + jalur cetak hybrid (RawBT / Thin Wrapper) |
| **Reverse Proxy** | Nginx container (khusus Admin Web) | **Caddy Auto-HTTPS** (`dandi-vps`, Let's Encrypt) | **Caddy Auto-HTTPS** (`/` static, `/api/*` → Fastify `:4000`) |
| **Backend / API** | Supabase PostgREST + 32 SQL RPC/Triggers + 2 Edge Functions | **Tidak ada** (client-only store) | **Node.js 22 + Fastify + TypeScript** (monolit modular, 1 container) |
| **Authentication** | Supabase Auth (`auth.users`) | Preview tanpa password (`localStorage`) | `argon2` password hash + `HttpOnly`/`SameSite=Lax` cookie session di PostgreSQL |
| **Database** | Supabase PostgreSQL (35 tabel) + Drift SQLite lokal | Browser `localStorage` (`idola-one:data:v1`, v2) | **PostgreSQL 16 Self-Hosted** (`shared_postgres` di `mini_vps_net`) |
| **File Storage** | Supabase Storage (`attendance-photos`) | Base64 data URL di `localStorage` | Disk VPS terproteksi (`/srv/storage/idola-one`) diakses via API terautentikasi |
| **Realtime & Push** | Supabase Realtime + Firebase Cloud Messaging (FCM) | In-memory client only | Server-Sent Events (`LISTEN/NOTIFY` PG) + Web Push (VAPID, Rp 0) |
| **Thermal Printing** | Native Bluetooth Classic (`print_bluetooth_thermal`, ESC/POS) | `window.print()` CSS browser | Engine `escpos.ts` + RawBT Intent / Thin Android Wrapper |

---

## 2. C4 Model — Ringkasan Level 1–3

- **Level 1 — System Context**: Aktor manusia (*Owner*, *Karyawan Laundry*, *Kasir POS*) berinteraksi dengan **Idola One** via HTTPS (`https://idola-one.my.id`); sistem terintegrasi secara opsional dengan **Google People API** (sinkron kontak), **WhatsApp (`wa.me`)** (pesan nota/siap diambil), dan **Printer Thermal Bluetooth 58/80 mm** (via bridge perangkat toko).
- **Level 2 — Container (`TO-BE`)**:
  1. **Web SPA / PWA** (Caddy static `/var/www/idola-one`)
  2. **Idola One API** (Docker container Fastify + TypeScript, `127.0.0.1:4000`)
  3. **PostgreSQL 16** (`shared_postgres`, internal `mini_vps_net`)
  4. **Local File Storage** (`/srv/storage/idola-one` mounted volume + daily backup)
- **Level 3 — Component (`AS-IS` Frontend)**:
  - `src/app/` (`router.tsx`, `AppShell.tsx`) — routing & layout shell per peran
  - `src/lib/` — domain pure functions (kalkulasi order, finance, payroll, points, pos, projects, shifts, receipt, access, contact-sync)
  - `src/data/` — state store (`store.ts`, `persist.ts`, `admin.ts`, `trash.ts`, `backup.ts`, `attendance.ts`, `payroll.ts`, `pos.ts`, `projects.ts`, `business.ts`) — **titik penggantian tunggal** saat beralih dari `localStorage` ke API client
  - `src/pages/` (36 halaman) & `src/components/` (18 komponen UI reusable)

Diagram Mermaid lengkap tersedia di [15-diagrams/architecture-and-deployment.md](../15-diagrams/architecture-and-deployment.md).

---

## 3. Technology Stack Aktual (`IMPLEMENTED`)

| Kategori | Teknologi | Versi (`package.json`) | Peran |
|---|---|---|---|
| UI Library | React & React DOM | `19.3.1` | Antarmuka SPA |
| Language | TypeScript (strict) | `7.0.2` | Type safety penuh |
| Build Tool | Vite | `8.3.8` | Dev server & bundler produksi |
| Routing | React Router | `8.5.1` | Client-side routing + `basename` support |
| Styling | Tailwind CSS (`@tailwindcss/vite`) | `4.3.5` | Utility styling + token di `src/index.css` |
| Icons | Lucide React | `1.73.0` | Ikon vektor terpetakan (`src/lib/icons.ts`) |
| Testing | Vitest | `5.1.0` | 28 suite unit & property-based test |
| Linting | Oxlint | `1.93.0` | Linter cepat di CI & lokal |
