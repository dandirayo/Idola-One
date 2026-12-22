---
title: Feature Inventory — Idola One
document_id: DOC-PRD-002
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./product-requirements-document.md
  - ../FEATURE_PARITY_MATRIX.md
  - ../05-frontend/frontend-overview.md
---

# Feature Inventory — Idola One

Inventaris lengkap seluruh **36 halaman (`src/pages/*.tsx`)** dan kapabilitas aktual pada commit `b1b6984` (`IMPLEMENTED` pada frontend, lengkap dengan status backend `TO-BE`).

| Feature ID | Modul | Halaman / Fitur | Route (`src/app/router.tsx`) | Aktor | Status Frontend (`AS-IS`) | Status Backend (`TO-BE`) |
|---|---|---|---|---|---|---|
| `FT-01` | Auth | Login (Mode Pratinjau) | `/sign-in` | Semua | `IMPLEMENTED` (tanpa password) | `PLANNED` (`argon2` + cookie) |
| `FT-02` | Auth | Pilih Unit Usaha | `/businesses` | Semua | `IMPLEMENTED` | `PLANNED` |
| `FT-03` | Dashboard | Beranda Owner / Karyawan | `/dashboard` | Owner, Karyawan | `IMPLEMENTED` | `PLANNED` (SQL aggregate) |
| `FT-04` | Order | Daftar Pesanan & Pesanan Saya | `/orders`, `/orders/me` | Owner, Karyawan | `IMPLEMENTED` (4 mode daftar) | `PLANNED` |
| `FT-05` | Order | Buat Pesanan Baru + Tambah Cepat Layanan & Deteksi Duplikat | `/orders/new` | Owner, Karyawan | `IMPLEMENTED` (`b1b6984`) | `PLANNED` |
| `FT-06` | Order | Detail Pesanan, Status, Bayar, KiloEditor, Insentif, WA, Cetak | `/orders/:orderId` | Owner, Karyawan | `IMPLEMENTED` (cetak CSS only) | `PLANNED` (+ ESC/POS bridge) |
| `FT-07` | Customer | Daftar Pelanggan + Google Contacts Sync | `/customers` | Owner, Karyawan | `IMPLEMENTED` | `PLANNED` |
| `FT-08` | Customer | Detail Pelanggan, Histori & Poin | `/customers/:customerId` | Owner, Karyawan | `IMPLEMENTED` | `PLANNED` |
| `FT-09` | Services | Katalog 161+ Layanan & Manajemen Kategori | `/services` | Owner (CRUD), Karyawan (Read) | `IMPLEMENTED` (`e035ac0`) | `PLANNED` |
| `FT-10` | Inventory | Stok Bahan, Beli, Pakai & Koreksi | `/inventory` | Owner, Karyawan (pakai) | `IMPLEMENTED` (dasar) | `REDESIGN` (`FOR UPDATE` + opname) |
| `FT-11` | Finance | Buku Kas, Kas Manual & Saldo Awal | `/cashbook` | Owner | `IMPLEMENTED` (tanpa tutup kas) | `PLANNED` (+ `cash_closings`) |
| `FT-12` | Reports | Laporan Keuangan, Transaksi Terbesar & Export CSV | `/reports` | Owner | `IMPLEMENTED` (`8785bd5`) | `PLANNED` |
| `FT-13` | Reports | Laporan Pembayaran Karyawan + Kirim WA Owner | `/reports/payments` | Owner, Karyawan | `IMPLEMENTED` | `PLANNED` |
| `FT-14` | Requests | Review Pengajuan Karyawan (Filter Mobile) | `/requests/review` | Owner | `IMPLEMENTED` (`21bf297`) | `PLANNED` |
| `FT-15` | Requests | Buat Pengajuan Terstruktur (termasuk Lupa Absen) & Pengajuan Saya | `/requests/new`, `/requests/me` | Karyawan *(Owner di UI preview)* | `IMPLEMENTED` (`d924ee9`) | `PLANNED` |
| `FT-16` | HR | Data Tim Karyawan | `/employees` | Owner | `IMPLEMENTED` (tanpa login akun) | `PLANNED` (kelola akun login) |
| `FT-17` | HR | Jadwal Shift Mingguan & Jadwal Saya | `/shifts`, `/shifts/me` | Owner, Karyawan | `IMPLEMENTED` (24 jam `TimeField`) | `PLANNED` |
| `FT-18` | Attendance | Monitoring & Koreksi Absensi + Absensi Selfie Saya | `/attendance`, `/attendance/me` | Owner, Karyawan | `IMPLEMENTED` (foto `localStorage`) | `REDESIGN` (storage VPS + retensi) |
| `FT-19` | Payroll | Gaji Mingguan & Pembayaran Insentif | `/payroll` | Owner | `IMPLEMENTED` | `PLANNED` |
| `FT-20` | Projects | Proyek Laundry B2B (Target, Batch, Pembayaran) | `/projects` | Owner | `IMPLEMENTED` | `PLANNED` |
| `FT-21` | Control | Audit Trail Immutable | `/audit` | Owner | `IMPLEMENTED` | `PLANNED` (paginasi server) |
| `FT-22` | Control | Sampah (Soft Delete, Restore & Hapus Permanen) | `/trash` | Owner | `IMPLEMENTED` | `PLANNED` |
| `FT-23` | Control | Backup/Restore JSON & Export CSV | `/backup` | Owner | `IMPLEMENTED` | `PLANNED` (+ server `pg_dump`) |
| `FT-24` | Control | Kelola Usaha & Keanggotaan Tim | `/businesses/manage` | Owner | `IMPLEMENTED` | `PLANNED` |
| `FT-25` | Settings | Pengaturan Toko, Nota, Kertas 58/80 mm & Cetak Uji | `/settings/shop` | Owner | `IMPLEMENTED` | `PLANNED` |
| `FT-26` | Common | Notifikasi In-App & Profil Pengguna | `/notifications`, `/profile` | Semua | `IMPLEMENTED` (tanpa push/ganti password) | `PLANNED` (SSE + Web Push + ganti password) |
| `FT-27` | POS | Ringkasan POS (Buka/Tutup Hari), Kasir & Produk Minuman | `/pos`, `/pos/cashier`, `/pos/products` | Owner, Anggota POS | `IMPLEMENTED` | `PLANNED` |
| `FT-28` | System | Penjaga Akses & Halaman 404 | `AccessDeniedPage`, `NotFoundPage` | Semua | `IMPLEMENTED` | `PLANNED` (API 403/404) |
