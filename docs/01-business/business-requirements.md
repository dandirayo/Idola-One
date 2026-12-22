---
title: Business Requirements Document (BRD) — Idola One
document_id: DOC-BUS-003
version: 1.0.0
status: In Review
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./business-overview.md
  - ./business-rules.md
  - ../02-product/product-requirements-document.md
  - ../03-requirements/software-requirements-specification.md
---

# Business Requirements Document (BRD) — Idola One

## 1. Business Objectives
1. Menggantikan aplikasi Android Flutter (`LaundryApp`) dan `admin_dashboard_web` secara penuh dengan satu aplikasi web responsif (**Idola One**) di **`https://idola-one.my.id`**.
2. Memindahkan seluruh penyimpanan data produksi dari Supabase Cloud ke **PostgreSQL & storage mandiri di `dandi-vps`** tanpa kehilangan satu baris data pun.
3. Mempertahankan 100% kualitas cetak thermal & akurasi transaksi operasional yang sudah terbukti di `LaundryApp`, sekaligus meningkatkan kualitas modul **Absensi**, **Inventory**, dan **Kontrol Admin (Sampah/Audit/Backup)**.

## 2. Stakeholder Analysis

| Stakeholder | Peran | Kepentingan Utama | Frekuensi Pakai |
|---|---|---|---|
| **Owner (`dandirayo`)** | Pemilik bisnis & Product Owner | Akurasi kas/piutang, kemudahan pantau semua unit usaha dari laptop/HP, keamanan data, biaya infra rendah | Harian |
| **Karyawan Laundry** | Operator kasir & produksi | Input pesanan cepat (< 60 detik), cetak nota & label tanpa gagal, absensi & pengajuan mudah di HP | Harian (intensif) |
| **Kasir Minuman (POS)** | Operator booth minuman | Buka/tutup jualan harian & kasir cepat (< 30 detik), tampilan ringkas tanpa menu laundry | Harian |
| **Pelanggan Laundry** | Penerima nota & layanan *(non-login)* | Nota rapi, jelas nominal/sisa/status, pesan WhatsApp siap diambil akurat | Per transaksi |
| **Developer / AI Agent** | Pengembang & pemelihara | Dokumentasi tunggal akurat, kode modular & teruji, aturan bisnis tidak ambigu | Per iterasi |

## 3. Business Requirements Utama

| ID | Kebutuhan Bisnis | Prioritas | Status Saat Ini |
|---|---|---|---|
| `BRQ-01` | Seluruh transaksi pesanan, pembayaran, kas, dan poin konsisten 100% dengan baseline produksi | P0 | `PARTIAL` (UI/rumus ada, belum di PostgreSQL) |
| `BRQ-02` | Cetak nota pelanggan, label cucian 2×2, dan tanda terima berjalan stabil pada printer Bluetooth thermal toko | P0 | `GAP` (baru `window.print()`, belum ESC/POS bridge) |
| `BRQ-03` | Kontrol akses ketat per peran (`owner`/`employee`) dan unit usaha (`laundry`/`beverage`) ditegakkan di server | P0 | `GAP` (baru UI guard di `src/lib/access.ts`) |
| `BRQ-04` | Pembatalan/penghapusan transaksi uang oleh Owner wajib beralasan, membalik kas otomatis, dan meninggalkan Audit immutable + Sampah | P0 | `IMPLEMENTED` (di client store; `PLANNED` di DB) |
| `BRQ-05` | Redesign Absensi (1 record/shift, foto di VPS, retensi 90 hari, lupa absen terstruktur) | P1 | `PARTIAL` (UI siap; storage & server logic `TO-BE`) |
| `BRQ-06` | Redesign Inventory (kategori, pemakaian vs rusak/hilang, opname berkala, row lock stok) | P1 | `PLANNED` |
| `BRQ-07` | Operasional multi-usaha (Laundry + POS Minuman) terisolasi dalam 1 aplikasi | P1 | `IMPLEMENTED` (UI); `PLANNED` (DB) |
| `BRQ-08` | Sistem berjalan 100% self-hosted di `dandi-vps` dengan backup harian + off-site teruji | P0 | `PARTIAL` (VPS & cron siap; DB `Idola-One` & off-site `TO-BE`) |

## 4. Scope & Out of Scope (v1 Produksi)
- **In Scope**: Seluruh 16 area modul operasional laundry, POS minuman dasar, proyek B2B, payroll & insentif, absensi & inventory redesign, cetak thermal hybrid, migrasi data Supabase → `dandi-vps`.
- **Out of Scope (v1)**: Portal/aplikasi login pelanggan, penukaran poin online otomatis, pemesanan pickup online pelanggan, POS lanjutan (resep bahan otomatis, varian/topping, refund POS), aplikasi native iOS baru, dan komersialisasi multi-tenant SaaS.

## 5. Business KPI & Indikator Keberhasilan

| KPI | Target (`PROPOSED` / `DOCUMENTED`) | Cara Pengukuran | Status Pengukuran |
|---|---|---|---|
| Selisih rekonsiliasi kas & piutang saat pilot paralel | `0 Rupiah` (100% cocok dengan Android) | Checklist rekonsiliasi harian selama ≥ 1 minggu | `UNVERIFIED` |
| Waktu input pesanan laundry sederhana | `<= 60 detik` | Uji langsung dengan karyawan di HP toko | `UNVERIFIED` |
| Waktu transaksi POS minuman | `<= 30 detik` | Uji langsung dengan kasir booth | `UNVERIFIED` |
| Keberhasilan cetak nota & label tanpa pairing ulang | `>= 99%` percobaan cetak pertama | Log uji cetak fisik (min. 20 transaksi berurutan) | `UNVERIFIED` |
| Akses lintas peran / lintas usaha ilegal | `0 kasus` | Negative RBAC API test pada semua endpoint | `UNVERIFIED` |
| Kehilangan data saat cutover | `0 baris` | Perbandingan jumlah baris & agregat sebelum/sesudah migrasi | `UNVERIFIED` |

## 6. Dependencies, Assumptions & Business Risks
- **Dependencies**: Ketersediaan data ekspor Supabase `LaundryApp`, spesifikasi fisik printer thermal toko, kestabilan koneksi internet HP toko.
- **Assumptions**: Karyawan menggunakan HP Android di outlet; Owner menggunakan laptop & HP; `dandi-vps` tetap aktif 24/7.
- **Business Risks**: (1) Kegagalan cetak Bluetooth saat jam ramai → mitigasi: jalur RawBT/Wrapper + uji fisik sebelum cutover; (2) Data ganda saat masa paralel Android & web → mitigasi: dilarang menulis ke 2 DB berbeda; (3) Koneksi internet putus saat bayar → mitigasi: `Idempotency-Key` & status transaksi jelas.
