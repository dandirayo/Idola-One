# Security Policy — Idola One

Kebijakan keamanan resmi proyek **Idola One** (`dandirayo/Idola-One`). Dokumentasi keamanan lengkap tersedia di [`docs/09-security/`](docs/09-security/security-overview-and-policy.md).

## 1. Aturan Kerahasiaan & Secret

- **Dilarang keras** menyimpan `.env`, password, token, private key, connection string database, atau hasil audit data produksi (PII / nominal riil) ke dalam repositori Git.
- Seluruh konfigurasi sensitif hanya disimpan secara lokal di server (`chmod 600`) dan di luar direktori publik.
- Sesuai keputusan Owner **`DEC-003`**, repositori ini wajib berstatus **Private** sebelum tahap migrasi data nyata dijalankan.

## 2. Arsitektur Keamanan Target (`dandi-vps`)

- **Database Terisolasi**: PostgreSQL 16 hanya berjalan di network Docker internal (`idola_one_internal`) dan **tidak pernah diekspos ke internet publik**.
- **Autentikasi & Sesi**: Session cookie `HttpOnly` + password hashing kuat + RBAC sisi server per `business_id` / `role`.
- **Private Storage**: Seluruh foto selfie absensi & bukti pembayaran disimpan di direktori privat `/var/lib/idola-one/storage` (`0600`) dan hanya dapat diakses melalui endpoint backend berotorisasi.
- **Transport**: Seluruh trafik publik wajib melalui HTTPS (Caddy Auto-HTTPS) dengan port publik minimal (`22`, `80`, `443`).

## 3. Aturan Audit & Migrasi Data

- Pemeriksaan database produksi (Server Phase D3) wajib **100% READ-ONLY** (`BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY; ... ROLLBACK;`) menggunakan akun non-superuser dan hanya mengambil agregat tanpa PII.
- Tidak ada mutasi database, backup produksi, restore, cutover, maupun penonaktifan sistem lama tanpa persetujuan eksplisit Owner.

## 4. Pelaporan Kerentanan

Jika menemukan celah keamanan, hubungi langsung Owner proyek secara privat — jangan membuka issue publik yang mengekspos detail kerentanan atau data operasional.
