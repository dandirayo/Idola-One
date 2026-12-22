---
title: User Personas, User Stories, User Journeys & Acceptance Criteria — Idola One
document_id: DOC-PRD-003
version: 1.0.0
status: In Review
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./product-requirements-document.md
  - ../01-business/business-process.md
  - ../12-testing/test-cases-and-uat.md
---

# User Personas, User Stories, Journeys & Acceptance Criteria

## 1. User Personas

| Persona | Peran Sistem | Perangkat | Kebutuhan Kritis | Titik Friksi Utama |
|---|---|---|---|---|
| **Pak/Mas Dandi (Owner)** | `owner` | Laptop + Smartphone | Pantau semua usaha dalam 1 menit, kontrol kas/piutang tanpa bocor, koreksi salah input tanpa merusak saldo, backup mandiri | Tidak mau bolak-balik APK & web admin yang tidak lengkap |
| **Rina / Dika (Karyawan Laundry)** | `employee` (`laundry`) | HP Android toko | Buat pesanan cepat 1 tangan (< 60 detik), cetak nota & label Bluetooth 1 klik tanpa ribet, absensi cepat, ajukan stok/kasbon | Gagal cetak Bluetooth, harus pairing ulang, atau salah hitung kiloan |
| **Sari (Kasir Booth Minuman)** | `employee` (`beverage`) | HP Android booth | Buka jualan, input keranjang & bayar (< 30 detik), layar bersih tanpa menu laundry | Tampilan terlalu ramai / tombol kekecilan saat ramai pembeli |

---

## 2. User Stories & Acceptance Criteria (Gherkin)

### `US-001` — Pembuatan Pesanan Laundry & Pembulatan Otomatis
- **As a** Karyawan Laundry, **I want to** mencatat pesanan kiloan/satuan/campuran dengan cepat dan otomatis menghitung total + pembulatan, **so that** tidak terjadi salah hitung di kasir.
- **Acceptance Criteria**:
  - **Given** kasir membuka `/orders/new` dan memilih pelanggan aktif serta layanan `Cuci Setrika Reguler` (`3,7 kg × Rp8.000`),
  - **When** kasir memilih DP `Rp20.000` (Tunai) dan menekan Simpan,
  - **Then** sistem membuat pesanan berstatus `Diterima` dengan total `Rp30.000` (`Pembulatan +Rp400`), `paid = Rp20.000`, `sisa = Rp10.000`, status bayar `DP`, dan mencatat kas masuk `+Rp20.000` Tunai tepat 1 kali.

### `US-002` — Cetak Nota Pelanggan & Label Cucian ke Printer Bluetooth (`TO-BE`)
- **As a** Karyawan Laundry, **I want to** mencetak Nota Pelanggan dan Label Cucian 2×2 ke printer thermal Bluetooth toko dengan 1 klik tanpa pairing ulang, **so that** antrean pelanggan cepat terlayani.
- **Acceptance Criteria**:
  - **Given** pesanan baru tersimpan dan printer thermal Bluetooth toko sudah pernah dipilih,
  - **When** kasir menekan tombol **Cetak Nota** atau **Cetak Label**,
  - **Then** printer mencetak output ESC/POS sesuai Golden Receipt Reference (`58 mm` 32 kolom atau `80 mm` 48 kolom) tanpa teks terpotong, tanpa membuat pesanan ganda saat cetak ulang, dan menampilkan pesan error jelas jika printer mati/terputus.

### `US-003` — Pengambilan Barang Belum Lunas (Pemisahan Status)
- **As a** Karyawan Laundry, **I want to** menandai pesanan `Siap Diambil` menjadi `Diambil` meski pelanggan belum melunasi, **so that** pergerakan fisik cucian tetap akurat sambil piutang tetap tercatat.
- **Acceptance Criteria**:
  - **Given** pesanan berstatus `ready` dengan sisa tagihan `Rp15.000`,
  - **When** kasir menandai pesanan `Diambil`,
  - **Then** status pesanan berubah ke `picked_up`, status bayar tetap `DP`/`Belum Bayar`, sisa `Rp15.000` tetap muncul di daftar piutang, dan tanda terima menampilkan label `BELUM LUNAS`.

### `US-004` — Koreksi & Penghapusan Pesanan oleh Owner dengan Keseimbangan Kas
- **As an** Owner, **I want to** mengoreksi pembayaran atau menghapus pesanan bermasalah dengan alasan wajib dan opsi pemulihan di Sampah, **so that** saldo kas selalu akurat dan setiap perubahan dapat diaudit.
- **Acceptance Criteria**:
  - **Given** Owner membuka detail pesanan yang sudah dibayar `Rp30.000` dan menekan Hapus,
  - **When** Owner mengisi alasan wajib dan mengonfirmasi,
  - **Then** pesanan berpindah ke `/trash`, baris kas masuk `+Rp30.000` terkait dibalik otomatis sehingga saldo kas berkurang tepat `Rp30.000`, salinan data tersimpan di `/audit`, dan jika dipulihkan dari `/trash` saldo kembali konsisten.

### `US-005` — Absensi Selfie & Pengajuan Lupa Absen (`TO-BE`)
- **As a** Karyawan, **I want to** melakukan absen masuk/pulang dengan foto selfie atau mengajukan koreksi Lupa Absen saat terlewat, **so that** kehadiran saya tercatat adil dan transparan.
- **Acceptance Criteria**:
  - **Given** karyawan aktif membuka `/attendance/me` pada jam kerja,
  - **When** karyawan mengambil selfie dan menekan Absen Masuk,
  - **Then** sistem mencatat 1 record kehadiran memakai waktu server (`Asia/Jakarta`), mengompresi & menyimpan foto di storage server (`TO-BE`), menghitung keterlambatan dari jadwal shift, dan menolak absen masuk kedua pada shift yang sama.

### `US-006` — Transaksi Cepat POS Minuman Terisolasi
- **As a** Kasir Minuman, **I want to** membuka hari berjualan dan mencatat transaksi POS tanpa melihat menu laundry, **so that** operasional booth cepat dan data keuangan tidak tercampur.
- **Acceptance Criteria**:
  - **Given** akun karyawan hanya menjadi anggota aktif usaha `beverage`,
  - **When** karyawan login,
  - **Then** sistem langsung mengarahkan ke shell POS (`/pos`), menolak akses ke `/orders` atau `/cashbook` (baik UI maupun API `403`), dan transaksi POS tercatat terpisah dengan `business_id` usaha minuman.
