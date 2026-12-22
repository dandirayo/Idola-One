# Development 2 — Rollback Plan

## 1. Rollback Instan Tanpa Ubah Kode (Feature Flag 1-Klik)

Jika hasil cetak thermal baru bermasalah saat pengujian di HP toko, Owner dapat langsung menonaktifkan fitur Development 2 **tanpa menyentuh kode dan tanpa kehilangan satu transaksi pun**:

1. Buka **Pengaturan (`/settings/shop`) → Printer Thermal & Nota**.
2. Ubah **Jalur cetak perangkat ini** ke **`Dialog Cetak Browser / PDF`**.
3. Ubah **Format nota** ke **`Format Web Lama (Fallback Rollback)`**.
4. Konfigurasi lama (`idola-one:data:v1`, `shop.paperWidth`, `idola-one:auto-print`) dan seluruh transaksi/pembayaran/kas tetap 100% utuh.

---

## 2. Rollback Source Code Lokal (Tanpa Menghapus Data atau Hasil Dev 1 / Docs)

- **Commit Baseline**: `b1b6984910c8067994116bdabe4915c65ee4ab10`
- **Dependency Baru Ditambahkan**: **TIDAK ADA** (`package.json` & `package-lock.json` tidak berubah).
- **Konfigurasi Baru**: Key `localStorage` terpisah `idola-one:printer:v1` (opsional, tidak memengaruhi `idola-one:data:v1`).

### File Khusus Development 2

- **File Baru**:
  - `src/lib/escpos.ts`
  - `src/lib/escpos.test.ts`
  - `src/lib/printer.ts`
  - `src/data/dev2-printer-regression.test.ts`
- **File Dimodifikasi di Development 2**:
  - `src/components/PrintDialog.tsx`
  - `src/pages/SettingsPage.tsx`
  - `src/index.css`
  - `src/pages/OrderDetailPage.tsx` *(Catatan: file ini juga memuat perbaikan Dev 1 pada `changeStatus` & `submitPayment` — rollback Dev 2 pada file ini cukup mengembalikan pemanggilan `<PrintDialog>` saja, jangan gunakan `git checkout HEAD` penuh bila ingin mempertahankan perbaikan Dev 1!)*

### Langkah Verifikasi Pasca-Rollback

1. Pastikan `src/data/store.ts`, `src/data/persist.ts`, `src/lib/access.ts`, `src/lib/dashboard.ts`, dan `docs/` tetap utuh.
2. Jalankan `oxlint src`, `vitest run`, dan `vite build`.
3. Pastikan transaksi yang sudah tersimpan di `localStorage` (`idola-one:data:v1`) tetap terbaca penuh setelah reload.
