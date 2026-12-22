# Development 2B — Deep Printing Audit: `LaundryApp` (`75bbb45`) vs `Idola-One`

**Commit Referensi `LaundryApp` (READ-ONLY)**: `75bbb45e996e316649ca4781ec311f1768251cdb` (2026-12-10)

---

## 1. Inventaris Source Code Printing `LaundryApp`

| File `LaundryApp` | Fungsi / Kelas | Library & Versi | Tanggung Jawab |
|---|---|---|---|
| `laundry_app_flutter/lib/core/services/bluetooth_receipt_printer.dart` | `BluetoothReceiptPrinter`, `ThermalPrintLine`, `ThermalTextAlign`, `receiptBytes`, `styledReceiptBytes`, `receiptBytesWithLogo`, `_logoRasterBytes`, `_wrapPrintableWords` | `print_bluetooth_thermal: ^1.2.4`, `shared_preferences: ^2.5.5` | Koneksi Bluetooth Classic (SPP/RFCOMM), penyimpanan `thermal_printer_address` & `thermal_printer_name`, lock `_busy` (`_exclusive()`), encoder ESC/POS byte-level, raster logo `GS v 0` |
| `laundry_app_flutter/lib/features/orders/presentation/receipt_preview_sheet.dart` | `showReceiptPreviewSheet`, `ReceiptCopyType`, `standardReceiptLines`, `laundryLabelLines`, `_ReceiptPaper`, `_LaundryLabelPreview` | `intl: ^0.20.3` | Pembuatan 3 jenis cetakan (`Nota Pelanggan`, `Label Cucian`, `Bukti Pengambilan`), preview kertas 58/80mm, cetak satu per satu |
| `laundry_app_flutter/lib/features/printer/presentation/printer_page.dart` | `PrinterPage` | `flutter_riverpod: ^3.3.2` | Pilih printer terpasang, `Test Koneksi`, `Cetak Tes` (6 baris standar), `Preview Struk Terakhir` |
| `laundry_app_flutter/lib/core/extensions/currency_extensions.dart` | `RupiahFormat.toRupiah()` | `intl: ^0.20.3` | Format `Rp28.000` (**tanpa spasi** setelah `Rp`, `decimalDigits: 0`) |
| `laundry_app_flutter/lib/core/extensions/date_time_extensions.dart` | `toIndonesianDate()`, `toIndonesianTime()` | `intl: ^0.20.3` | `d MMMM y` + `HH.mm` (misal `16 November 2026 08.10`) |
| `laundry_app_flutter/lib/core/extensions/quantity_extensions.dart` | `formatQuantityForUnit()` | Dart core | Titik desimal `.` + unit UPPERCASE (misal `3.5 KG`, `9.6 KG`, `3 KG`, `2 PCS`) |
| `laundry_app_flutter/test/receipt_bytes_test.dart` & `receipt_print_flow_test.dart` | Unit & widget tests | `flutter_test` | Verifikasi 32/48 kolom, sanitasi ESC/POS (`27`/`29`), `GS ! 17`, label 58mm, tombol cetak satu per satu |
| `laundry_app_flutter/assets/images/idola_one_logo.png` | Logo raster (`1448×1086`, 1,5 MB) | Flutter asset | Di-resize ke `320 px` (80mm) / `224 px` (58mm), auto-crop luminance `< 175`, padding 3px |

**Cakupan Jenis Dokumen di `LaundryApp`**:
- Hanya **3 jenis dokumen pesanan** (`Nota Pelanggan`, `Label Cucian`, `Bukti Pengambilan`) + **1 Cetak Tes** (`TES PRINTER THERMAL`).
- **Tidak ada** cetak nota pada modul POS (`lib/features/pos/`), B2B/Projects (`lib/features/projects/`), maupun `admin_dashboard_web` di `LaundryApp`.
- **Tidak ada** fitur diskon, biaya tambahan, uang kembalian, barcode, maupun QR code di `LaundryApp`.

---

## 2. Exact Paper Size & ESC/POS Audit

| Parameter | `LaundryApp` (`75bbb45`) | `Idola-One` Sebelum Dev 2 | Target Dev 2 | Status (Pre-Dev 2) |
|---|---|---|---|---|
| **Lebar kertas didukung** | `80 mm` (default) & `58 mm` | `80 mm` (default) & `58 mm` | `80 mm` & `58 mm` | `MATCH` |
| **Characters per line (Font A)** | `48` (80 mm) / `32` (58 mm) | `48` (80 mm) / `32` (58 mm) | `48` / `32` | `MATCH` |
| **Printable width / DPI fisik** | Tergantung hardware printer (logo `320 px` / `224 px` ≈ 203 DPI) | Tidak di-encode ke ESC/POS | `320 px` (80 mm) / `224 px` (58 mm) | `MISSING` |
| **Init & Font A (`ESC @`, `ESC M 0`)** | `[27, 64, 27, 77, 0]` | Tidak ada (CSS `window.print()`) | `[27, 64, 27, 77, 0]` | `MISSING` |
| **Align / Bold (`ESC a`, `ESC E`)** | Standard: left plain; Label: per-line `ESC a 0/1/2` + `ESC E 0/1` | CSS class | Sama persis per byte | `MISSING` |
| **Large Font Scale (Label)** | **`GS ! 17` (`[29, 33, 17]`) = 2×2** (`cols / 2`: 24 col @ 80mm, 16 col @ 58mm) | `1.5em` (`Math.floor(cols / 1.5)`: 32 / 21 col) | **`GS ! 17` (2×2)** (`cols / 2`: 24 / 16 col) | `MISMATCH` |
| **Raster Logo (`GS v 0`)** | `[29, 118, 48, 0, xL, xH, yL, yH, ...]` crop luminance `< 175`, pad 3px | `<LogoMark />` SVG browser | `GS v 0` algoritma identik | `MISSING` |
| **Paper Feed Akhir** | **3× LF (`[10, 10, 10]`)**, tanpa perintah `GS V` auto-cut | CSS `@page { margin: 0 }` | **`[10, 10, 10]`** | `MISSING` |
| **Sanitasi Input Karakter** | `char >= 32 && char <= 126 ? char : 32` | Tidak ada sanitasi byte ESC/POS | Sanitasi ASCII `32..126` identik | `MISSING` |
| **Lock Anti-Double Print** | `_busy` (`_exclusive()`) | Tidak ada | Exclusive mutex lock + job dedup | `MISSING` |
| **Margin & Panjang Fisik** | Terbukti pada printer fisik toko | Belum diuji fisik | Identik via ESC/POS bytes | `UNVERIFIED` (uji fisik) |

---

## 3. Exact Receipt Content Audit (12 Perbedaan Kritis Ditemukan)

| # | Elemen | `LaundryApp` (GOLDEN REFERENCE) | `Idola-One` Sebelum Dev 2 | Status (Pre-Dev 2) |
|---|---|---|---|---|
| 1 | **Format Rupiah** | `Rp28.000` (tanpa spasi) | `Rp 28.000` (dengan spasi) | `MISMATCH` |
| 2 | **Format Qty & Unit** | `3.5 KG`, `3 KG`, `2 PCS` (titik `.`, UNIT UPPERCASE) | `3,5 kg`, `2 pcs` (koma `,`, lowercase) | `MISMATCH` |
| 3 | **Format Tanggal & Jam** | `16 November 2026 08.10` (`d MMMM y HH.mm`) | `16 Nov 2026, 08.10` | `MISMATCH` |
| 4 | **Header Nota & Pickup** | 4 baris berurutan: `IDOLA LAUNDRY`, `SHOP.NAME.UPPER`, `shopAddress`, `<HEADING>`, lalu 1 separator (tanpa `shop.phone`) | Center + large + tampilkan `shop.phone` + 2 separator | `MISMATCH` |
| 5 | **Baris Identitas** | Left colon: `No. Nota: ...`, `Tgl Masuk: ...`, `Pelanggan: ...`, `Kasir: ...` | `padLine` rata kanan untuk `No. Nota` & `Tgl Masuk` | `MISMATCH` |
| 6 | **Baris Item** | 3 baris/item: `<nama>`, `<qty UNIT> x <RpHarga>`, `Jumlah: <RpTotal>` | 2 baris indent `padLine` | `MISMATCH` |
| 7 | **Posisi & Label Catatan** | Sebelum total, `CATATAN: <note>` | Sesudah total, `Catatan: <note>` | `MISMATCH` |
| 8 | **Ringkasan Keuangan** | Left colon: `Subtotal:`, `Pembulatan: +Rp...`, `Total:`, `Dibayar:`, `Sisa:`, `Status Bayar:` | `padLine`, `TOTAL`, tanpa tanda `+` pada pembulatan | `MISMATCH` |
| 9 | **Format Bukti Pengambilan** | Memakai `standardReceiptLines` dengan heading `TANDA TERIMA PENGAMBILAN`, tambah `Status Barang: SUDAH DIAMBIL`, footer `Bukti barang telah diterima pelanggan.` | Format berbeda total (ada `Diambil:`, `Penerima: ____________`, badge ekstra, `shop.footer`) | `MISMATCH` |
| 10 | **Format Label Cucian** | Tanpa garis `----`, `item.name` bold, `SISA: Rp...` colon, tanpa baris `Masuk`, `CATATAN:` large 2×2 | Ada 3 garis `----`, `item.name` tidak bold, `SISA` `padLine`, ada baris `Masuk`, `CATATAN` normal | `MISMATCH` |
| 11 | **Format Cetak Tes** | 6 baris standar (`IDOLA LAUNDRY`, `TES PRINTER THERMAL`, separator, `Koneksi Bluetooth berhasil.`, `0123456789`, `Terima kasih`) | Penggaris angka & teks berbeda | `MISMATCH` |
| 12 | **Alur Cetak Nota vs Label** | Pilih satu jenis cetakan per cetak ("Sobek kertas sebelum mencetak berikutnya") | Tombol gabungan `Nota + Label` + tombol satuan | `PARTIAL` |
