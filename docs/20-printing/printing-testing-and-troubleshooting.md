---
title: Printing Test Cases & Troubleshooting — Idola One
document_id: DOC-PRT-004
version: 1.0.0
status: In Review
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./printer-architecture-and-compatibility.md
  - ./golden-receipt-reference.md
---

# Printing Test Cases & Troubleshooting

## 1. Status Uji Otomatis & Katalog Uji Cetak Fisik

- **Automated Golden Master & Failure Regression (`PASS` — Development 2)**:
  - `src/lib/escpos.test.ts` (14 tests): verifikasi byte-for-byte ESC/POS (`1B 40`, `1B 4D 00`, `1D 21 11`, `1D 76 30 00`, `0A 0A 0A`), sanitasi injeksi ESC/POS, 58/80 mm wrapping, Nota Pelanggan, Label Cucian, Bukti Pengambilan, dan Cetak Tes.
  - `src/data/dev2-printer-regression.test.ts` (7 tests): simulasi printer offline, putus tengah (`uncertain`, no auto-retry), izin ditolak, timeout, double-click (`_busy`), RawBT URI, isolasi usaha, dan zero-mutation data bisnis.
- **Panduan & Checklist Pengukuran Fisik Lengkap**: Lihat [`../development/development-2/physical-printer-uat.md`](../development/development-2/physical-printer-uat.md).

| Test ID | Skenario | Kriteria Lulus | Status |
|---|---|---|---|
| `PRT-01` | Cetak Uji penggaris 32 kolom (58 mm) / 48 kolom (80 mm) | Angka `1..0` muat tepat 1 baris tanpa patah ke baris kedua | `NOT RUN` |
| `PRT-02` | Cetak Nota Pelanggan dengan logo raster | Logo tercetak hitam-putih bersih di tengah tanpa kotak hitam/berantakan | `NOT RUN` |
| `PRT-03` | Cetak Label Cucian (`GS ! 17` 2×2) | Nama pelanggan, berat/qty, `BAYAR: ...`, dan catatan tercetak 2×2 terbaca dari jarak 1 meter | `NOT RUN` |
| `PRT-04` | Cetak ulang nota 3× berturut-turut | Tidak membuat pesanan/pembayaran baru; isi nota identik | `NOT RUN` |
| `PRT-05` | Tekan tombol Cetak 2× cepat | Lock `_busy` mencegah struk keluar ganda | `NOT RUN` |
| `PRT-06` | Printer dimatikan saat akan mencetak | Pesanan tetap tersimpan di DB; tampil pesan error ramah; cetak ulang sukses setelah printer nyala tanpa pairing ulang | `NOT RUN` |
| `PRT-07` | Input catatan berisi emoji / karakter kontrol | Disanitasi ke ASCII aman; tidak mengacaukan mode printer | `NOT RUN` |
| `PRT-08` | Cetak 20 nota berturut-turut di HP toko | Minimal 99% sukses pada percobaan pertama tanpa putus koneksi | `NOT RUN` |

## 2. Panduan Troubleshooting Printer di Toko
- **Teks terpotong / patah aneh**: Jalankan **Cetak Uji** di `/settings/shop`; ganti pengaturan kertas antara `58 mm` dan `80 mm` hingga penggaris angka tepat 1 baris.
- **Printer tidak merespons**: Pastikan lampu daya printer menyala, kertas tidak habis, Bluetooth HP aktif, dan printer tidak sedang tersambung ke HP lain.
- **Cetakan gagal di tengah jalan**: Cek kertas terlebih dahulu sebelum menekan **Cetak Ulang** agar kertas tidak terbuang. Data transaksi **sudah aman** di sistem dan tidak perlu diinput ulang.
