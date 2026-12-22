# Development 5 — Laporan Review Keamanan, Isolasi & Reliability

## 1. Temuan Review Keamanan Defensif (Sections 11–20)

| ID | Komponen | Kondisi Aktual | Severity | Perbaikan Dev 5 | Status |
|---|---|---|---|---|---|
| `SEC-01` | Authentication (`src/lib/auth.tsx`) | Mode pratinjau memilih persona tanpa password; belum ada backend session | **HIGH** | Spesifikasi auth backend + `assertAuthorizedScope` (cek login, status aktif, session expiry) di `src/lib/security.ts`; migrasi auth nyata masuk Backend Phase B | **MITIGATED (Contract Ready)** |
| `SEC-02` | Multi-Business & Multi-Outlet Isolation | Sebelumnya hanya filter UI (`accessibleBusinesses`); belum ada guard otorisasi terpusat | **CRITICAL** | Guard `assertAuthorizedScope` menguji isolasi `Business A/B`, `Outlet A1/A2/B1`, `Owner A/B`, `Staff A1/A2/B1`, & attachment induk | **VERIFIED (Automated Test)** |
| `SEC-03` | Structured Logging & Error Leakage | Belum ada masker rahasia/stack trace terpusat | **HIGH** | `createStructuredLog`, `redactSensitive`, `safeUserError` di `src/lib/security.ts` (redaksi password, token, DB URL, base64 foto) | **PASS** |
| `SEC-04` | Environment Separation | Belum ada `.env.example` dan startup validator | **HIGH** | Tambah `.env.example` + `validateAppEnv` (fail-closed jika env `test` mengarah ke DB production atau `VITE_*` memuat secret) | **PASS** |
| `SEC-05` | Upload & Storage Security | Belum ada validasi magic bytes & opaque storage key | **HIGH** | `validateUploadFile` memeriksa allowlist MIME, magic bytes (JPEG/PNG/WebP/PDF), batas ukuran (150 KB selfie / 5 MB dokumen), dan anti path-traversal | **PASS** |
| `SEC-06` | Duplicate Request / Idempotency | Risiko retry ganda saat jaringan tidak stabil | **HIGH** | `IdempotencyRegistry` (scoped per `businessId:actorId:operation:key` + deteksi konflik payload) + `classifyRetryPolicy` (blokir auto-retry finansial & printer) | **PASS** |
| `SEC-07` | Security Headers & Reverse Proxy | Belum ada template header per-project yang kompatibel PWA/kamera/Bluetooth | **MEDIUM** | [`infra/Caddyfile.idola-one.template`](../../../infra/Caddyfile.idola-one.template) dengan `Permissions-Policy: camera=(self), bluetooth=(self)` & CSP bertahap | **TEMPLATE READY** |
| `SEC-08` | Repository Visibility (`DEC-003`) | Repo GitHub masih perlu diubah ke Private sebelum backend/data nyata | **MEDIUM** | Sudah disetujui Owner (`DEC-003`); dieksekusi Owner di pengaturan GitHub sebelum Phase B | **PENDING OWNER ACTION** |

---

## 2. Permission Matrix Aktual (Section 14)

| Aksi | Owner (Bisnis Miliknya) | Owner (Bisnis Lain) | Employee (Outlet Sendiri) | Employee (Outlet Lain) | Belum Login / Nonaktif |
|---|---|---|---|---|---|
| Lihat/Buat Pesanan & Pelanggan | **ALLOW** | DENY | **ALLOW** | DENY | DENY |
| Terima Pembayaran | **ALLOW** | DENY | **ALLOW** | DENY | DENY |
| Hapus Data / Approval / Koreksi Absensi / Stock Opname | **ALLOW** | DENY | **DENY** | DENY | DENY |
| Lihat Laporan Keuangan / Buku Kas / Audit / Backup | **ALLOW** | DENY | **DENY** | DENY | DENY |
| Baca Attachment Induk | **ALLOW** | DENY | **ALLOW** *(outlet sendiri)* | **DENY** | DENY |

---

## 3. Reliability, Failure Recovery & Monitoring (Sections 44–52)

- **Kebijakan Retry (`classifyRetryPolicy`)**:
  - `read_only`: auto-retry maks 3× (backoff 300ms).
  - `idempotent_mutation` (dengan idempotency key): maks 2× (500ms).
  - `financial_non_idempotent` & `physical_print`: **dilarang auto-retry** (`maxAttempts: 1`, wajib cek status dulu agar tidak terjadi pembayaran/cetakan ganda).
- **Health Check**: `/health` pada [`infra/Dockerfile`](../../../infra/Dockerfile) mengembalikan `{"status":"ok","service":"idola-one-web"}` tanpa membocorkan secret/DB string.
- **Monitoring Ringan untuk `dandi-vps`**: Direkomendasikan **Uptime Kuma** (opsional ~80 MB RAM, privat) atau cron health-check ringan + `logrotate` (Docker `max-size: 10m`, `max-file: 3`, Caddy `roll_size 10mb`, `roll_keep 5`).
- **Threshold Alerting Usulan**: Disk `75% warn / 90% crit`, RAM `80% warn / 95% crit`, CPU sustained `80% warn / 95% crit`, SSL `<30 hari warn / <7 hari crit`, Backup terlambat/gagal → alert.
