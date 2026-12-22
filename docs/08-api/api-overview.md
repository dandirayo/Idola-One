---
title: API Overview (AS-IS Client Contract & TO-BE REST API) — Idola One
document_id: DOC-API-001
version: 1.0.0
status: In Review
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./endpoint-and-error-spec.md
  - ../06-backend/backend-overview.md
  - ../09-security/authentication-authorization.md
---

# API Overview — Idola One

## 1. Kondisi Aktual (`AS-IS`)
Pada commit `b1b6984`, **Idola One belum memiliki REST API backend sendiri**. Seluruh komunikasi data internal bersifat sinkron di sisi browser melalui kontrak fungsi TypeScript di `src/data/`:
- `src/data/store.ts` (pesanan, pelanggan, layanan, stok, kas, notifikasi, audit)
- `src/data/admin.ts` & `src/data/trash.ts` (koreksi pembayaran, hapus beralasan, pulihkan Sampah)
- `src/data/attendance.ts`, `src/data/payroll.ts`, `src/data/pos.ts`, `src/data/projects.ts`, `src/data/business.ts`, `src/data/backup.ts`

Satu-satunya komunikasi HTTP eksternal aktual adalah **Google People API v1** (`https://people.googleapis.com/v1`) dari browser di `src/lib/google-contacts.ts` (opsional).

> **Catatan OpenAPI & Webhooks (`NOT APPLICABLE` saat ini)**: Karena belum ada REST API internal aktif, file `openapi.yaml` dan `webhooks.md` belum dibuat agar tidak menciptakan spesifikasi fiktif. Spesifikasi OpenAPI akan dihasilkan otomatis dari skema Zod Fastify pada Phase B.

## 2. Arsitektur REST API Target (`TO-BE` — Phase B)
- **Base URL Produksi**: `https://idola-one.my.id/api/v1` (di-proxy Caddy ke `127.0.0.1:4000`).
- **Format**: JSON UTF-8 (`application/json`), kecuali unggah foto selfie (`multipart/form-data`) dan ekspor CSV (`text/csv`).
- **Versioning**: Prefix URL `/api/v1/...`.
- **Autentikasi**: Session cookie `HttpOnly; Secure; SameSite=Lax` (ditambah proteksi CSRF Origin/Referer check karena memakai cookie).
- **Idempotency**: Header wajib `Idempotency-Key: <uuid>` pada `POST /orders`, `POST /orders/:id/payments`, `POST /pos/sales`, `POST /inventory/purchase`, dan `POST /payroll/pay`.
- **Realtime**: Endpoint `GET /api/v1/events` (Server-Sent Events) yang memancarkan invalidation event berbasis `LISTEN/NOTIFY` PostgreSQL per `shop_id`.
