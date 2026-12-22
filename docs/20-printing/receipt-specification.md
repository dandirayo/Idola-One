---
title: Thermal Receipt & ESC/POS Byte Specification — Idola One
document_id: DOC-PRT-002
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./printer-architecture-and-compatibility.md
  - ./golden-receipt-reference.md
  - ./printing-testing-and-troubleshooting.md
---

# Thermal Receipt & ESC/POS Byte Specification

Spesifikasi teknis tepat berdasarkan pembacaan langsung `LaundryApp/laundry_app_flutter/lib/core/services/bluetooth_receipt_printer.dart` + `receipt_preview_sheet.dart` (`75bbb45`) dibandingkan dengan `Idola-One/src/lib/receipt.ts` (`b1b6984`).

---

## 1. Spesifikasi Perintah ESC/POS Baseline (`LEGACY` — Wajib Dipertahankan)

| Perintah | Bytes (Desimal) | Hex | Fungsi |
|---|---|---|---|
| **Initialize Printer** | `27, 64` | `1B 40` | Reset buffer & gaya printer sebelum cetak |
| **Select Font A** | `27, 77, 0` | `1B 4D 00` | Font A standar (**32 kolom di 58 mm**, **48 kolom di 80 mm**) |
| **Align Left / Center / Right** | `27, 97, 0 \| 1 \| 2` | `1B 61 00..02` | Perataan teks |
| **Bold Off / On** | `27, 69, 0 \| 1` | `1B 45 00..01` | Tebalkan judul, total & Label Cucian |
| **Normal / Double Size (2×2)** | `29, 33, 0 \| 17` | `1D 21 00 \| 11` | `17` (`0x11`) = **2× lebar & 2× tinggi** (`cols / 2`: 16 col di 58 mm, 24 col di 80 mm) untuk **Label Cucian** |
| **Raster Bit Image (Logo)** | `29, 118, 48, 0, xL, xH, yL, yH, ...` | `1D 76 30 00 ...` | Cetak logo hitam-putih (`320 px` di 80 mm, `224 px` di 58 mm, auto-crop whitespace threshold luminance `< 175`) |
| **Line Feed & Paper Feed** | `10` / `10, 10, 10` | `0A` / `0A 0A 0A` | Pindah baris & 3 baris kosong di akhir agar mudah disobek |
| **Sanitasi Karakter** | `char >= 32 && char <= 126 ? char : 32` | ASCII Printable | **Keamanan**: Cegah input pelanggan menyuntikkan byte kontrol ESC/POS |

---

## 2. Spesifikasi Aktual 4 Jenis Cetakan (Golden Reference `LaundryApp` `75bbb45` — Diimplementasikan di `src/lib/escpos.ts`)

> Seluruh format di bawah telah direplikasi persis dari `LaundryApp/receipt_preview_sheet.dart` dan `printer_page.dart` (`75bbb45`) sebagai format default (`receiptFormat: 'laundryapp'`). Format web lama (`src/lib/receipt.ts`) tetap dipertahankan sebagai fallback rollback (`'legacy-web'`).

### A. Nota Pelanggan (`standardReceiptLines(..., 'customer')`)
- **Format Angka, Qty & Waktu**: Rupiah tanpa spasi (`Rp28.000`, `+Rp400`), Qty titik desimal + unit kapital (`9.6 KG`, `3 KG`, `2 PCS`), Tanggal/Jam `d MMMM y HH.mm` (`18 September 2026 09.15`).
- **Header (Left-aligned plain Font A + raster logo center opsional)**: `IDOLA LAUNDRY`, `<SHOP_NAME_UPPER>`, `<shopAddress>`, `<NOTA LUNAS | NOTA PESANAN>`, garis `-` selebar 32/48 kolom.
- **Identitas (Left colon)**: `No. Nota: ...`, `Tgl Masuk: ...`, `Pelanggan: ...`, `Kasir: ...`, separator.
- **Rincian Item (3 baris/item)**: Baris 1 `<nama layanan>`, Baris 2 `<qty UNIT> x <RpHarga>`, Baris 3 `Jumlah: <RpTotal>`.
- **Catatan (Sebelum total, bila tidak kosong)**: separator + `CATATAN: <note>`.
- **Ringkasan Keuangan**: separator, bila `roundingAdjustment !== 0` tampil `Subtotal: Rp...` & `Pembulatan: +Rp...`, lalu `Total: Rp...`, `Dibayar: Rp...`, `Sisa: Rp...`, `Status Bayar: BELUM BAYAR | DP | LUNAS`.
- **Footer**: separator + `Simpan nota ini sebagai bukti pesanan.` + 3× LF (`0A 0A 0A`).

### B. Label Cucian (`laundryLabelLines` — `GS ! 17` 2×2)
- **Perbaikan `REG-06` (`IMPLEMENTED — PENDING PHYSICAL UAT`)**: Skala 2×2 (`GS ! 17`, `16` col @ 58 mm / `24` col @ 80 mm) diterapkan di `styledReceiptBytes` dan preview `2em`.
- **Isi persis `LaundryApp` (tanpa garis pemisah `---`)**: `LABEL CUCIAN` (2×2 bold center), `<order.number>` (bold center; 2×2 di 80 mm, 1× di 58 mm), `<NAMA PELANGGAN UPPER>` (2×2 bold center), `BERAT / JUMLAH` (1× bold), tiap item: `<QTY UNIT>` (2×2 bold) + `<nama layanan>` (1× bold), `BAYAR: <STATUS>` (2×2 bold), `SISA: <RpSisa>` (1× bold), dan bila ada catatan: `CATATAN:` (2×2 bold) + `<CATATAN UPPER>` (2×2 bold), ditutup reset + 3× LF.

### C. Bukti Pengambilan (`standardReceiptLines(..., 'pickup')`)
- Menggunakan struktur persis `standardReceiptLines` dengan heading `TANDA TERIMA PENGAMBILAN`, tambahan baris `Status Barang: SUDAH DIAMBIL`, dan footer `Bukti barang telah diterima pelanggan.`.

### D. Cetak Tes (`thermalTestPrintLines`)
- Persis `LaundryApp/printer_page.dart:172-179`: `IDOLA LAUNDRY`, `TES PRINTER THERMAL`, garis `-` (32/48 col), `Koneksi Bluetooth berhasil.`, `0123456789`, `Terima kasih`, + 3× LF.
