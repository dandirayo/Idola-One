---
title: Environment Variables Catalog — Idola One
document_id: DOC-DEV-004
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ../09-security/secret-management.md
  - ./local-development-and-setup.md
---

# Environment Variables Catalog

> **Aturan Keamanan**: Dokumen ini **hanya mencantumkan nama dan fungsi variabel**, tanpa nilai rahasia sebenarnya.

## 1. Frontend Build Variables (`AS-IS` — `IMPLEMENTED`)

| Variable Name | Purpose | Required | Environment | Sensitive |
|---|---|---|---|---|
| `VITE_BASE` | Base path URL aplikasi (`/` untuk `https://idola-one.my.id`, `/Idola-One/` untuk GitHub Pages) | Optional (default `/`) | Build (VPS / CI) | No |
| `VITE_GOOGLE_CLIENT_ID` | OAuth 2.0 Web Client ID Google Cloud untuk sinkron Google Contacts | Optional | Dev / Build | No (Public Client ID) |

## 2. Backend & Infrastructure Variables (`TO-BE` — Phase B, Disimpan di `.env` VPS `chmod 600`)

| Variable Name | Purpose | Required | Environment | Sensitive |
|---|---|---|---|---|
| `NODE_ENV` | Mode runtime (`production` / `development`) | Yes | Staging / Prod | No |
| `HOST` / `PORT` | Bind internal API (`127.0.0.1` / `4000`) | Yes | Staging / Prod | No |
| `APP_ORIGIN` | Origin resmi frontend (`https://idola-one.my.id`) untuk validasi CORS & CSRF | Yes | Staging / Prod | No |
| `DATABASE_URL` | Connection string PostgreSQL 16 (`shared_postgres`) | Yes | Staging / Prod | **YES** |
| `SESSION_SECRET` | Secret 256-bit untuk penandatanganan & HMAC cookie sesi | Yes | Staging / Prod | **YES** |
| `STORAGE_DIR` | Direktori privat file upload (`/srv/storage/idola-one`) | Yes | Staging / Prod | No |
| `VAPID_PUBLIC_KEY` | Public key Web Push Notification (opsional Phase E) | Optional | Prod | No |
| `VAPID_PRIVATE_KEY` | Private key Web Push Notification (opsional Phase E) | Optional | Prod | **YES** |
| `TZ` | Timezone server (`Asia/Jakarta`) | Yes | Staging / Prod | No |
