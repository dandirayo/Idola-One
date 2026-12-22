---
title: Architecture, Network & Deployment Diagrams — Idola One
document_id: DOC-DIA-001
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ../04-architecture/architecture-overview.md
  - ../10-infrastructure/vps-and-network-architecture.md
---

# Architecture, Network & Deployment Diagrams

## 1. Current Architecture (`AS-IS` — Commit `b1b6984`)
- **Tujuan**: Menunjukkan kondisi aktual produksi saat ini di `https://idola-one.my.id` tanpa backend/database.
- **Referensi**: `src/data/store.ts`, `src/data/persist.ts`, `/etc/caddy/Caddyfile` di `dandi-vps`.

```mermaid
flowchart TD
    User["Owner / Karyawan (Browser HP & Laptop)"] -->|HTTPS :443| Caddy["Caddy Auto-HTTPS (dandi-vps)"]
    Caddy --> Static["Static SPA /var/www/idola-one"]
    User <--> Local["Browser localStorage (idola-one:data:v1)"]
    User -. Opsional OAuth .-> Google["Google People API"]
    User -. Deep Link .-> WA["WhatsApp (wa.me)"]
    User -. window.print .-> Print["Browser Print Dialog (PDF/OS)"]
```

---

## 2. Target Architecture & System Context (`TO-BE` — Self-Hosted `dandi-vps`)
- **Tujuan**: Menunjukkan arsitektur target produksi penuh tanpa langganan Supabase/cloud DB eksternal.
- **Referensi**: `ADR-002`, `06-backend/backend-overview.md`, `20-printing/printer-architecture-and-compatibility.md`.

```mermaid
flowchart TD
    Owner["Owner (Laptop / HP)"] -->|HTTPS :443| Caddy["Caddy Reverse Proxy + Let's Encrypt"]
    Staff["Karyawan Laundry / Kasir POS (HP Android)"] -->|HTTPS :443| Caddy
    Staff -->|"ESC/POS Hybrid (RawBT / Thin Wrapper)"| BT["Printer Thermal Bluetooth 58/80 mm"]

    subgraph VPS ["dandi-vps (Ubuntu 24.04 | 2 vCPU | 4 GB RAM | 60 GB SSD)"]
        Caddy -->|"/"| WWW["Static Web / PWA (/var/www/idola-one)"]
        Caddy -->|"/api/v1/*"| API["idola_api (Node 22 + Fastify + TS :4000)"]
        subgraph Net ["Docker Network: mini_vps_net (Internal Only)"]
            API --> PG[("shared_postgres (PostgreSQL 16)")]
        end
        API --> Disk["Local Storage (/srv/storage/idola-one)"]
        Cron["Cron 02:00 WIB (pg_dump + tar)"] --> Bck["/srv/backups/"]
    end

    Bck -. "rclone terenkripsi (TO-BE)" .-> Offsite["Off-Site Backup (Google Drive / Lokal Owner)"]
    Staff -. Opsional .-> WA["WhatsApp (wa.me)"]
    Owner -. Opsional OAuth .-> Google["Google People API"]
```

---

## 3. Component Diagram Frontend (`AS-IS` — `IMPLEMENTED`)
- **Tujuan**: Menjelaskan pemisahan lapisan `pages` → `components` → `data` → `lib` agar migrasi ke backend tidak mengubah UI.

```mermaid
flowchart LR
    Router["src/app/router.tsx (33 Routes)"] --> Shell["src/app/AppShell.tsx"]
    Shell --> Pages["src/pages/* (36 Halaman)"]
    Pages --> Comp["src/components/* (18 Komponen)"]
    Pages --> Auth["src/lib/auth.tsx & access.ts"]
    Pages --> Store["src/data/store.ts & domain stores"]
    Store --> Lib["src/lib/* (Pure Business Logic)"]
    Store --> Persist["src/data/persist.ts (AS-IS localStorage)"]
    Store -. "Phase B Replacement" .-> ApiClient["API Client + TanStack Query (TO-BE)"]
```

---

## 4. Network Topology & Security Boundary (`TO-BE`)
- **Tujuan**: Memastikan hanya port `22`, `80`, `443` yang terbuka ke publik; API & PostgreSQL terisolasi penuh.

```mermaid
flowchart LR
    Internet["Publik / Internet"] -->|"TCP 80, 443 (UFW + Helipod FW)"| Caddy["Caddy (:80/:443)"]
    Admin["Termux / Admin SSH"] -->|"TCP 22 (SSH Key + Fail2ban)"| SSHD["OpenSSH"]
    Caddy -->|"127.0.0.1:4000"| API["Fastify API"]
    API -->|"Docker internal mini_vps_net:5432"| PG[("PostgreSQL 16 (No Public Port)")]
```
