# Development 1 — Implementation Plan

## Metodologi

Setiap task mengikuti alur:
`Inspect → Baseline → Reproduce → Test → Implement → Verify → Document → Checkpoint`

Prinsip utama: perubahan minimal, terukur, backward compatible, **tanpa mengubah schema/database**, **tanpa menyentuh `LaundryApp`**, dan **tanpa melemahkan existing tests**.

---

## Rencana Kerja per Modul (`DEV1-00` s.d. `DEV1-13`)

| ID | Modul | Target Masalah / Verifikasi | File Target | Strategi Implementasi |
|---|---|---|---|---|
| **DEV1-00** | Baseline & Safety Verification | Verifikasi Git, env, scripts, lint, test, build | `docs/development/development-1/baseline.md` | Rekam snapshot immutable sebelum edit kode |
| **DEV1-01** | Auth & Access Compatibility | `TD-03`: Owner masih bisa buka `/requests/new` | `src/lib/access.ts` | Tambahkan `'/requests/new'` ke daftar `employeeOnly` |
| **DEV1-02** | Customer Management | `createOrder` belum menolak pelanggan nonaktif (`!customer.active`); verifikasi soft-delete, normalisasi HP, guard hapus | `src/data/store.ts` | Tolak pembuatan pesanan baru untuk pelanggan nonaktif sambil tetap mengizinkan pembacaan/pelunasan pesanan lama milik pelanggan nonaktif |
| **DEV1-03** | Service & Pricing | Validasi item (`qty`, step unit desimal/bulat, `price >= 0` integer) di `createOrder`; jaga snapshot harga & `orderTotal` | `src/data/store.ts` | Tambahkan validasi item di store-layer; pertahankan rumus `MIN_KG = 3` (tunggu `DEC-001`) & pembulatan Rp1.000 |
| **DEV1-04** | Laundry Order Management | Cegah duplicate submit (`OrderNewPage` + opsional `idempotencyKey` di `createOrder`), validasi `initialPayment.amount` integer | `src/data/store.ts`, `src/pages/OrderNewPage.tsx` | Tambah optional `idempotencyKey?: string` in-memory dedup pada `createOrder` + `submitting` guard di `OrderNewPage.tsx` |
| **DEV1-05** | Laundry Workflow & Status | Lindungi transisi status & data historis; peringatan jelas saat batal pesanan yang sudah ada pembayaran + tangani error di UI | `src/pages/OrderDetailPage.tsx` | Pertahankan kompatibilitas `setOrderStatus` (teruji di `finance-domains.test.ts:229`), tambah warning konfirmasi & try/catch error alert di UI; catat kebijakan refund DP ke `pending-decisions.md` (`DEC-012`) |
| **DEV1-06** | Payment & Receivables | **CRITICAL**: `addPayment` menerima `cancelled` order & `NaN`/desimal; `correctPayment` menerima desimal; double-submit `submitPayment` | `src/data/store.ts`, `src/pages/OrderDetailPage.tsx` | Tolak `order.status === 'cancelled'`, wajibkan `Number.isFinite && Number.isInteger && > 0`, tambah optional `idempotencyKey` dedup di `addPayment`, integer check di `correctPayment`, dan guard double-submit di `OrderDetailPage.tsx` |
| **DEV1-07** | Cash Management | Verifikasi konsistensi `Saldo Awal`, DP + pelunasan tanpa double-counting, cetak ulang tanpa mutasi kas, `Saldo Akhir = Saldo Awal + Masuk - Keluar ± Penyesuaian` | `src/data/store.ts`, `src/lib/finance.ts` | Verifikasi lewat regression test; tidak mengubah kontrak kas existing yang sudah benar |
| **DEV1-08** | Transaction History & Backward Compatibility | `hydrateState` membuang data `version === 1` dan tidak menormalisasi field opsional `null`/kosong pada record historis | `src/data/persist.ts` | Dukung migrasi non-destruktif `version === 1 → 2` (tetap tolak `version > STORAGE_VERSION` / JSON rusak) + normalisasi defensif field opsional tanpa mengubah nominal/ID historis |
| **DEV1-09** | Reporting Consistency | Dashboard `ordersToday` & `weeklyOrderCounts` ikut menghitung pesanan `cancelled`, tidak konsisten dengan `orderReport` | `src/lib/dashboard.ts` | Kecualikan `status === 'cancelled'` dari `ordersToday` dan `weeklyOrderCounts`; gunakan `Math.max(0, o.total - o.paid)` untuk `unpaidTotal` |
| **DEV1-10** | Critical Feature Parity | Audit item parity kritis Stage 2B; pastikan peningkatan Idola One tetap utuh dan item butuh keputusan/backend berstatus `BLOCKED` | Seluruh modul inti & `docs/` | Tidak memaksakan fitur di luar scope (diskon, kembalian, backend, printer BT, absensi/stok) |
| **DEV1-11** | Regression Testing | Skenario wajib `REG-001` s.d. `REG-040` termasuk DP Rp30.000 + Pelunasan Rp70.000 = Rp100.000 & lintas bulan 30 Nov / 1 Des | `src/data/dev1-regression.test.ts` | Tambah automated Vitest suite sintetis terisolasi; pisahkan status `PASS` vs `BLOCKED`/`NOT APPLICABLE` secara jujur |
| **DEV1-12** | Documentation Synchronization | Sinkronisasi seluruh dokumen `docs/development/development-1/` dan master docs (`PROGRESS_TRACKER`, `REGRESSION_REGISTER`, dll.) | `docs/` | Perbarui status & tautan indeks; verifikasi 0 broken links |
| **DEV1-13** | Final Validation | Jalankan `oxlint`, `vitest`, `vite build`, review `git diff` & `git status`, pastikan `LaundryApp` tidak tersentuh | `docs/development/development-1/final-report.md` | Susun Laporan Akhir Bagian A–K dan **BERHENTI** menunggu review Owner |
