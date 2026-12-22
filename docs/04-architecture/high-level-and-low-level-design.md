---
title: High-Level Design (HLD) & Low-Level Design (LLD) — Idola One
document_id: DOC-ARC-002
version: 1.0.0
status: In Review
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./architecture-overview.md
  - ../05-frontend/state-and-components.md
  - ../06-backend/backend-overview.md
  - ../07-database/database-overview.md
---

# High-Level Design (HLD) & Low-Level Design (LLD)

## 1. High-Level Design (HLD) — Aliran Request & Isolasi Data (`TO-BE`)

1. **Ingress & TLS**: Seluruh trafik pengguna masuk ke Caddy (`:443`) di `dandi-vps` dengan TLS otomatis Let's Encrypt dan header keamanan (`nosniff`, `SAMEORIGIN`, blokir dotfiles).
2. **Pemisahan Static vs API**:
   - Path non-`/api/*` dilayani langsung oleh Caddy dari `/var/www/idola-one` dengan SPA fallback `try_files {path} /index.html`.
   - Path `/api/*` diteruskan (`reverse_proxy`) ke container `idola_api` di `127.0.0.1:4000`.
3. **Request Pipeline di Backend (`TO-BE`)**:
   - `Request ID` → `Cookie Session Auth Middleware` → `Active User & Shop/Business RBAC Guard` → `Idempotency Check` (untuk mutasi finansial) → `Zod Schema Validation` → `PostgreSQL Transaction (BEGIN ... COMMIT)` → `Audit Log Insert` → `PG NOTIFY` (untuk SSE) → `JSON Response`.
4. **Database Isolation**: PostgreSQL 16 hanya mendengarkan di jaringan internal Docker `mini_vps_net` (tidak ada port `5432` publik).

---

## 2. Low-Level Design (LLD) — Lapisan Frontend (`AS-IS`, Verified)

### Pola Abstraksi Data (`src/data/store.ts`)
- Seluruh halaman (`src/pages/*`) membaca state melalui hook `useSyncExternalStore` dari `src/data/store.ts` dan memanggil fungsi mutasi terketik (`createOrder`, `recordPayment`, `deleteOrder`, `restoreTrash`, dll.).
- **Keunggulan LLD**: Karena logika kalkulasi murni dipisahkan di `src/lib/*` dan mutasi dipusatkan di `src/data/*`, migrasi ke Backend API di Phase B dapat dilakukan dengan mengganti implementasi `src/data/*` (atau membungkusnya dengan TanStack Query) tanpa menulis ulang 36 halaman UI!

### Pola Transaksi Atomik & Sampah (`src/data/trash.ts` & `src/data/admin.ts`)
- Setiap penghapusan/pembatalan oleh Owner memanggil `applyWithTrash(state, label, actor, reason, fn)`:
  1. Menghitung delta `removed` dan `changed` antara state sebelum & sesudah operasi.
  2. Menyimpan snapshot ke `state.trash`.
  3. Menyimpan catatan immutable ke `state.audit`.
  4. Pada `restoreTrash`, memvalidasi tidak ada konflik ID, tidak ada perubahan lanjutan pada baris terkait, dan entitas induk masih ada sebelum mengembalikan data & kas.

---

## 3. Data & Integration Architecture

| Integrasi | Arah | Protokol | Status | Strategi Kegagalan |
|---|---|---|---|---|
| **Google People API** (`src/lib/google-contacts.ts`) | 2-arah (ekspor `" CS"`, impor strip `" CS"`) | HTTPS REST + GIS OAuth (client-side) | `IMPLEMENTED` | Gagal sinkron tidak menghalangi simpan pelanggan lokal |
| **WhatsApp (`wa.me`)** (`src/lib/reports.ts`) | 1-arah (deep link browser) | `https://wa.me/62...?text=...` | `IMPLEMENTED` | Fallback teks siap salin jika nomor tidak valid |
| **Thermal Printer 58/80 mm** | 1-arah (perangkat kasir → printer) | `AS-IS`: `window.print()`; `TO-BE`: ESC/POS bytes via RawBT / Thin Wrapper | `GAP` (`TO-BE` P0) | Cetak terpisah dari simpan transaksi; cetak ulang selalu aman (read-only) |
| **Off-Site Backup** | 1-arah (VPS → Storage eksternal) | `rclone` terenkripsi harian | `PROPOSED` | Retry + log notifikasi gagal di cron |

---

## 4. Scalability & Simplicity Principles
- **Tidak menggunakan microservices, Redis, atau Kubernetes**: Skala 1–5 outlet dengan ~20 karyawan sangat ideal dengan **1 Fastify API + 1 PostgreSQL 16 + Caddy** di `dandi-vps` (~300–450 MB RAM total, menyisakan >2.5 GB RAM bebas).
- **Kesiapan Tumbuh**: Skema `shops` + `businesses` + `business_members` sudah mendukung penambahan cabang atau jenis usaha baru hanya melalui data (tanpa perubahan arsitektur).
