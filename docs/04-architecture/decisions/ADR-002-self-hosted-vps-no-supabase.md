---
title: ADR-002 — Self-Hosted VPS & PostgreSQL Mandiri Tanpa Supabase Cloud
document_id: DOC-ADR-002
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-11-16
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./README.md
  - ../../06-backend/backend-overview.md
  - ../../10-infrastructure/vps-and-network-architecture.md
---

# ADR-002: Self-Hosted VPS & PostgreSQL Mandiri Tanpa Supabase Cloud

- **ADR ID**: `ADR-002`
- **Date**: `2026-11-16` (Diperbarui `2026-12-22` dengan kesiapan `dandi-vps` & domain `idola-one.my.id`)
- **Status**: `Accepted` (`OWNER CONFIRMED`)

## Context & Problem
Aplikasi lama (`LaundryApp`) bergantung pada layanan cloud Supabase (Database, Auth, PostgREST, Realtime, Storage, 2 Edge Functions). Owner menetapkan kebijakan **tidak berlangganan layanan SaaS/Supabase eksternal** dan mengandalkan sepenuhnya VPS pribadi (**`dandi-vps`**, 2 vCPU, 4 GB RAM, 60 GB disk) serta domain **`idola-one.my.id`**.

## Options Considered
1. **Opsi A (Disarankan)**: Backend API mandiri **Node.js + Fastify + TypeScript** + **PostgreSQL 16** + local storage di `dandi-vps` (~150–250 MB RAM total).
2. **Opsi B**: Full Self-Hosted Supabase Docker stack di `dandi-vps` (belasan container, butuh 2.5–4 GB RAM sendiri — rawan OOM pada VPS 4 GB RAM).

## Decision & Rationale
Memilih **Opsi A** (Fastify + TypeScript + PostgreSQL 16) karena sangat ringan di VPS 4 GB RAM, satu bahasa (TypeScript) dengan frontend, mudah dibackup, dan tetap dapat mempertahankan seluruh tabel, constraint, serta fungsi SQL bisnis inti dari skema PostgreSQL `LaundryApp`.

## Consequences
- Autentikasi (`argon2` + `HttpOnly` cookie), RBAC per `shop_id`/`business_id`, upload foto absensi, dan 2 fungsi akun karyawan harus dibangun di Fastify API dengan pengujian keamanan ketat.
- Data produksi lama di Supabase **tidak boleh dihapus** sebelum migrasi, uji restore, dan rekonsiliasi 0 selisih selesai dilakukan.
