---
title: Employee & POS Cashier User Guide — Idola One
document_id: DOC-USR-003
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./getting-started.md
  - ./owner-guide.md
  - ../20-printing/printing-testing-and-troubleshooting.md
---

# Panduan Karyawan Laundry & Kasir POS — Idola One

## Bagian A — Panduan Karyawan Laundry

### 1. Menerima Pesanan Baru (`/orders/new`)
1. Pilih pelanggan lama atau gunakan **Tambah Cepat Pelanggan** (nama + nomor WA).
2. Pilih layanan kiloan/satuan/campuran (atau **Tambah Cepat Layanan** dengan harga sendiri bila diperlukan — sistem otomatis memperingatkan jika nama layanan sudah ada).
3. Isi berat (per `0,1 kg`) atau jumlah, pilih insentif karyawan (khusus sepatu/helm/tas), dan cek perkiraan total.
4. Pilih pembayaran (`Belum Bayar`, `DP`, atau `Lunas`) + metode (`Tunai`/`Transfer`/`QRIS`) → tekan **Simpan**.
5. Cetak **Nota Pelanggan** (serahkan ke pelanggan) dan **Label Cucian** (tempel di bungkus cucian).

### 2. Memperbarui Status, Pelunasan & Pengambilan (`/orders/:orderId`)
- Ubah status sesuai progres: `Diterima` → `Diproses` → `Siap Diambil` → `Diambil`.
- Saat status `Siap Diambil`, tekan tombol **WhatsApp** untuk mengirim pesan siap diambil otomatis ke pelanggan.
- Pelanggan **boleh** mengambil barang meski belum lunas; sisa tagihan akan tetap tercatat di daftar piutang. Saat melunasi, klik **Catat Pembayaran** dan cetak **Tanda Terima**.

### 3. Stok, Absensi, Pengajuan & Laporan Harian
- **Pemakaian Stok (`/inventory`)**: Catat bahan yang diambil untuk operasional harian.
- **Absensi (`/attendance/me`)**: Ambil selfie saat datang (**Absen Masuk**) dan sebelum pulang (**Absen Pulang**).
- **Jadwal & Pengajuan (`/shifts/me`, `/requests/new`, `/requests/me`)**: Cek jadwal mingguan atau kirim pengajuan (Izin, Kasbon, Stok, Lembur, atau **Lupa Absen** terstruktur).
- **Laporan Pembayaran (`/reports/payments`)**: Di akhir shift, kirim ringkasan pembayaran hari ini ke WhatsApp Owner.

---

## Bagian B — Panduan Kasir POS Minuman

1. Buka menu **Ringkasan (`/pos`)** lalu tekan **Buka Hari Jualan** sebelum melayani pembeli.
2. Masuk ke **Kasir (`/pos/cashier`)**, ketuk kartu produk minuman untuk memasukkan ke keranjang, pilih metode bayar, lalu tekan **Simpan Transaksi**.
3. Lihat daftar produk di **Produk (`/pos/products`)**.
4. Di akhir jam operasional booth, kembali ke `/pos` untuk melihat total omzet harian dan tekan **Tutup Hari Jualan**.
