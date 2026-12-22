# Development 1 — Progress Tracker (Final)

**Baseline Commit**: `b1b6984910c8067994116bdabe4915c65ee4ab10` (`main`)
**Tanggal Selesai**: 2026-12-22

| Task ID | Modul | Status | Catatan / Checkpoint |
|---|---|---|---|
| `DEV1-00` | Baseline & Safety Verification | **DONE** | Git, env, scripts terverifikasi; baseline 28/28 test files (280/280 tests), `oxlint` 0 err/warn, `vite build` PASS; `tsc -b` BLOCKED (Termux ARM64); `baseline.md` immutable dibuat |
| `DEV1-01` | Authentication & Access Compatibility | **DONE** | `TD-03` diperbaiki di `src/lib/access.ts` (`'/requests/new'` masuk `employeeOnly`); akses existing tetap kompatibel |
| `DEV1-02` | Customer Management | **DONE** | `createOrder` kini menolak pelanggan nonaktif; ID, riwayat, duplikat lintas format & soft-delete terverifikasi (`REG-004`, `REG-005`) |
| `DEV1-03` | Service & Pricing | **DONE** | Validasi `qty`/step/`price` di store-level `createOrder`; snapshot harga & pembulatan Rp1.000 terverifikasi (`REG-006`–`REG-010`, `REG-023`); `MIN_KG` dijaga menunggu `DEC-001` |
| `DEV1-04` | Laundry Order Management | **DONE** | Validasi integer `initialPayment.amount`, opsional `idempotencyKey` in-memory di `createOrder`, dan `submitting` guard di `OrderNewPage.tsx` (`REG-012`, `REG-017`, `REG-018`) |
| `DEV1-05` | Laundry Workflow & Status | **DONE** | Transisi & pemisahan status bayar terverifikasi (`REG-019`, `REG-020`); peringatan batal pesanan ber-DP + `try/catch` error di `OrderDetailPage.tsx`; kebijakan refund DP dicatat di `DEC-012` |
| `DEV1-06` | Payment & Receivables | **DONE** | **CRITICAL FIX**: `addPayment` kini menolak `cancelled` order, `NaN`/`Infinity`/desimal, mendukung opsional `idempotencyKey`; `correctPayment` menolak desimal; `OrderDetailPage.tsx` guarded; mandatory test Rp100k = DP Rp30k + Pelunasan Rp70k PASS (`REG-013`, `REG-014`, `REG-034`) |
| `DEV1-07` | Cash Management | **DONE** | Saldo kas, pemisahan `Saldo Awal`, DP+pelunasan, cetak ulang tanpa mutasi kas, dan penolakan kas invalid terverifikasi (`REG-022`, `REG-031`, `REG-035`) |
| `DEV1-08` | Transaction History & Backward Compatibility | **DONE** | Migrasi non-destruktif `version === 1 → 2` + normalisasi defensif field opsional `null`/hilang di `src/data/persist.ts` (`REG-024`, `REG-025`, `REG-029`) |
| `DEV1-09` | Reporting Consistency | **DONE** | `dashboard.ts` (`ordersToday`, `weeklyOrderCounts`) kini mengecualikan `cancelled` selaras dengan `orderReport`; uji lintas bulan 30 Nov / 1 Des PASS (`REG-026`, `REG-027`, `REG-040`) |
| `DEV1-10` | Critical Feature Parity | **DONE** | Seluruh item parity dalam scope diverifikasi; item butuh backend/keputusan/hardware dicatat jujur sebagai `BLOCKED` / `NOT APPLICABLE` |
| `DEV1-11` | Regression Testing (`REG-001`–`REG-040`) | **DONE** | `src/data/dev1-regression.test.ts` (17 tests) dibuat; total **29/29 test files (297/297 tests) PASS** |
| `DEV1-12` | Documentation Synchronization | **DONE** | 12 dokumen `docs/development/development-1/` selesai + master docs (`PROGRESS_TRACKER`, `DOCUMENTATION_INDEX`, `current-progress`) disinkronkan |
| `DEV1-13` | Final Validation & Final Report | **DONE** | `oxlint` 0 err/warn, `vitest` 297/297 PASS, `vite build` PASS, `LaundryApp` 0 perubahan, Laporan Akhir A–K selesai — **STOP** menunggu persetujuan Owner |
