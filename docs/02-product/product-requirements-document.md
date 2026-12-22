---
title: Product Requirements Document (PRD) — Idola One Web
document_id: DOC-PRD-001
version: 2.0.0
status: In Review
owner: dandirayo
created_at: 2026-11-16
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./feature-inventory.md
  - ./user-personas-and-journeys.md
  - ../01-business/business-rules.md
  - ../IMPLEMENTATION_ROADMAP.md
  - ../99-archive/01-PRD.md
---

# Product Requirements Document (PRD) — Idola One Web

> Dokumen ini mengonsolidasikan dan memperbarui [99-archive/01-PRD.md](../99-archive/01-PRD.md) sesuai keputusan self-hosted VPS (`dandi-vps`), domain resmi **`https://idola-one.my.id`**, serta hasil perbandingan lintas repositori dengan **`LaundryApp`** (Stage 2B).

---

## 1. Visi & Ringkasan Produk
**Idola One** menyatukan aplikasi Android Flutter (`laundry_app_flutter` `2.1.15+31`) dan dashboard owner (`admin_dashboard_web`) menjadi **satu aplikasi web responsif mobile-first** untuk operasional **Idola Laundry** dan unit usaha kecil milik owner yang sama (**POS Minuman**), didukung oleh **backend & PostgreSQL self-hosted di `dandi-vps`** tanpa ketergantungan pada Supabase Cloud.

## 2. Pengguna & Peran (`IMPLEMENTED` UI / `PLANNED` Backend)

| Peran | Unit Usaha | Perangkat Utama | Ringkasan Hak Akses |
|---|---|---|---|
| **Owner (`owner`)** | Semua usaha aktif (`laundry` & `beverage`) | Laptop & HP | Akses penuh: transaksi, harga, kategori, tim, shift, absensi, pengajuan, buku kas, gaji/insentif, laporan, Audit, Sampah, Backup, Kelola Usaha, Pengaturan. *(Tidak membuka halaman pribadi karyawan `/requests/me`, `/attendance/me`, `/shifts/me`.)* |
| **Karyawan Laundry (`employee`)** | Usaha `laundry` sesuai `business_members` aktif | HP / Tablet toko | Beranda karyawan, Pesanan & Pesanan Saya, Pelanggan, Layanan (baca saja), Stok (pemakaian), Absensi Selfie, Jadwal Saya, Pengajuan Saya, Laporan Pembayaran. |
| **Kasir / Anggota POS (`employee`)** | Usaha `beverage` sesuai `business_members` aktif | HP / Tablet booth | Ringkasan POS (buka/tutup hari jualan), Kasir POS, Produk POS. Terisolasi penuh dari menu laundry. |

> **Prinsip Keamanan Wajib (`TO-BE`)**: Penyembunyian menu di `src/lib/access.ts` hanya kenyamanan UI. Penegakan peran, `shop_id`, dan `business_id` **wajib** dilakukan di lapisan Backend API & PostgreSQL.

## 3. Prinsip Produk
1. **Satu Aplikasi, Satu Backend Bersama**: Tidak ada pemisahan repo/branch antara web kasir dan web admin.
2. **Server Penentu Angka Final (`TO-BE`)**: Total akhir, nomor nota, pembayaran, saldo kas, mutasi stok, dan poin dihitung dan divalidasi atomik di server/PostgreSQL (frontend hanya menampilkan perkiraan instan).
3. **Preserve What Works (`OWNER CONFIRMED`)**: Perilaku cetak thermal 58/80 mm, layout nota, dan akurasi transaksi `LaundryApp` menjadi baseline minimum yang tidak boleh turun kualitasnya.
4. **Redesign Terarah**: Modul **Absensi** dan **Inventory** dirancang ulang agar lebih akurat, mudah digunakan, dan tahan gangguan (lihat [18-roadmap/attendance-and-inventory-redesign.md](../18-roadmap/attendance-and-inventory-redesign.md)).
5. **Zero Data Loss**: Data produksi lama (1.091 pelanggan, 243 pesanan, 202 pembayaran, 214 kas, 194 layanan per baseline Nov 2026) wajib dimigrasikan dan direkonsiliasi 0 selisih sebelum APK lama dihentikan.

## 4. Ringkasan Modul Utama & Prioritas

| Kode | Modul | Prioritas | Status AS-IS (`b1b6984`) | Target Produksi (`TO-BE`) |
|---|---|---|---|---|
| `MOD-AUTH` | Autentikasi, Sesi & Pilih Usaha | **P0** | Mode pratinjau tanpa password | Login `argon2` + `HttpOnly` cookie + akun karyawan di API |
| `MOD-ORD` | Pesanan Laundry (Kiloan/Satuan/Campuran/KiloEditor) | **P0** | Lengkap di UI + 28 test | Terhubung transaksi SQL atomik + Idempotency-Key |
| `MOD-PAY` | Pembayaran, DP, Pelunasan, Koreksi & Hapus | **P0** | Lengkap di UI + Sampah | Transaksi SQL atomik + pembalikan kas + Audit immutable |
| `MOD-PRT` | Cetak Thermal 58/80 mm (Nota, Label 2×2, Tanda Terima) | **P0** | `window.print()` CSS (belum BT ESC/POS) | Engine byte ESC/POS + jalur RawBT / Thin Wrapper + uji fisik |
| `MOD-CSH` | Buku Kas, Pengeluaran, Kas Manual & Tutup Kas | **P0** | Lengkap kecuali `cash_closings` | Ledger SQL tunggal + Tutup Kas Harian |
| `MOD-CUS` | Pelanggan, Poin & Google Contacts | **P1** | Lengkap di UI (Google People API) | PostgreSQL + origin `https://idola-one.my.id` |
| `MOD-SRV` | Katalog Layanan (161+) & Manajemen Kategori | **P1** | Lengkap di UI (`e035ac0`, `b1b6984`) | PostgreSQL dengan snapshot harga historis |
| `MOD-ATT` | Absensi Selfie & Jadwal Shift | **P1** | UI 1-baris/hari, foto di `localStorage` | Redesign: storage VPS, kompresi, retensi 90 hari, status lengkap |
| `MOD-INV` | Stok Bahan & Pembelian | **P1** | UI dasar + batal beli | Redesign: kategori, konversi opsional, `WASTE`/`OPNAME`, `FOR UPDATE` |
| `MOD-REQ` | Pusat Pengajuan Karyawan (termasuk Lupa Absen) | **P1** | Lengkap di UI | Terhubung API + notifikasi realtime |
| `MOD-PAYR` | Gaji Mingguan & Insentif Item | **P1** | Lengkap di UI | Terhubung SQL atomik + rekap absensi |
| `MOD-POS` | POS Minuman Multi-Usaha | **P1** | Lengkap di UI (3 halaman) | Terhubung tabel `pos_*` terisolasi per `business_id` |
| `MOD-PRJ` | Proyek Laundry B2B | **P2** | Lengkap di UI | Terhubung tabel `laundry_projects*` |
| `MOD-RPT` | Dashboard KPI, Laporan & Ekspor CSV/Backup | **P1** | Lengkap di UI (data lokal) | Aggregate SQL server + backup `pg_dump` + off-site |
| `MOD-AUD` | Audit Trail, Sampah (Trash) & Notifikasi | **P1** | Lengkap di UI (tanpa push/realtime) | Audit immutable di DB + SSE Realtime + Web Push |

## 5. Rencana Rilis & Kriteria Sukses
Detail tahapan lengkap (`Phase A` s.d. `Phase I`) beserta kriteria *Definition of Done* ada di [IMPLEMENTATION_ROADMAP.md](../IMPLEMENTATION_ROADMAP.md) dan [PRODUCTION_READINESS.md](../PRODUCTION_READINESS.md).
