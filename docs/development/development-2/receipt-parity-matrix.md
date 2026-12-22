# Development 2 — Exact Paper Size & Receipt Parity Matrix

**Referensi Emas (READ-ONLY)**: `dandirayo/LaundryApp` commit `75bbb45`
**Implementasi Target**: `dandirayo/Idola-One` (`src/lib/escpos.ts`, `src/lib/printer.ts`, `src/components/PrintDialog.tsx`, `src/pages/SettingsPage.tsx`)
**Bukti Otomatis**: `src/lib/escpos.test.ts` (14 tests PASS) & `src/data/dev2-printer-regression.test.ts` (7 tests PASS)

---

## 1. Perbandingan Parameter Kertas & Protokol ESC/POS

| Parameter | `LaundryApp` (`75bbb45`) | `Idola-One` Sebelum Dev 2 | Target | Hasil Aktual Dev 2 | Status |
|---|---|---|---|---|---|
| Lebar kertas | `80 mm` (default) & `58 mm` | `80 mm` & `58 mm` | `80 mm` & `58 mm` | `PAPER_PROFILES`: `80`/`58` | **MATCH** (Code/Test) · `UNVERIFIED` (Fisik) |
| Karakter per baris (Font A) | `48` (80 mm) / `32` (58 mm) | `48` / `32` | `48` / `32` | `48` / `32` | **MATCH** |
| Perintah Init & Font A | `[27, 64, 27, 77, 0]` | Tidak ada | `[27, 64, 27, 77, 0]` | `[27, 64, 27, 77, 0]` | **MATCH** (Byte-for-byte) |
| Align & Bold | Standard left plain; Label per-line `ESC a` + `ESC E` | CSS only | Sama persis | Sama persis di `receiptBytes` & `styledReceiptBytes` | **MATCH** (Byte-for-byte) |
| Skala Font Besar Label | **`GS ! 17` (`[29, 33, 17]`) 2×2** (`cols/2`: 24 / 16 col) | `1.5em` (`floor(cols/1.5)`) | **`GS ! 17` 2×2** (`24`/`16`) | `[29, 33, 17]` + `2em` preview | **MATCH** (Byte-for-byte) |
| Raster Logo (`GS v 0`) | `[29, 118, 48, 0, xL, xH, yL, yH, ...]` crop `< 175`, pad 3px | SVG browser | `GS v 0` algoritma identik | `rasterizeRgbaToEscPos` + `receiptBytesWithLogo` | **PARTIAL** (Algoritma identik; sumber web memakai SVG `LogoMark` bukan PNG 1,5 MB) |
| Paper Feed Akhir | `[10, 10, 10]` (3× LF), tanpa auto-cut | CSS margin | `[10, 10, 10]` | `[10, 10, 10]` | **MATCH** (Byte-for-byte) |
| Sanitasi Karakter Kontrol | `32..126` → ASCII, selain itu `32` | Tidak ada | `32..126` | `sanitizeAsciiBytes` identik | **MATCH** (Byte-for-byte) |
| Margin & Panjang Fisik | Terbukti di printer toko | Belum diuji | Sama persis | Menunggu UAT fisik berdampingan | **UNVERIFIED** (Pending Physical UAT) |

---

## 2. Perbandingan Elemen Isi Nota (`standardReceiptLines` & `laundryLabelLines`)

| Elemen | `LaundryApp` (`75bbb45`) | `Idola-One` Dev 2 (`laundryapp` default) | Selisih | Status |
|---|---|---|---|---|
| Format Rupiah | `Rp28.000`, `Rp0`, `+Rp400` | `Rp28.000`, `Rp0`, `+Rp400` | **0** | **MATCH** |
| Format Qty & Unit | `9.6 KG`, `3 KG`, `2 PCS` | `9.6 KG`, `3 KG`, `2 PCS` | **0** | **MATCH** |
| Format Tanggal & Jam | `18 September 2026 09.15` | `18 September 2026 09.15` | **0** | **MATCH** |
| Header Nota & Pickup | `IDOLA LAUNDRY`, `SHOP.UPPER`, `shopAddress`, `<HEADING>`, separator | Sama persis 5 baris | **0** | **MATCH** |
| Identitas Nota | `No. Nota:`, `Tgl Masuk:`, `Pelanggan:`, `Kasir:` (left colon) | Sama persis 4 baris | **0** | **MATCH** |
| Rincian Item | 3 baris/item: `<nama>`, `<qty UNIT> x <Rp>`, `Jumlah: <Rp>` | Sama persis 3 baris/item | **0** | **MATCH** |
| Catatan | Sebelum total: `CATATAN: <note>` | Sama persis | **0** | **MATCH** |
| Ringkasan Keuangan | `Subtotal:`, `Pembulatan: +Rp...` (jika `!= 0`), `Total:`, `Dibayar:`, `Sisa:`, `Status Bayar:` | Sama persis | **0** | **MATCH** |
| Bukti Pengambilan | Heading `TANDA TERIMA PENGAMBILAN`, `Status Barang: SUDAH DIAMBIL`, footer `Bukti barang telah diterima pelanggan.` | Sama persis | **0** | **MATCH** |
| Label Cucian | Tanpa separator, `LABEL CUCIAN` 2×2, `order.number` (2×2 di 80mm, 1× di 58mm), `NAMA` 2×2, `BERAT / JUMLAH`, qty 2×2 + item bold, `BAYAR:` 2×2, `SISA: Rp...`, `CATATAN:` 2×2 | Sama persis | **0** | **MATCH** |
| Cetak Tes | 6 baris `IDOLA LAUNDRY` / `TES PRINTER THERMAL` / separator / `Koneksi Bluetooth berhasil.` / `0123456789` / `Terima kasih` | Sama persis | **0** | **MATCH** |
| Cetak Ulang | Tanpa label tambahan `REPRINT`/`COPY`, byte 100% identik | Sama persis | **0** | **MATCH** |
| Diskon / Biaya Tambahan / Kembalian / Barcode / QR | Tidak ada di `LaundryApp` | Tidak ditambahkan (sesuai Section 9 & 10) | **0** | **NOT APPLICABLE** |
