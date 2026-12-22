---
title: Master Development Plan (P0–P3) — Idola One
document_id: DOC-MDP-001
version: 1.0.0
status: In Review
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./IMPLEMENTATION_ROADMAP.md
  - ./FEATURE_PARITY_MATRIX.md
  - ./REGRESSION_REGISTER.md
  - ./PRODUCTION_READINESS.md
  - ./DECISION_LOG.md
---

# Master Development Plan — Idola One

Rencana kerja pengembangan lengkap berprioritas **P0 (Critical)**, **P1 (High)**, **P2 (Medium)**, dan **P3 (Optional)** untuk membawa **Idola One** dari pratinjau client-side (`b1b6984`) menjadi aplikasi produksi penuh di **`dandi-vps`** (`https://idola-one.my.id`).

---

## PRIORITAS P0 — CRITICAL (Release Blockers Go-Live)

### `TASK-P0-01` — Fondasi Backend API (Fastify + TypeScript) & PostgreSQL 16 di `dandi-vps`
- **Module**: Backend & Database Core
- **Description**: Membangun layanan API monolit modular (Node.js 22 + Fastify + TypeScript + `pg`/Kysely) dan mengaktifkan database `idola_one` di container `shared_postgres` pada `dandi-vps`, serta menyatukan seluruh SQL migration baseline dari `LaundryApp` + skema tambahan.
- **Current condition**: `AS-IS` tidak ada backend/DB di `Idola-One` (`localStorage` saja); `LEGACY` memakai Supabase PostgreSQL (35 tabel, 38 migration).
- **Expected condition**: Container `idola_api` (`127.0.0.1:4000`) sehat di belakang Caddy `/api/v1/*`, terhubung ke PostgreSQL 16 di `mini_vps_net` dengan migration terurut.
- **Priority**: `P0`
- **Dependencies**: Persetujuan implementasi Owner; `DEC-003` (repo private).
- **Risk**: Tinggi — kesalahan skema awal memengaruhi migrasi data produksi.
- **Business impact**: Prasyarat mutlak agar data tersinkron lintas HP karyawan dan laptop Owner tanpa langganan Supabase.
- **Implementation plan**: Buat folder `backend/`, setup Fastify + Zod + Pino redaction + `pg`, konsolidasi SQL migrations ke `backend/migrations/`, tambah `docker-compose.yml` + healthcheck `/api/v1/health`, tambahkan reverse proxy `/api/*` di Caddy.
- **Acceptance criteria**: `GET https://idola-one.my.id/api/v1/health` mengembalikan `200 OK` + status DB sehat; seluruh tabel & constraint terpasang bersih di DB staging.
- **Testing requirements**: Uji migration pada DB kosong & uji idempotensi startup container.
- **Rollback plan**: Hentikan `idola_api`; Caddy tetap menyajikan frontend statis tanpa gangguan; tidak menyentuh Supabase lama.
- **Status**: `NOT STARTED`

### `TASK-P0-02` — Autentikasi Produksi (`argon2id` + `HttpOnly` Cookie) & Penegakan RBAC Server
- **Module**: Authentication, Authorization & Security
- **Description**: Mengganti login pratinjau tanpa password (`src/lib/auth.tsx`) dengan autentikasi server nyata (`users` + `sessions`), manajemen akun login karyawan oleh Owner (pengganti 2 Edge Functions `LaundryApp` tanpa fallback `'IDOLA2026'`), rate-limit login, proteksi CSRF, dan middleware RBAC per `(role, shop_id, business_id)`.
- **Current condition**: `AS-IS` login pilih orang tanpa password; otorisasi hanya UI guard (`src/lib/access.ts`).
- **Expected condition**: Seluruh endpoint memverifikasi cookie sesi `HttpOnly`, status `is_active`, peran, dan kepemilikan usaha; akun nonaktif langsung ditolak & sesi dicabut.
- **Priority**: `P0`
- **Dependencies**: `TASK-P0-01`.
- **Risk**: Kritis — celah otorisasi dapat membuka data keuangan/pelanggan lintas peran atau lintas usaha.
- **Business impact**: Mengamankan pembukuan, data pelanggan, dan mencegah penyalahgunaan akses.
- **Implementation plan**: Implementasi `/auth/login`, `/auth/logout`, `/auth/me`, `/auth/change-password`, `/employees/:id/account`, middleware `requireAuth`/`requireRole`/`requireBusinessAccess`, rate limiter login, serta tutup celah `TD-03` (`/requests/new` bagi owner).
- **Acceptance criteria**: Karyawan/POS yang memanggil endpoint Owner menerima `403`; akun nonaktif ditolak login `403`; tidak ada hash/token di response/log.
- **Testing requirements**: Automated negative RBAC integration tests pada 100% endpoint mutasi & baca sensitif.
- **Rollback plan**: Cabut rilis API & revert ke commit sebelumnya.
- **Status**: `NOT STARTED`

### `TASK-P0-03` — Transaksi Atomik Order, Payment, Cash, Sampah & Idempotency-Key
- **Module**: Orders, Payments, Cashbook, Trash & Audit
- **Description**: Memindahkan seluruh operasi inti (buat pesanan + pembulatan Rp1.000 + aturan Min 3 kg sesuai `DEC-001`, ubah status, KiloEditor, catat bayar, koreksi bayar, hapus beralasan + pembalikan kas + Sampah + Audit immutable, dan Tutup Kas Harian `cash_closings`) ke transaksi PostgreSQL ACID dengan `Idempotency-Key`.
- **Current condition**: `AS-IS` berjalan di `src/data/store.ts` & `admin.ts` (`localStorage`); belum ada `cash_closings` & `Idempotency-Key`.
- **Expected condition**: 100% perhitungan uang & nomor nota ditentukan di server dalam 1 transaksi atomik; double-click/putus jaringan tidak menghasilkan pesanan/kas ganda.
- **Priority**: `P0`
- **Dependencies**: `TASK-P0-01`, `TASK-P0-02`, `DEC-001` (Min 3 kg), `DEC-007` (4 aturan CRUD Admin).
- **Risk**: Kritis — bug pada transaksi uang langsung menimbulkan selisih kas.
- **Business impact**: Menjamin akurasi omzet, piutang, dan saldo kas setara atau lebih baik dari `LaundryApp`.
- **Implementation plan**: Implementasi endpoint `/orders*`, `/payments*`, `/cashbook*`, `/trash*`, `/audit`; terapkan unique partial index `cash_transactions` & tabel `idempotency_keys`; sambungkan frontend `src/data/*` ke API client.
- **Acceptance criteria**: Uji properti 300 langkah keseimbangan kas & uji double-submit `Idempotency-Key` lulus di PostgreSQL nyata.
- **Testing requirements**: Integration tests Vitest terhadap PostgreSQL test DB (happy path, DP+pelunasan, koreksi, hapus+pulihkan, duplikat key).
- **Rollback plan**: Rollback container API & restore backup pra-deploy.
- **Status**: `NOT STARTED`

### `TASK-P0-04` — Engine ESC/POS Bluetooth Thermal & Jalur Cetak Hybrid + Uji Fisik
- **Module**: Printing (`20-printing/`)
- **Description**: Mengembalikan paritas penuh cetak Bluetooth thermal 58/80 mm (`REG-01`, `REG-06`) dengan memporting generator ESC/POS `LaundryApp/bluetooth_receipt_printer.dart` (`GS v 0` logo raster, `GS ! 17` 2×2 Label Cucian, sanitasi ASCII) ke `src/lib/escpos.ts` dan menghubungkannya lewat bridge **RawBT Intent** (Tahap 1) / **Thin Android Wrapper** (Tahap 2).
- **Current condition**: `AS-IS` hanya `window.print()` CSS (`1.5em` label) tanpa koneksi Bluetooth Classic.
- **Expected condition**: Kasir mencetak Nota, Label 2×2, Tanda Terima, dan Cetak Uji 1-klik ke printer Bluetooth toko sesuai 13 Golden Receipt Reference tanpa pairing ulang dan tanpa cetak dobel.
- **Priority**: `P0`
- **Dependencies**: `DEC-002` (merek/tipe printer toko & pilihan RawBT vs Wrapper).
- **Risk**: Tinggi — blocker operasional kasir jika tidak kompatibel dengan printer fisik toko.
- **Business impact**: Menjaga kecepatan antrean kasir dan kualitas nota setara `LaundryApp`.
- **Implementation plan**: Bangun `src/lib/escpos.ts` + `PrintTransport` adapter (`rawbt` / `native-bridge` / `browser-pdf`) + kunci `_busy` + unit test byte ESC/POS + uji fisik 8 test case `PRT-01`..`PRT-08`.
- **Acceptance criteria**: 8/8 uji fisik printer di `20-printing/printing-testing-and-troubleshooting.md` berstatus `PASS` di perangkat toko.
- **Testing requirements**: Unit test byte ESC/POS + physical print test di HP kasir & printer thermal toko.
- **Rollback plan**: Fallback sementara ke `window.print()` PDF / tetap pakai APK `LaundryApp` sampai uji fisik lulus.
- **Status**: `NOT STARTED`

### `TASK-P0-05` — Migrasi Data Produksi (Supabase → `dandi-vps`), Off-Site Backup & Uji Restore
- **Module**: Database Migration, Storage & DR
- **Description**: Melakukan dry-run migrasi seluruh data produksi & file `attendance-photos` dari Supabase `LaundryApp` ke PostgreSQL staging di `dandi-vps`, memverifikasi rekonsiliasi 0 selisih, serta mengaktifkan off-site backup terenkripsi (`rclone`) + uji restore nyata.
- **Current condition**: Data produksi masih di Supabase; backup VPS baru lokal (`/srv/backups/`).
- **Expected condition**: Seluruh data historis (1.091+ pelanggan, 243+ pesanan, 202+ bayar, 214+ kas, foto) termigrasi utuh (0 selisih), backup harian tersalin off-site, dan restore teruji sukses.
- **Priority**: `P0`
- **Dependencies**: `TASK-P0-01`..`TASK-P0-03`, `TASK-P0-06`, `DEC-008`.
- **Risk**: Kritis — risiko data hilang atau saldo tidak cocok jika terburu-buru.
- **Business impact**: Melindungi 100% sejarah bisnis Idola Laundry.
- **Implementation plan**: Ekspor Supabase atas izin Owner → restore ke `idola_staging` → jalankan script transformasi (users + attendance 1-baris) → jalankan 13 poin checklist rekonsiliasi → setup `rclone` off-site → uji restore ke `idola_restore_test`.
- **Acceptance criteria**: 13/13 poin checklist rekonsiliasi di `07-database/backup-and-restore.md` berselisih `0`.
- **Testing requirements**: Automated reconciliation SQL script + dry-run restore test.
- **Rollback plan**: Supabase & APK `LaundryApp` tetap utuh selama proses; cutover batal otomatis jika selisih `!= 0`.
- **Status**: `NOT STARTED`

---

## PRIORITAS P1 — HIGH (Dibutuhkan Sebelum Pensiun APK Lama)

### `TASK-P1-01` — Redesign Modul Absensi + Storage Foto VPS Terproteksi
- **Module**: Attendance & File Storage (`18-roadmap/attendance-and-inventory-redesign.md`)
- **Description**: Implementasi tabel `attendance_records` 1 baris/shift (mendukung shift lewat tengah malam, grace period, izin/sakit/cuti/lupa absen), kompresi selfie client `<= 150 KB`, upload ke `/srv/storage/idola-one/attendance/`, endpoint baca terautentikasi, dan cron hapus foto `> 90 hari`.
- **Current condition**: `AS-IS` base64 di `localStorage` (`REG-04`); `LEGACY` 2 baris/hari limit 300.
- **Expected condition**: Foto absensi aman di disk VPS (di luar `/var/www/`), waktu dari server `Asia/Jakarta`, anti double check-in, teruji kamera fisik HP karyawan.
- **Priority**: `P1`
- **Dependencies**: `TASK-P0-01`, `TASK-P0-02`, `DEC-005`.
- **Risk**: Sedang — izin kamera browser pada variasi HP Android.
- **Business impact**: Pencatatan kehadiran akurat, adil, privat, dan hemat storage.
- **Implementation plan**: Buat migration `attendance_records` redesign, endpoint upload multipart + validasi MIME/magic bytes, endpoint `GET /files/attendance/:id`, cron retensi 90 hari, sambungkan `MyAttendancePage` & `AttendancePage`.
- **Acceptance criteria**: Foto tersimpan `<= 300 KB` di `/srv/storage`, akses tanpa login/role salah ditolak `401/403`, kamera HP toko berhasil check-in/out.
- **Testing requirements**: API integration test + uji fisik kamera HP karyawan (`TC-10`).
- **Rollback plan**: Nonaktifkan cron retensi & revert endpoint API.
- **Status**: `NOT STARTED`

### `TASK-P1-02` — Redesign Modul Stock & Inventory Ledger (`FOR UPDATE`)
- **Module**: Stock & Inventory (`18-roadmap/attendance-and-inventory-redesign.md`)
- **Description**: Implementasi master barang terkategori (`Bahan Cuci`/`Kemasan`/`Perlengkapan`), satuan dasar & konversi opsional, 5 tipe mutasi ledger (`PURCHASE`/`USAGE`/`WASTE`/`OPNAME`/`REVERSAL`) dengan row lock `SELECT ... FOR UPDATE`, serta metrik estimasi biaya bahan per kg.
- **Current condition**: `AS-IS` flat tanpa kategori/opname/row lock; `LEGACY` ada `FOR UPDATE` tapi tanpa kategori/opname/waste.
- **Expected condition**: Karyawan catat pemakaian 2 klik tanpa stok negatif/race condition; Owner mudah melakukan opname & memantau biaya bahan.
- **Priority**: `P1`
- **Dependencies**: `TASK-P0-01`, `TASK-P0-03`, `DEC-006`.
- **Risk**: Sedang — kompleksitas form jika satuan terlalu rumit (wajib jaga konversi tetap opsional).
- **Business impact**: Mencegah kehabisan bahan & kebocoran biaya detergen/kemasan.
- **Implementation plan**: Tambah migration additive inventory, bangun endpoint `/inventory*` dengan `FOR UPDATE`, hubungkan `PURCHASE`/`REVERSAL` ke `expenses` & `cash_transactions`, perbarui `InventoryPage.tsx`.
- **Acceptance criteria**: 2 request pemakaian paralel pada stok sisa 1 hanya meluluskan 1 transaksi (`TC-09`); pembelian & pembatalan menjaga saldo kas seimbang.
- **Testing requirements**: Concurrency SQL test + unit test konversi & opname.
- **Rollback plan**: Revert rilis API & UI; kolom baru bersifat additive sehingga tidak merusak data lama.
- **Status**: `NOT STARTED`

### `TASK-P1-03` — Integrasi Penuh Modul Layanan, Pelanggan, Tim, Shift, Pengajuan, Payroll, Proyek B2B, POS & Laporan SQL
- **Module**: Remaining Business Domains
- **Description**: Menghubungkan seluruh modul bisnis tersisa (`Services`, `Customers + Points`, `Employees`, `Shifts`, `Requests`, `Payroll + Incentives`, `Projects B2B`, `POS Minuman`, `Dashboard & Reports SQL aggregate`) dari client store ke Fastify API + PostgreSQL.
- **Current condition**: Seluruh UI sudah lengkap (`b1b6984`), masih membaca/menulis `localStorage`.
- **Expected condition**: 100% modul berjalan di atas PostgreSQL bersama; angka laporan web identik 100% dengan laporan Android untuk periode yang sama.
- **Priority**: `P1`
- **Dependencies**: `TASK-P0-01`..`TASK-P0-03`.
- **Risk**: Sedang — inkonsistensi definisi periode/filter antara Dashboard & Laporan.
- **Business impact**: Owner & seluruh tim dapat bekerja penuh tanpa membuka APK lama.
- **Implementation plan**: Implementasi endpoint modul per modul secara berurutan, ganti adapter `src/data/*` ke API client + TanStack Query, hapus ketergantungan `persist.ts` pada mode produksi.
- **Acceptance criteria**: Seluruh 36 halaman berfungsi penuh terhadap PostgreSQL staging; laporan periode cocok 0 selisih.
- **Testing requirements**: Integration tests per domain + Playwright E2E core flows.
- **Rollback plan**: Feature flag / rollback tag rilis sebelumnya.
- **Status**: `NOT STARTED`

---

## PRIORITAS P2 — MEDIUM (Kualitas, Realtime, PWA & Pemeliharaan)

### `TASK-P2-01` — SSE Realtime Update, PWA Service Worker & Web Push (VAPID)
- **Module**: Realtime & PWA
- **Description**: Menambahkan Server-Sent Events (`GET /api/v1/events` berbasis `LISTEN/NOTIFY` PG) untuk sinkronisasi live antar-HP kasir dan Owner, memasang Service Worker (`vite-plugin-pwa`) untuk asset cache & banner offline jelas, serta Web Push (VAPID gratis).
- **Current condition**: Tidak ada realtime antar-perangkat, tidak ada Service Worker (`NO_SERVICE_WORKER`), dan belum ada push notification (`REG-05`).
- **Expected condition**: Perubahan pesanan/pengajuan muncul live tanpa manual refresh; Owner mendapat push notification gratis tanpa Firebase.
- **Priority**: `P2`
- **Dependencies**: `TASK-P1-03`.
- **Risk**: Rendah–Sedang (harus pastikan Service Worker tidak meng-cache endpoint mutasi).
- **Business impact**: Mempercepat respon Owner atas pengajuan karyawan & piutang.
- **Implementation plan**: Tambah PG `NOTIFY` trigger + endpoint SSE + Workbox precache aset statis + VAPID push subscription.
- **Acceptance criteria**: Update pesanan di Tab A langsung terlihat di Tab B `< 3 detik`; offline banner muncul saat jaringan diputus; endpoint mutasi tidak pernah di-cache SW.
- **Testing requirements**: Playwright multi-tab test + uji offline browser.
- **Rollback plan**: Unregister Service Worker / nonaktifkan SSE fallback ke polling ringan.
- **Status**: `NOT STARTED`

### `TASK-P2-02` — Monitoring Kesehatan VPS, Alert Disk & Polish Teknis (`TD-01`..`TD-07`)
- **Module**: DevOps, Performance & UI Polish
- **Description**: Menambahkan cron alert healthcheck + disk `> 80%`, code splitting `React.lazy()` (`TD-04`), penyeragaman versi Node CI (`TD-05`), penambahan origin `https://idola-one.my.id` pada Google Contacts, serta 3 perbaikan visual kecil dari `audit/laporan-audit-2.md` (`TD-07`).
- **Current condition**: Chunk JS ~640 KB, beda versi Node CI `24` vs `22`, belum ada alert otomatis disk/down.
- **Expected condition**: Bundle awal lebih ringan, CI seragam, dan Owner langsung menerima peringatan bila layanan down atau disk `> 80%`.
- **Priority**: `P2`
- **Dependencies**: `TASK-P0-01`.
- **Risk**: Rendah.
- **Business impact**: Meningkatkan kecepatan muat di HP dan mencegah downtime mendadak.
- **Implementation plan**: Implementasi lazy routes di `router.tsx`, samakan `node-version` di workflow, pasang script monitoring cron di `dandi-vps`, rapikan 3 item UI minor.
- **Acceptance criteria**: Tidak ada chunk warning > 500 KB; CI hijau; simulasi alert healthcheck terkirim.
- **Testing requirements**: `npm run lint && npm test && npm run build` + visual audit `scripts/audit-shots.mjs`.
- **Rollback plan**: Revert commit.
- **Status**: `NOT STARTED`

---

## PRIORITAS P3 — OPTIONAL (Pengembangan Jangka Panjang Pasca-Stabil)

### `TASK-P3-01` — Kalkulator Kembalian Tunai, Slip Gaji Cetak/WA & Nota POS Minuman
- **Module**: UX Enhancements
- **Description**: Menambahkan kalkulator kembalian tunai di layar bayar (`DEC-009`), template slip gaji mingguan siap kirim WA/cetak, serta opsi cetak struk POS minuman jika dibutuhkan booth.
- **Current condition**: Belum tersedia di kedua repository.
- **Expected condition**: Membantu kecepatan kasir tunai dan transparansi slip gaji tanpa mengubah akuntansi kas.
- **Priority**: `P3`
- **Dependencies**: Phase I (Stabilisasi produksi selesai) + `DEC-009`.
- **Risk**: Sangat Rendah.
- **Business impact**: Kenyamanan tambahan pasca operasional stabil.
- **Implementation plan**: Tambah komponen UI non-intrusif di layar bayar, `PayrollPage`, dan `PosCashierPage`.
- **Acceptance criteria**: Kembalian dihitung tepat tanpa pernah mencatat `paid > total`; slip gaji cocok dengan `payroll_payments`.
- **Testing requirements**: Unit test + uji manual.
- **Rollback plan**: Revert commit.
- **Status**: `NOT STARTED`
