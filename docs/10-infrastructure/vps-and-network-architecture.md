---
title: VPS, Network, Domain, DNS, Reverse Proxy & SSL Architecture — Idola One
document_id: DOC-INF-002
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./infrastructure-overview.md
  - ../15-diagrams/architecture-and-deployment.md
  - ../11-devops/deployment-and-rollback.md
---

# VPS, Network, Domain, DNS, Reverse Proxy & SSL

## 1. Domain & DNS (`idola-one.my.id` — `IMPLEMENTED`)
- **Domain Resmi**: `idola-one.my.id` (Authoritative NS: `*.ns.helipod.io`).
- **DNS Records Aktif**:
  - `A` record `@` (`idola-one.my.id`) → IP publik `dandi-vps`.
  - `A` record `*` (wildcard, termasuk `www.idola-one.my.id`) → IP publik `dandi-vps`.
- **Kebijakan Multi-Domain**: `idola-one.my.id` dikhususkan untuk **Idola One** (`CONF-03`). Project lain akan memakai domain terpisah bila diaktifkan kembali nanti.

## 2. Reverse Proxy & SSL (`Caddy` — `IMPLEMENTED`)
- **Konfigurasi Aktif (`/etc/caddy/Caddyfile`)**:
  - `idola-one.my.id`: menyajikan `/var/www/idola-one` dengan `try_files {path} /index.html`, kompresi `zstd gzip`, header keamanan (`nosniff`, `SAMEORIGIN`, `Referrer-Policy`), dan blokir `403` untuk dotfiles (`/.git*`, `/.env*`).
  - `www.idola-one.my.id`: redirect permanen `301` ke `https://idola-one.my.id{uri}`.
- **Konfigurasi `TO-BE` (Saat Backend Phase B Aktif)**:
  - Tambahkan blok `handle /api/* { reverse_proxy 127.0.0.1:4000 }` di dalam site block `idola-one.my.id` sehingga frontend & API berada di **same-origin** (tanpa masalah CORS maupun third-party cookie!).
- **SSL/TLS**: Dikelola otomatis oleh Caddy via **Let's Encrypt** (ACME HTTP-01/TLS-ALPN-01) dengan perpanjangan otomatis sebelum kedaluwarsa.

## 3. Topologi Jaringan & Firewall
- **Layer 1 (Helipod Firewall)**: Hanya izinkan inbound TCP `22`, `80`, `443` (dan UDP `443`).
- **Layer 2 (Ubuntu UFW)**: `default deny incoming`, izinkan `22/tcp`, `80/tcp`, `443/tcp`, `443/udp`.
- **Layer 3 (Docker Internal)**: Network `mini_vps_net` mengisolasi `shared_postgres` (port `5432` tidak pernah dipublikasikan ke internet).
