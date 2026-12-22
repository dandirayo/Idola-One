# Development 7A–7B — Arsitektur, Source of Truth & Mapping Migrasi Data

## 1. Perbandingan Arsitektur Aktual vs Target (Section 8)

| Komponen | `LaundryApp` (Lama) | `Idola-One` Saat Ini (Lokal) | Target Final Self-Hosted (`dandi-vps`) | Gap Utama |
|---|---|---|---|---|
| **Frontend** | Flutter Android APK + Admin Web | React 19 + Vite 8 SPA/PWA (`260,03 kB`, 36 halaman) | SPA/PWA di Caddy + Nginx container | Siap (tinggal UAT HP) |
| **Backend** | Supabase PostgREST + 2 Edge Functions | Belum ada server (client `localStorage` pratinjau) | Fastify + TypeScript (`127.0.0.1:4100`) | **Perlu dibangun (Phase B)** |
| **Database** | Managed PostgreSQL (Supabase, 38 migrations) | Browser `localStorage` v2 | Self-hosted **PostgreSQL 16** (`idola_one_internal`) | **Perlu provision & migrasi** |
| **Authentication** | Supabase Auth | Preview persona selector (`src/lib/auth.tsx`) | `argon2id` + `HttpOnly` cookie session + RBAC server | **Perlu dibangun (Phase B)** |
| **Storage** | Supabase Storage | Data URL base64 di `localStorage` | Private FS `/var/lib/idola-one/storage` + endpoint berotorisasi | **Perlu dibangun & copy file** |
| **Printer** | Native Android Bluetooth ESC/POS | Engine ESC/POS byte-for-byte + RawBT/WebBT/Bridge | Dipertahankan 100% | **Pending UAT Printer Fisik** |
| **Backup & Monitoring** | Managed Supabase | CLI SHA-256 `scripts/backup-local.mjs` + `restore-local.mjs` | Cron `pg_dump` + `rclone` Google Drive (`DEC-008`) + health check | **Perlu aktivasi di VPS** |

```mermaid
flowchart LR
  subgraph Legacy["LaundryApp (Read-Only Source saat Migrasi)"]
    SDB["Supabase PostgreSQL"]
    SST["Supabase Storage"]
  end
  subgraph Mig["Migration Engine (Idempotent + Checkpoint + SHA-256)"]
    EXT["1. Extract & Conflict Check"] --> TRF["2. Deterministic Transform (Preserve ID & Nominal)"]
    TRF --> LOD["3. Batched Load (APPLY)"]
    LOD --> REC["4. Full Financial/Stock/File Reconciliation"]
  end
  subgraph Target["dandi-vps Self-Hosted Target"]
    PG["PostgreSQL 16 (Private Network)"]
    FS["/var/lib/idola-one/storage (Private)"]
  end
  SDB --> EXT
  SST -->|Copy-Only + SHA-256| LOD
  LOD --> PG
  LOD --> FS
```

---

## 2. Source of Truth Matrix (Section 9)

| Jenis Data | Sumber A (`LaundryApp` / Supabase) | Sumber B (`Idola-One` Saat Ini) | Sumber Otoritatif | Potensi Konflik | Strategi |
|---|---|---|---|---|---|
| Transaksi, Pembayaran, Piutang, Kas | Data operasional nyata (`UNVERIFIED` s/d 7F) | Data contoh pratinjau di browser | **Sumber A (`LaundryApp`)** | Tidak ada jika `Idola-One` belum dipakai operasional nyata | **Migrasi 1 arah A → Target PostgreSQL** (verifikasi dulu di 7F apakah `Idola-One` sudah ada transaksi nyata) |
| Pelanggan, Layanan, Karyawan | Master operasional nyata | Seed pratinjau | **Sumber A (`LaundryApp`)** | Kemungkinan duplikat HP di sumber | Laporkan konflik (`MANUAL_REVIEW`), **jangan** auto-merge |
| Foto Selfie & Attachment | Supabase Storage | Base64 contoh | **Sumber A** | File hilang dari bucket | Copy-only + SHA-256, laporkan missing file |
| Pengaturan Printer & Draft Offline | Perangkat Android toko | `localStorage` perangkat | **Perangkat Lokal** | Android SharedPrefs tidak bisa dibaca otomatis oleh PWA | Sinkronisasi pending offline di `LaundryApp` sebelum cutover; atur ulang preferensi printer 1× di PWA (`DEC-002`) |

---

## 3. Schema Mapping & Aturan Transformasi (Sections 10–15)

| Source Entity (`LaundryApp`) | Target Entity (`Idola-One`) | Klasifikasi | Aturan Preservasi & Transformasi | Risiko |
|---|---|---|---|---|
| `businesses` / `outlets` | `businesses` | `DIRECT COPY` | Pertahankan `id`, `name`, `kind`, `active` | Rendah |
| `users` / `employees` | `users` + `employees` | `LOOKUP MAPPING` | Pertahankan `user_id` & `employee_id`; migrasi auth memakai **Controlled Password Reset** (tidak pernah meminta/menyimpan plaintext password) | Sedang |
| `customers` | `customers` | `DIRECT COPY` | Pertahankan `id`, `name`, `phone`, `active`; deteksi duplikat HP tanpa auto-merge | Rendah |
| `services` | `services` | `DIRECT COPY` | Pertahankan `id`, `name`, `unit`, `price`, `active` | Rendah |
| `orders` + `order_items` | `orders` | `SAFE TRANSFORMATION` | Pertahankan `id`, `invoice_number`, `total_amount` (**DILARANG hitung ulang!**), `created_at` (timezone `Asia/Jakarta`). Map status: `pending→received`, `process→processing`, `ready→ready`, `completed→picked_up`, `cancelled→cancelled`; status asing → `MANUAL_REVIEW` | Tinggi (P0) |
| `payments` | `orders.payments` / `payments` | `DIRECT COPY` | Pertahankan `id`, `order_id`, `amount`, `method`, `paid_at`; cek orphan FK | Tinggi (P0) |
| `cash_entries` | `cash` | `SAFE TRANSFORMATION` | Pertahankan `id`, `amount`, `direction` (`in`/`out`), `method`, `category`, `at`; impor historis **tidak** memicu pembuatan entri kas baru | Tinggi (P0) |
| `attendance` | `attendance` | `SAFE TRANSFORMATION` | Pertahankan `id`, `employee_id`, `work_date`, `check_in`, `check_out`, `late_minutes`; **tidak** dihitung ulang dengan shift baru | Sedang |
| `inventory` + `stock_movements` | `inventory` + `movements` | `DIRECT COPY` | Pertahankan saldo akhir & riwayat movement; migrasi order lama **tidak** mengurangi stok | Sedang |
| Supabase Storage Objects | `/var/lib/idola-one/storage/<biz>/<kind>/<id>.<ext>` | `SAFE TRANSFORMATION` | Copy-only (bukan move), SHA-256 verified, izin `0600`, akses privat mengikuti otorisasi bisnis/outlet | Sedang |
