---
title: Golden Receipt Reference (13 Monospace Baselines) — Idola One
document_id: DOC-PRT-003
version: 1.0.0
status: In Review
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./receipt-specification.md
  - ./printing-testing-and-troubleshooting.md
---

# Golden Receipt Reference (13 Skenario Acuan)

> **Status Pengujian**: Seluruh 13 contoh di bawah adalah **SIMULASI MONOSPACE BERDASARKAN SOURCE CODE** (`LaundryApp/receipt_preview_sheet.dart` + `Idola-One/src/lib/receipt.ts`) menggunakan data sintetis. **BELUM DIUJI CETAK FISIK PADA PRINTER THERMAL.** Setelah Phase C selesai, hasil cetak fisik harus dibandingkan 1-per-1 terhadap baseline ini.

---

## 1. Laundry Kiloan Sederhana (58 mm — 32 col) — `3,7 kg × Rp8.000` (Pembulatan +Rp400, Lunas)
```text
         [LOGO RASTER]
         IDOLA LAUNDRY
     Jl. Contoh Laundry No.1
          0812-0000-0000
--------------------------------
           NOTA LUNAS
--------------------------------
No. Nota          IDL-261222-001
Tgl Masuk     22 Des 2026, 09:00
Pelanggan: Budi Santoso
Kasir: Rina
--------------------------------
Cuci Setrika Reguler
  3,7 kg x Rp8.000      Rp29.600
--------------------------------
Subtotal                Rp29.600
Pembulatan                +Rp400
TOTAL                   Rp30.000
Dibayar                 Rp30.000
Sisa                         Rp0
Status Bayar               LUNAS
--------------------------------
Simpan nota ini sebagai bukti
            pesanan.
```

## 2. Laundry Satuan (58 mm — 32 col) — `3 pcs × Rp15.000` (Belum Bayar)
```text
         [LOGO RASTER]
         IDOLA LAUNDRY
--------------------------------
          NOTA PESANAN
--------------------------------
No. Nota          IDL-261222-002
Tgl Masuk     22 Des 2026, 09:10
Pelanggan: Ani Lestari
Kasir: Rina
--------------------------------
Bed Cover Sedang
  3 pcs x Rp15.000      Rp45.000
--------------------------------
TOTAL                   Rp45.000
Dibayar                      Rp0
Sisa                    Rp45.000
Status Bayar         BELUM BAYAR
--------------------------------
Simpan nota ini sebagai bukti
            pesanan.
```

## 3. Laundry Campuran (58 mm — 32 col) — `2,5 kg × Rp8.000 + 2 pcs × Rp12.000` *(Model Opsi B `DEC-001`)*
```text
         IDOLA LAUNDRY
--------------------------------
          NOTA PESANAN
--------------------------------
No. Nota          IDL-261222-003
Pelanggan: Dedi Pratama
--------------------------------
Cuci Setrika Reguler
  2,5 kg x Rp8.000      Rp20.000
Cuci Kemeja Satuan
  2 pcs x Rp12.000      Rp24.000
--------------------------------
Minimal 3 kg             Rp4.000
TOTAL                   Rp48.000
Dibayar                 Rp20.000
Sisa                    Rp28.000
Status Bayar                  DP
```
*(Catatan: Jika `DEC-001` memilih Opsi A `LaundryApp`, input `2,5 kg` ditolak kecuali override → Total `Rp44.000` tanpa baris `Minimal 3 kg`.)*

## 4. Pelanggan Nama Panjang (58 mm — 32 col, Word-Wrap Aman)
```text
Pelanggan: Muhammad Rizky
Fadillah Kusumawardhana Putra
```

## 5. Nama Layanan Panjang (58 mm — 32 col, Word-Wrap Tanpa Potong Nominal)
```text
Cuci Sepatu Suede / Nubuck
Deep Clean Khusus Warna Cerah
  1 pasang x Rp45.000   Rp45.000
```

## 6. Multiple Item (58 mm — 32 col)
```text
Cuci Setrika Express
  4,2 kg x Rp10.000     Rp42.000
Cuci Helm Full Face
  1 pcs x Rp25.000      Rp25.000
Karpet Tebal (Per m2)
  2,5 m2 x Rp15.000     Rp37.500
--------------------------------
Subtotal               Rp104.500
Pembulatan                +Rp500
TOTAL                  Rp105.000
```

## 7. Pembayaran DP (`Total Rp50.000, DP Rp20.000`)
```text
TOTAL                   Rp50.000
Dibayar                 Rp20.000
Sisa                    Rp30.000
Status Bayar                  DP
```

## 8. Pembayaran Lunas (`Total Rp50.000, Dibayar Rp50.000`)
```text
           NOTA LUNAS
...
TOTAL                   Rp50.000
Dibayar                 Rp50.000
Sisa                         Rp0
Status Bayar               LUNAS
```

## 9. Pelunasan (Cetak Nota Setelah Cicilan Kedua Rp30.000)
```text
           NOTA LUNAS
No. Nota          IDL-261222-007
TOTAL                   Rp50.000
Dibayar                 Rp50.000
Sisa                         Rp0
Status Bayar               LUNAS
```

## 10. Label Cucian (58 mm — Baseline `LaundryApp` 2×2 `GS ! 17` = 16 col untuk baris besar)
```text
  LABEL CUCIAN      [2x2 Bold Center]
--------------------------------
IDL-261222-001      [1x Bold Center]
BUDI SANTOSO        [2x2 Bold Center]
--------------------------------
BERAT / JUMLAH
3,7 KG              [2x2 Bold]
Cuci Setrika Reguler
1 PASANG            [2x2 Bold]
Cuci Sepatu Kanvas
--------------------------------
BAYAR: DP           [2x2 Bold]
SISA                    Rp10.000
Masuk         22 Des 2026, 09:00
--------------------------------
CATATAN
PISAH BAJU PUTIH    [2x2 Bold]
```

## 11. Bukti / Tanda Terima Pengambilan (58 mm — Kasus Diambil Belum Lunas)
```text
         IDOLA LAUNDRY
--------------------------------
    TANDA TERIMA PENGAMBILAN
--------------------------------
No. Nota          IDL-261222-003
Pelanggan: Dedi Pratama
2,5 kg Cuci Setrika Reguler, 2
pcs Cuci Kemeja Satuan
Diambil       23 Des 2026, 16:00
--------------------------------
Total                   Rp48.000
Dibayar                 Rp20.000
Sisa                    Rp28.000
Status Barang      SUDAH DIAMBIL
          BELUM LUNAS
--------------------------------

Penerima: ____________

Bukti barang telah diterima
           pelanggan.
```

## 12. Cetak Uji 58 mm (32 Kolom — Penggaris Kalibrasi)
```text
           CETAK UJI
     Kertas 58 mm (32 kolom)
12345678901234567890123456789012
Kiri                       Kanan
TOTAL                  Rp123.000
--------------------------------
```

## 13. Nota & Cetak Uji 80 mm (48 Kolom)
```text
                 [LOGO RASTER]
                 IDOLA LAUNDRY
            Jl. Contoh Laundry No.1
                 0812-0000-0000
------------------------------------------------
                   NOTA LUNAS
------------------------------------------------
No. Nota                          IDL-261222-001
Tgl Masuk                     22 Des 2026, 09:00
Pelanggan: Budi Santoso
Kasir: Rina
------------------------------------------------
Cuci Setrika Reguler
  3,7 kg x Rp8.000                      Rp29.600
------------------------------------------------
Subtotal                                Rp29.600
Pembulatan                                +Rp400
TOTAL                                   Rp30.000
Dibayar                                 Rp30.000
Sisa                                         Rp0
Status Bayar                               LUNAS
------------------------------------------------
123456789012345678901234567890123456789012345678
```
