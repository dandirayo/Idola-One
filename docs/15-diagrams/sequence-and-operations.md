---
title: Sequence, Error Handling, Backup & CI/CD Diagrams — Idola One
document_id: DOC-DIA-003
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ../08-api/endpoint-and-error-spec.md
  - ../07-database/backup-and-restore.md
  - ../11-devops/cicd-and-git-workflow.md
---

# Sequence, Error Handling, Backup & CI/CD Diagrams

## 1. Login Sequence Diagram (`TO-BE` — Self-Hosted Auth)

```mermaid
sequenceDiagram
    actor User as Owner / Karyawan
    participant Web as Web App (idola-one.my.id)
    participant API as Fastify API
    participant DB as PostgreSQL 16

    User->>Web: Masukkan username & password
    Web->>API: POST /api/v1/auth/login
    API->>DB: SELECT user + profile (cek is_active)
    API->>API: Verifikasi password hash (argon2id)
    alt Valid & Aktif
        API->>DB: INSERT sessions (token hash, expires_at)
        API-->>Web: 200 OK + Set-Cookie (HttpOnly, Secure, SameSite=Lax)
        Web->>API: GET /api/v1/businesses
        API-->>Web: Daftar usaha aktif sesuai role/membership
    else Tidak Valid / Nonaktif
        API-->>Web: 401/403 Error (rate-limited)
    end
```

---

## 2. Order & Payment Sequence Diagram dengan Idempotency (`TO-BE`)

```mermaid
sequenceDiagram
    actor Kasir as Karyawan Laundry
    participant Web as Web App
    participant API as Fastify API
    participant DB as PostgreSQL 16
    participant Printer as Printer Thermal (RawBT/Wrapper)

    Kasir->>Web: Isi pesanan + DP lalu klik Simpan (disable tombol)
    Web->>API: POST /api/v1/orders (Header: Idempotency-Key UUID)
    API->>DB: BEGIN TRANSACTION
    API->>DB: Cek idempotency_keys
    API->>DB: Hitung total final + bulat atas Rp1.000 + INSERT orders & order_items
    opt paid > 0
        API->>DB: INSERT payments + INSERT cash_transactions (IN)
    end
    API->>DB: Simpan response ke idempotency_keys + NOTIFY shop channel
    API->>DB: COMMIT
    API-->>Web: 201 Created (order_number, total, paid)
    Kasir->>Web: Klik Cetak Nota / Label
    Web->>Printer: Kirim payload ESC/POS bytes (read-only dari data order)
    Printer-->>Kasir: Kertas tercetak
```

---

## 3. Backup & Recovery Flow (`IMPLEMENTED` VPS Cron + `TO-BE` Off-Site)

```mermaid
flowchart LR
    Cron["Cron 02:00 WIB (dandi-vps)"] --> PG["pg_dump idola_one -> .sql.gz"]
    Cron --> Files["tar /srv/storage/idola-one -> .tar.gz"]
    PG --> Local["/srv/backups/YYYYMMDD/ (Retensi 7 hari)"]
    Files --> Local
    Local -. "rclone terenkripsi (TO-BE)" .-> Offsite["Off-Site Backup (Retensi 30 hari)"]
    Local --> Monthly["Uji Restore Bulanan ke idola_restore_test"]
    Monthly --> Reconcile["Rekonsiliasi Jumlah Baris & Saldo Kas = 0 Selisih"]
```

---

## 4. CI/CD & Auto-Deploy Flow (`AS-IS` — `IMPLEMENTED`)

```mermaid
flowchart LR
    Dev["Developer / AI Agent (Lokal)"] -->|"Edit + lint + test + build"| Commit["git commit & push -> GitHub main"]
    Commit --> CI["GitHub Actions ci.yml (lint, vitest, build)"]
    Commit --> Poll["dandi-vps Cron 5 menit (auto-pull-check.sh + flock)"]
    Poll -->|"Ada commit baru"| Build["deploy-app.sh Idola-One (git pull, npm ci, npm run build)"]
    Build --> Sync["rsync --delete dist/ -> /var/www/idola-one"]
    Sync --> Live["Live di https://idola-one.my.id (Zero Downtime)"]
```
