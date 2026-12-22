---
title: Use Cases Specification — Idola One
document_id: DOC-REQ-002
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./software-requirements-specification.md
  - ../01-business/business-process.md
  - ../15-diagrams/sequence-and-operations.md
---

# Use Cases Specification — Idola One

| UC ID | Nama Use Case | Aktor Utama | Prakondisi | Alur Utama Ringkas | Alur Alternatif / Eksepsi |
|---|---|---|---|---|---|
| `UC-01` | Login & Pilih Usaha | Owner, Karyawan | Akun aktif terdaftar | Buka `/sign-in` → autentikasi → muat daftar usaha aktif → jika > 1 usaha pilih di `/businesses` → masuk shell sesuai peran | Akun nonaktif ditolak; jika hanya 1 usaha langsung masuk `/dashboard` atau `/pos` |
| `UC-02` | Buat Pesanan Laundry | Karyawan Laundry, Owner | Login di usaha `laundry` | Buka `/orders/new` → pilih/tambah pelanggan → tambah layanan kiloan/satuan (+ tambah cepat layanan jika perlu) → pilih bayar awal & metode → Simpan → cetak Nota & Label | Deteksi duplikat layanan; tolak `paid > total`; jika jaringan putus (`TO-BE`) tampilkan pesan cek daftar sebelum retry |
| `UC-03` | Terima Pelunasan & Update Status | Karyawan Laundry, Owner | Pesanan non-`cancelled` ada | Buka `/orders/:id` → catat pembayaran sisa → perbarui status (`received`→`processing`→`ready`→`picked_up`) → kirim WA "Siap Diambil" / cetak Tanda Terima | Barang boleh diambil belum lunas (`picked_up` tetap catat piutang) |
| `UC-04` | Koreksi / Hapus Transaksi & Pulihkan Sampah | Owner | Login sebagai `owner` | Buka detail pesanan / Buku Kas → ubah pembayaran atau hapus dengan alasan wajib → sistem balik kas, catat Audit, pindah ke `/trash` → opsional pulihkan dari `/trash` | Hapus/pulihkan ditolak jika alasan kosong, data induk hilang, atau saldo/total melanggar batas |
| `UC-05` | Absensi Selfie & Lupa Absen | Karyawan, Owner | Login sebagai karyawan aktif | Buka `/attendance/me` → ambil selfie → Absen Masuk/Pulang; jika lupa, buka `/requests/new` pilih `Lupa Absen` → Owner review & setujui di `/requests/review` | Tolak absen ganda di hari/shift sama; tolak jam pulang sebelum jam masuk |
| `UC-06` | Kelola Stok & Pembelian Bahan | Owner, Karyawan | Login di usaha `laundry` | Karyawan catat `USAGE` saat ambil bahan; Owner catat `PURCHASE` (otomatis catat pengeluaran & kas), `WASTE`, atau `OPNAME` berkala | Tolak pemakaian jika stok tidak mencukupi (`< 0`) |
| `UC-07` | Bayar Gaji Mingguan & Insentif | Owner | Login sebagai `owner` | Buka `/payroll` → pilih periode mingguan atau daftar hak insentif (`status >= ready`) → konfirmasi bayar → catat pengeluaran & kas keluar | Cegah pembayaran ganda pada minggu/item yang sama; bisa dibatalkan beralasan |
| `UC-08` | Operasional Kasir POS Minuman | Kasir POS, Owner | Login di usaha `beverage` | Buka `/pos` → buka hari jualan → buka `/pos/cashier` → tambah produk ke keranjang → pilih metode bayar → simpan transaksi → tutup hari jualan | Transaksi ditolak jika hari jualan belum dibuka atau keranjang kosong |
| `UC-09` | Kelola Proyek Laundry B2B | Owner | Login sebagai `owner` | Buka `/projects` → buat proyek (target, tarif `KG`/`PIECE`) → tambah batch pengerjaan harian → catat pembayaran termin → selesaikan proyek | Ubah tarif ditolak setelah ada batch/bayar; hapus batch ditolak jika tagihan < nominal terbayar |
| `UC-10` | Backup, Export & Rekonsiliasi | Owner | Login sebagai `owner` | Buka `/backup` → unduh backup JSON / ekspor CSV → cek laporan di `/reports` & Buku Kas `/cashbook` (plus backup otomatis `pg_dump` di VPS `TO-BE`) | Restore JSON memvalidasi struktur & mencatat Audit |
