# Development 1 — Compatibility Report

## 1. Kompatibilitas Data Historis (`DEV1-08`)

| Skenario Historis | Perilaku Sebelum Dev 1 | Perilaku Sesudah Dev 1 | Status |
|---|---|---|---|
| Data `localStorage` `version === 1` | Ditolak `hydrateState` → seluruh data pelanggan/pesanan/kas kembali ke `seed` | Dimigrasikan non-destruktif ke `STORAGE_VERSION = 2`; data pelanggan, pesanan, kas, dan entitas lain dipertahankan | **IMPROVED & VERIFIED** |
| Data `localStorage` `version > STORAGE_VERSION` atau JSON rusak | Kembali ke `seed` secara aman | Tetap kembali ke `seed` secara aman (`persist.test.ts` PASS) | **PRESERVED** |
| Record historis dengan `items: null`, `payments: null`, `note: null`, `skipMinKg: undefined` | Berisiko melempar `TypeError` saat halaman detail/laporan membaca `.map()` / `.filter()` | Dinormalisasi non-destruktif (`[]`, `''`, `false`) tanpa mengubah `id`, `total`, atau `paid` sah | **IMPROVED & VERIFIED** |
| Pelanggan atau layanan historis yang sudah dinonaktifkan (`active: false`) | Order historis tetap terbaca; namun `createOrder` masih meloloskan pelanggan nonaktif | Order historis tetap terbaca & dapat dilunasi; order **baru** untuk pelanggan nonaktif ditolak secara aman | **IMPROVED & VERIFIED** |
| Perubahan harga layanan di katalog master | Harga snapshot pada order lama tidak berubah | Tetap tidak berubah (`REG-023` PASS) | **PRESERVED** |

---

## 2. Kompatibilitas Aplikasi Lama (`LaundryApp`) selama Masa Transisi

- Repository `dandirayo/LaundryApp` (`75bbb45`) **tidak disentuh sama sekali** (`git status --porcelain` = 0 baris).
- Aplikasi Android lama tetap beroperasi penuh tanpa gangguan selama masa transisi.
- Tidak ada migrasi paksa atau perubahan pada database Supabase milik `LaundryApp`.

---

## 3. Kompatibilitas Modul Terlindungi (Protected Modules)

| Modul Terlindungi | Bukti Verifikasi | Status |
|---|---|---|
| **Printer & Template Nota 58mm/80mm** (`src/lib/receipt.ts`, `PrintDialog.tsx`) | `receipt.test.ts` (15 tests) + `REG-031`/`REG-036` PASS; kontrak `ReceiptOrder` tidak berubah | **PROTECTED — INTACT** |
| **Absensi Existing** (`src/data/attendance.ts`) | `domains.test.ts` + `REG-038` PASS; tidak di-redesign (menunggu Dev 3) | **PROTECTED — INTACT** |
| **Inventory Existing** (`src/data/store.ts` stock ops) | `inventory.test.ts` (7 tests) + `REG-039` PASS; tidak di-redesign (menunggu Dev 3) | **PROTECTED — INTACT** |
| **POS Minuman, Proyek B2B, Payroll, Insentif, Pengajuan, Poin, Sampah, Backup, Google Contacts** | Seluruh 28 suite test existing (280 tests) lulus tanpa modifikasi satu pun test existing | **PROTECTED — INTACT** |
