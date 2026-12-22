# Development 2 — Baseline & Safety Checkpoint (Immutable)

> [!IMPORTANT]
> Dokumen ini merekam snapshot kondisi awal **Development 2** setelah Development 1 selesai dan **sebelum** perubahan source code Development 2 dilakukan.

---

## 1. Verifikasi Kondisi Pasca Development 1

| Item | Status Aktual |
|---|---|
| **Primary Repository** | `dandirayo/Idola-One` (`main`, HEAD `b1b6984910c8067994116bdabe4915c65ee4ab10`) |
| **Legacy Reference (Read-Only)** | `dandirayo/LaundryApp` (`main`, HEAD `75bbb45e996e316649ca4781ec311f1768251cdb`, 0 perubahan) |
| **Uncommitted Local State (Pre-Dev 2)** | Perubahan Stage 3–9 (`docs/`) + hasil Development 1 (6 file `src/` + `src/data/dev1-regression.test.ts` + `docs/development/development-1/`) |
| **Branching Decision (Section 6)** | Tetap di `main` tanpa `git stash`/`reset`/`checkout` agar perubahan Stage 3–9 dan Development 1 yang belum di-commit tidak hilang atau tertimpa |
| **Vitest Suite Baseline** | **29/29 test files PASS, 297/297 tests PASS** (7,17s) |
| **Oxlint (`src/`) Baseline** | **0 errors, 0 warnings** (118 file) |
| **Vite Build Baseline** | **PASS** (791ms, `dist/assets/index-*.js` 643,29 kB; 1 existing chunk warning > 500 kB) |
| **TypeScript (`tsc -b`)** | **BLOCKED** di Termux Android ARM64 (`typescript@7.0.2` memerlukan `@typescript/typescript-android-arm64`) |
| **Database / VPS / Production** | Tidak tersentuh; 0 risiko kehilangan data |

---

## 2. Entry Point Pencetakan Existing di `Idola-One` (Pre-Dev 2)

| File | Fungsi Existing | Keterkaitan dengan Transaksi |
|---|---|---|
| `src/lib/receipt.ts` | `buildReceipt`, `buildLabel`, `buildPickup`, `buildTestPage`, `buildDocument`, `COLUMNS` (`58: 32`, `80: 48`), `BRAND` | Pure function read-only dari `ReceiptOrder` + `ShopInfo` |
| `src/components/PrintDialog.tsx` | Portal modal preview + `window.print()` CSS (`@media print` di `src/index.css`) | Tidak memutasi `store.ts`; mendukung toggle `80 mm`/`58 mm` |
| `src/pages/OrderNewPage.tsx` | Toggle `idola-one:auto-print` (default menyala); setelah `createOrder` berhasil, navigasi ke `/orders/:id` dengan `state: { print: ['receipt', 'label'] }` | Cetak dipicu **setelah** transaksi tersimpan |
| `src/pages/OrderDetailPage.tsx` | Tombol `Nota + Label`, `Nota Pelanggan`, `Label Cucian`, `Tanda Terima`; auto-offer `pickup` saat `picked_up`, auto-offer `receipt` saat pelunasan pasca diambil | Murni read-only; tidak membuat transaksi/pembayaran baru |
| `src/pages/SettingsPage.tsx` | Pengaturan `name`, `phone`, `address`, `footer`, `paperWidth` (`58`/`80`) + tombol `Cetak Uji` | Tersimpan di `state.shop` (`idola-one:data:v1`) |

---

## 3. Konfigurasi Pengguna yang Wajib Dipertahankan

- `idola-one:data:v1` (`shop.paperWidth`, `orders`, `customers`, `cash`, dll.) — **TIDAK DIHAPUS / TIDAK DI-RESET**.
- `idola-one:auto-print` — preferensi cetak otomatis — **DIPERTAHANKAN**.
- Konfigurasi printer baru akan disimpan pada key terpisah `idola-one:printer:v1` (non-destruktif, tanpa data transaksi sensitif) dengan feature flag `receiptFormat: 'laundryapp' | 'legacy-web'`.
