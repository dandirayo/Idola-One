---
title: Business Overview — Idola One
document_id: DOC-BUS-001
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./business-model-canvas.md
  - ./business-requirements.md
  - ./business-process.md
  - ../02-product/product-requirements-document.md
---

# Business Overview — Idola One

## 1. Apa Itu Idola One
**Idola One** adalah sistem manajemen operasional, kasir, keuangan, dan tim multi-usaha yang dikembangkan khusus untuk **Idola Laundry** serta unit usaha kecil milik pemilik yang sama (saat ini **booth minuman / POS**). (`DOCUMENTED`, `IMPLEMENTED` pada frontend).

## 2. Latar Belakang & Permasalahan yang Diselesaikan (`LEGACY` → `TO-BE`)
Sebelumnya, operasional berjalan di repositori `LaundryApp` dengan dua aplikasi terpisah: aplikasi Android Flutter (`laundry_app_flutter` `2.1.15+31`) dan dashboard web khusus owner (`admin_dashboard_web`) yang bergantung pada layanan cloud Supabase.

| Masalah Bisnis (`LEGACY`) | Dampak Operasional | Solusi Idola One (`TO-BE`) |
|---|---|---|
| Dua basis kode terpisah (Flutter & React) | Fitur tidak seragam; dashboard web tertinggal (tanpa POS, absensi, payroll, poin) | Satu aplikasi web responsif untuk Owner, Karyawan Laundry, dan Kasir POS |
| Distribusi lewat file APK | Karyawan harus install manual; risiko versi lama masih dipakai di toko | Update instan saat halaman dimuat ulang (`https://idola-one.my.id`) |
| Ketergantungan layanan cloud berlangganan (Supabase) | Risiko batas kuota/biaya langganan pihak ketiga | Self-hosted mandiri di VPS pribadi **`dandi-vps`** (PostgreSQL + API + storage sendiri) |
| Keterbatasan perangkat (hanya Android) | Owner tidak leluasa mengelola seluruh operasional dari laptop/iOS | Berjalan di browser modern apa pun + dukungan PWA |

## 3. Tujuan Bisnis
1. Menyatukan seluruh operasional harian Idola Laundry dan unit usaha POS dalam satu aplikasi web yang stabil, cepat, dan mudah dipelajari karyawan baru.
2. Menjaga **100% integritas data historis produksi** (per catatan baseline `99-archive/01-PRD.md`: 1.091 pelanggan, 243 pesanan, 202 pembayaran, 214 transaksi kas, 194 layanan) tanpa selisih saldo saat perpindahan.
3. Mempertahankan perilaku operasional penting dari aplikasi lama (terutama **hasil cetak thermal 58/80 mm**, format nota, dan alur transaksi), sambil menyempurnakan **Absensi** dan **Inventory**.
4. Memberikan kendali penuh kepada Owner atas keuangan, kas, koreksi/penghapusan beralasan (dengan Audit & Sampah), serta analitik kinerja usaha.

## 4. Target Pengguna & Nilai Bisnis
- **Owner / Pemilik Usaha (`owner`)**: Mengawasi seluruh unit usaha dari laptop maupun HP, mengatur harga & tim, menyetujui pengajuan, merekonsiliasi kas & laporan, serta mengaudit perubahan penting.
- **Karyawan Laundry (`employee` — jenis usaha `laundry`)**: Menerima cucian, menimbang, menghitung otomatis tanpa salah, mencetak nota & label cucian, mencatat pembayaran/pelunasan, memakai stok, dan absensi selfie dari HP toko.
- **Kasir / Karyawan Minuman (`employee` — jenis usaha `beverage`)**: Membuka/menutup hari berjualan dan mencatat transaksi POS cepat (< 30 detik) terisolasi dari data laundry.

## 5. Ruang Lingkup Aktivitas Operasional Utama
1. **Operasional Laundry**: Penerimaan kiloan/satuan/campuran, pelacakan status pengerjaan, pembayaran DP/lunas/piutang, pengambilan, cetak nota/label/tanda terima, notifikasi WhatsApp, poin pelanggan, dan proyek B2B borongan.
2. **Keuangan & Kontrol**: Buku kas terpadu (otomatis + kas manual + saldo awal), pengeluaran operasional, tutup kas harian (`TO-BE`), laporan periode, Audit Trail immutable, Sampah (soft delete/restore), dan backup.
3. **Manajemen Tim & Bahan**: Jadwal shift mingguan, absensi selfie & pengajuan lupa absen/kasbon/izin/stok, gaji mingguan, insentif item khusus (sepatu/helm/tas), serta pencatatan stok bahan cuci & kemasan.
4. **Unit Usaha Tambahan (POS Minuman)**: Katalog produk, buka/tutup hari jualan, dan kasir cepat dengan pemisahan data usaha (`business_id`).

## 6. Manfaat Digitalisasi bagi Usaha Laundry
- Mengurangi kesalahan hitung kiloan/satuan dan pembulatan manual di kasir.
- Menghilangkan kebocoran pencatatan piutang (pesanan belum lunas selalu terlihat jelas meski barang sudah diambil).
- Mempercepat rekonsiliasi uang tunai, transfer, dan QRIS di akhir hari.
- Menjaga riwayat pelanggan, alamat, nomor WhatsApp, dan histori transaksi jangka panjang secara mandiri di server milik sendiri.
