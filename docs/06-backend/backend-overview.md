---
title: Backend Overview & Target Architecture — Idola One
document_id: DOC-BE-001
version: 1.0.0
status: In Review
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./business-logic-and-validation.md
  - ./external-integrations.md
  - ../04-architecture/decisions/ADR-002-self-hosted-vps-no-supabase.md
  - ../08-api/api-overview.md
---

# Backend Overview — Idola One

## 1. Kondisi Aktual (`AS-IS`) vs Legacy (`LEGACY`)
- **`AS-IS` (`Idola-One` `b1b6984`)**: **Belum ada backend** di dalam repository. Seluruh operasi berjalan di browser melalui `src/data/store.ts` dan `src/data/persist.ts` (`localStorage`).
- **`LEGACY` (`LaundryApp` `75bbb45`)**: Menggunakan Supabase Cloud (PostgREST, 32 fungsi/trigger PL/pgSQL, RLS, Auth, Realtime, Storage, dan 2 Deno Edge Functions `create-employee-user` & `join-employee-user`).

## 2. Rancangan Target Backend (`TO-BE` — Monolit Modular di `dandi-vps`)
Sesuai `ADR-002`, backend baru dibangun sebagai **1 layanan Node.js 22 + Fastify + TypeScript** di Docker (`idola_api`, `127.0.0.1:4000`, `mini_vps_net`), terhubung langsung ke **`shared_postgres` (PostgreSQL 16)** — tanpa Supabase dan tanpa microservices.

### Struktur Modul Layanan (`TO-BE` — `PLANNED`)
```text
backend/ (rencana Phase B)
├── src/
│   ├── app.ts                 # Bootstrap Fastify, helmet, CORS, cookie, rate-limit, error handler
│   ├── db/                    # Pool PostgreSQL (pg / Kysely) + helper transaksi ACID & audit actor
│   ├── middleware/            # requireAuth, requireRole, requireBusinessAccess, idempotencyKey
│   ├── modules/
│   │   ├── auth/              # login (argon2), logout, me, change-password, create/toggle employee user
│   │   ├── businesses/        # shops, shop_settings, businesses, business_members
│   │   ├── customers/         # CRUD pelanggan, poin, riwayat
│   │   ├── services/          # katalog layanan & kategori
│   │   ├── orders/            # create/update/kilo-edit/status/delete (memanggil SQL transaction)
│   │   ├── payments-cash/     # record payment, correction, cashbook, manual cash, cash_closings
│   │   ├── inventory/         # redesign ledger (PURCHASE/USAGE/WASTE/OPNAME/REVERSAL + FOR UPDATE)
│   │   ├── hr-attendance/     # employees, shifts, redesign attendance + upload/serve selfie terproteksi
│   │   ├── requests-payroll/  # pengajuan terstruktur, gaji mingguan, insentif item
│   │   ├── projects-pos/      # proyek B2B & POS minuman terisolasi
│   │   ├── reports-audit/     # SQL aggregate dashboard/laporan, audit log paginasi, trash restore
│   │   └── notifications/     # SSE stream (PG LISTEN/NOTIFY) & Web Push (VAPID)
│   └── migrations/            # SQL migrations terurut (disatukan dari baseline LaundryApp + additive)
```

## 3. Background Jobs & Scheduled Tasks (`TO-BE` — Ringan di Host/API)
- **Pengingat Pesanan Belum Lunas**: Cron job ringan harian memanggil kueri SQL `notify_unpaid_order_reminders`.
- **Retensi Foto Selfie (90 Hari)**: Cron mingguan menghapus file selfie `> 90 hari` di `/srv/storage/idola-one/attendance/` sambil mempertahankan metadata absensi di DB (`DEC-005`).
- **Backup Harian**: Cron `02:00 WIB` di `dandi-vps` menjalankan `pg_dump` + arsip `/srv/storage/idola-one` + sync off-site (`rclone`).
