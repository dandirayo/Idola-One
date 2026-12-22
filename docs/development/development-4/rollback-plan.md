# Development 4 — Rollback Plan

- **Baseline Commit**: `a73a84e` (`main`)
- **Branch Lokal**: `development/04-ui-ux-performance`
- **Dependency Baru**: **TIDAK ADA** (`package.json` & `package-lock.json` utuh).
- **Perubahan Database / Migration / Printer ESC/POS**: **TIDAK ADA**.

## Daftar File Khusus Development 4

- **File Baru**:
  - `src/components/PageSkeleton.tsx`
  - `src/components/OfflineBanner.tsx`
  - `src/data/dev4-perf-regression.test.ts`
- **File Dimodifikasi**:
  - `src/app/router.tsx` (route-based `React.lazy()`)
  - `src/app/AppShell.tsx` (skip link, `Escape` drawer, `OfflineBanner`)
  - `src/index.css` (`--color-muted: #595966` WCAG AA+; blok `@media print` & `.receipt` tidak diubah)
  - `src/components/ui.tsx` (`tabular-nums` pada `StatCard`)
  - `src/pages/OrderDetailPage.tsx` (quick amount `50%` + kalkulator kembalian tunai opsional `DEC-009`)
  - `public/manifest.webmanifest` & `index.html` (metadata PWA & `theme-color`)

## Prosedur Pemulihan Aman (Bila Diperlukan Owner)

1. Karena perubahan berada di branch lokal terpisah `development/04-ui-ux-performance`, cukup beralih kembali ke `main` (`git switch main`) atau kembalikan file tertentu secara selektif tanpa perintah destructive.
2. Seluruh data lokal (`idola-one:data:v1`, `idola-one:printer:v1`, `idola-one:auto-print`), transaksi, pembayaran, absensi, dan stok **tidak pernah dihapus atau berubah format**.
3. Verifikasi pasca-rollback dengan `oxlint src`, `vitest run`, dan `vite build`.
