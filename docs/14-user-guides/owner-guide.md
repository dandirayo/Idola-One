---
title: Owner & Admin User Guide — Idola One
document_id: DOC-USR-002
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./getting-started.md
  - ./employee-and-cashier-guide.md
  - ../01-business/business-rules.md
---

# Panduan Owner / Admin — Idola One

Peran **Owner** juga bertindak sebagai **Admin** dengan kendali penuh lintas seluruh unit usaha.

## 1. Pantau Harian & Keuangan
- **Beranda (`/dashboard`)**: Lihat KPI pemasukan, pesanan aktif, piutang belum lunas, grafik omzet, dan kalender aktivitas.
- **Buku Kas (`/cashbook`)**: Tinjau seluruh kas masuk/keluar per metode (`Tunai`, `Transfer`, `QRIS`), tambah **Kas Manual** (gunakan kategori `Saldo Awal` untuk modal pembuka agar tidak tercampur sebagai omzet), serta koreksi/hapus entri dengan alasan wajib.
- **Laporan (`/reports`)**: Filter periode (`Hari ini`, `Kemarin`, `Minggu ini`, `Bulan ini`, `Rentang bebas`), lihat transaksi terbesar, dan ekspor CSV.

## 2. Koreksi, Hapus Aman & Sampah
- **Ubah Layanan Kiloan**: Di detail pesanan berstatus `Diterima`/`Diproses`, gunakan panel ubah layanan kiloan (total baru tidak boleh kurang dari nominal sudah dibayar).
- **Koreksi / Batal Pembayaran & Hapus Pesanan**: Isi alasan wajib pada dialog konfirmasi. Sistem otomatis membalik kas terkait, mencatat salinan di **Audit (`/audit`)**, dan memindahkan data ke **Sampah (`/trash`)**.
- **Pulihkan Data (`/trash`)**: Buka Sampah untuk mengembalikan data yang terhapus tidak sengaja (sistem otomatis memvalidasi integritas ID dan relasi induk).

## 3. Master Data, Tim & Pengaturan
- **Layanan & Harga (`/services`)**: Tambah/ubah/nonaktifkan 161+ layanan serta tambah/ubah/hapus/pindah kategori layanan. Perubahan harga tidak mengubah nota lama.
- **Pelanggan (`/customers`)**: Kelola pelanggan, cek poin, dan (opsional) hubungkan **Google Contacts** untuk sinkronisasi 2 arah.
- **Tim, Shift, Absensi, Pengajuan & Gaji**: Kelola karyawan (`/employees`), atur jadwal 24 jam (`/shifts`), pantau & koreksi absensi (`/attendance`), setujui/bayar pengajuan (`/requests/review`), dan bayar gaji mingguan serta insentif sepatu/helm/tas (`/payroll`).
- **Stok & Proyek B2B**: Catat pembelian/koreksi stok (`/inventory`) dan kelola proyek borongan instansi (`/projects`).
- **Kontrol Sistem**: Backup/Restore JSON & ekspor CSV (`/backup`), kelola usaha & keanggotaan tim (`/businesses/manage`), serta atur profil toko, footer nota, lebar kertas `58/80 mm`, dan Cetak Uji (`/settings/shop`).
