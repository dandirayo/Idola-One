---
title: Security Architecture (Application, Infrastructure & File Storage) — Idola One
document_id: DOC-SEC-002
version: 1.0.0
status: In Review
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./security-overview-and-policy.md
  - ./authentication-authorization.md
  - ../10-infrastructure/vps-and-network-architecture.md
---

# Security Architecture — Idola One

## 1. Trust Boundaries (`AS-IS` vs `TO-BE`)
- **Boundary 1 (Internet ↔ Caddy Reverse Proxy)**: Seluruh trafik wajib HTTPS (TLS 1.2/1.3 Let's Encrypt, HTTP otomatis redirect `308`). Caddy menambahkan `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, menghapus header `Server`, dan memblokir `/.git*`, `/.env*` (`403`).
- **Boundary 2 (Caddy ↔ Backend API `TO-BE`)**: Fastify API hanya listen di `127.0.0.1:4000` (tidak terekspos ke publik).
- **Boundary 3 (Backend API ↔ PostgreSQL `TO-BE`)**: PostgreSQL 16 hanya dapat diakses melalui Docker internal network `mini_vps_net` oleh kredensial user khusus aplikasi (bukan superuser `postgres`).

## 2. Application Security Controls

| Kontrol | Status `AS-IS` (`b1b6984`) | Target `TO-BE` (Phase B) |
|---|---|---|
| **XSS Prevention** | React escaping otomatis; tidak ada `dangerouslySetInnerHTML` yang teridentifikasi di audit | Tambahkan header `Content-Security-Policy` (CSP) ketat di Caddy |
| **SQL Injection** | `NOT APPLICABLE` (belum ada DB) | 100% parameterized queries (Kysely / `pg` placeholders), 0 string concatenation SQL |
| **CSRF Protection** | `NOT APPLICABLE` | Cookie `SameSite=Lax` + verifikasi header `Origin`/`Referer` terhadap `https://idola-one.my.id` pada seluruh request non-GET |
| **Rate Limiting** | Belum ada | Rate limit ketat pada `/api/v1/auth/login` (mis. maks 5 percobaan gagal/menit per IP + lockout sementara) |
| **ESC/POS Command Injection** | Belum ada ESC/POS | Wajib sanitasi karakter kontrol non-ASCII (`32..126`) seperti `LaundryApp/bluetooth_receipt_printer.dart` |
| **Temuan Legacy yang Ditolak** | — | **Dilarang meniru** `CORS: *` dan fallback invite code hardcoded `'IDOLA2026'` dari `LaundryApp/supabase/functions/join-employee-user` |

## 3. Infrastructure Security (`dandi-vps` — `IMPLEMENTED` / Verified)
- **Firewall**: UFW aktif + Firewall Helipod hanya membuka `22/tcp` (SSH), `80/tcp`, `443/tcp`, `443/udp`.
- **SSH Hardening**: Autentikasi SSH Key (`ed25519`), **Fail2ban** aktif memblokir brute-force SSH.
- **OS Patching**: `unattended-upgrades` aktif untuk patch keamanan Ubuntu 24.04 otomatis.
- **Privilege Separation**: Container dan layanan aplikasi berjalan sebagai user non-root.

## 4. File Storage Security (`TO-BE` — Selfie & Logo)
- **Validasi Unggah**: Hanya izinkan `image/jpeg` atau `image/webp` dengan pemeriksaan magic bytes (bukan ekstensi saja), ukuran maksimal `300 KB` setelah kompresi client, dan nama file diganti menjadi UUID acak (mencegah *path traversal*).
- **Akses Terproteksi**: File di `/srv/storage/idola-one/attendance/` **tidak pernah ditaruh di `/var/www/` publik**; hanya disajikan melalui endpoint `GET /api/v1/files/attendance/:id` setelah memverifikasi sesi & hak akses (Owner atau karyawan pemilik foto tersebut).
