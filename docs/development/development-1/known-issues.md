# Development 1 — Known Issues & Remaining Blockers

Daftar masalah yang masih ada secara jujur setelah Development 1 karena berada **di luar scope Development 1** (membutuhkan Backend PostgreSQL, Printer Bluetooth Fisik, atau Keputusan Owner).

| ID | Area | Deskripsi Masalah Tersisa | Dampak | Target Penyelesaian |
|---|---|---|---|---|
| `KI-01` | Backend & Persistence (`REG-03`) | Aplikasi masih menyimpan data di `localStorage` satu browser; belum ada database PostgreSQL bersama antar perangkat | **P0 — Release Blocker**: belum siap operasional multi-HP/multi-pengguna | Phase B / Development berikutnya (Backend API + PostgreSQL 16) |
| `KI-02` | Auth & Session (`REG-02`, `REG-030`) | Login masih mode preview client tanpa verifikasi password, `HttpOnly` cookie, maupun server session TTL | **P0 — Release Blocker**: keamanan akses masih client-side only | Phase B (`TASK-P0-02`: Fastify Auth + `argon2id` + RBAC server) |
| `KI-03` | Concurrency & Server Idempotency (`REG-018`, `REG-033`) | `idempotencyKey` saat ini bersifat in-memory client-side; belum ada proteksi dua pengguna mengubah pesanan sama secara bersamaan di server | **P0**: proteksi klik ganda di 1 browser sudah aman, tetapi multi-perangkat butuh row locking & tabel `idempotency_keys` di server | Phase B (`TASK-P0-03`) |
| `KI-04` | Bluetooth Thermal Printing (`REG-01`, `REG-06`) | Cetak masih memakai `window.print()` browser, belum mendukung ESC/POS langsung ke printer Bluetooth Classic toko & skala font 2×2 label | **P0 — Release Blocker**: belum setara `LaundryApp` untuk cetak 1-klik di kasir | **Development 2** (`TASK-P0-04`) |
| `KI-05` | Attendance & Inventory (`REG-04`) | Foto selfie absensi masih disimpan base64 di `localStorage` (cepat penuh); modul Absensi & Inventory belum di-redesign | **P0/P1**: berisiko penuh kuota jika dipakai lama | **Development 3** (`TASK-P1-01`, `TASK-P1-02`) |
| `KI-06` | `tsc -b` di Termux ARM64 | `typescript@7.0.2` tidak memiliki paket biner `@typescript/typescript-android-arm64` di Termux | **P2 (Dev Env)**: `tsc -b` wajib diverifikasi di mesin Linux x86_64/ARM64 atau GitHub Actions CI sebelum deploy | CI / Linux runner |
| `KI-07` | Chunk Size Warning Vite | Bundle JS utama (`643,29 kB`) melebihi batas warning default Vite 500 kB (sudah ada sejak baseline `640,23 kB`) | **P3**: optimasi code-splitting opsional | Development selanjutnya |
| `KI-08` | Pembatalan Pesanan Ber-DP (`setOrderStatus`) | Secara teknis `setOrderStatus(id, 'cancelled')` masih diizinkan pada pesanan yang sudah memiliki `paid > 0` (teruji di `finance-domains.test.ts:229`) tanpa pembalikan kas otomatis; UI kini memberi peringatan eksplisit | **P1**: menunggu keputusan bisnis resmi Owner (`DEC-012`) agar aturan refund/hangus DP konsisten | Setelah keputusan `DEC-012` |
