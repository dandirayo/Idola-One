# Development 3 — Final Report (Bagian A – L & Checklist DoD)

**Repository Target**: `dandirayo/Idola-One` (`main`, HEAD `b1b6984`, local uncommitted)
**Referensi Lama (READ-ONLY)**: `dandirayo/LaundryApp` (`75bbb45`, 0 perubahan)
**Tanggal**: 2026-12-22
**Status Resmi**: **IMPLEMENTED LOCALLY — VERIFIED WITH AUTOMATED TESTS (Pending Owner Business Decisions, Physical Printer UAT from Dev 2, & Backend Server Enforcement)**

---

## A. Executive Summary

- **Status Development 3**: Selesai pada seluruh ruang lingkup lokal yang aman (Absensi pintar + Manajemen Stok presisi) tanpa mengubah kebijakan bisnis tanpa izin, tanpa mengubah database produksi, tanpa dependency baru, dan tanpa regresi pada Development 1 maupun Development 2.
- **Pekerjaan Selesai**:
  - **Attendance**: Shift lintas tengah malam opsional (`overnight`), durasi kerja otomatis, pemisahan dimensi status (`CHECKED_OUT` tetap menjaga `LATE`, sesi terbuka > 18 jam → `INCOMPLETE`), idempotensi `checkIn`/`checkOut`, koreksi absensi Owner beraudit (`correctAttendance`), audit perubahan shift, dashboard ringkasan & rekap Owner (`attendance-summary.ts`), dan ekspor CSV.
  - **Inventory**: Kategori barang, konversi satuan pembelian→dasar bebas galat floating-point (`roundStockQty`, `convertToBaseUnit`), snapshot konversi immutable di mutasi, pemisahan alasan pemakaian (`usage`/`waste`/`damaged`), Stock Opname dengan deteksi konflik snapshot & idempotensi (`submitStockOpname`), pembalikan mutasi immutable 1× (`reverseStockMovement`), soft-deactivate (`setInventoryItemActive`), kondisi stok 5 level (`ok`/`low`/`critical`/`out`/`inactive`), rekonsiliasi ledger non-destruktif (`reconcileInventoryItem`), ringkasan tidak mencampur satuan, dan ekspor CSV.
  - **Testing & Docs**: Total **33/33 test files (332/332 tests) PASS**, `oxlint src` 0 warning/error, `vite build` PASS.
- **Belum Selesai / Deferred / Blocked**:
  - Server-side timestamp, DB `FOR UPDATE` concurrency, storage foto VPS, & RBAC server (menunggu Backend PostgreSQL/Fastify).
  - Multi-outlet stock transfer (ditunda sampai entitas multi-outlet laundry ada — `DEC-310`).
  - Automatic stock deduction (sengaja OFF menunggu persetujuan `DEC-308`).
  - `tsc -b` di Termux Android ARM64 (`BLOCKED` platform).
  - Physical Printer UAT dari Development 2 tetap berstatus `PENDING PHYSICAL PRINTER VERIFICATION`.

---

## B. Feature Comparison

| Fitur | `LaundryApp` (`75bbb45`) | `Idola-One` Sebelum Dev 3 | `Idola-One` Sesudah Dev 3 | Status |
|---|---|---|---|---|
| Absensi masuk/pulang & durasi | 2 baris terpisah (limit 300), tanpa durasi | 1 baris/hari, tanpa durasi | 1 baris/sesi + **durasi kerja** + **shift lintas hari (<= 18 jam)** | **PASS** |
| Status absensi terpisah | Status tunggal | Status tunggal sederhana | Dimensi terpisah (`NOT_STARTED`/`CHECKED_IN`/`CHECKED_OUT`/`INCOMPLETE` + `ON_TIME`/`LATE`/`UNSCHEDULED`) | **PASS** |
| Anti-duplikasi & koreksi absensi | Tidak ada koreksi/idempotency | Cek hari sama, hanya hapus | `idempotencyKey` + `submitting` guard + **`correctAttendance` beraudit** | **PASS** |
| Rekap & ekspor absensi Owner | Daftar dasar | 3 kartu dasar | 4 kartu + libur vs belum absen + filter status + **CSV aman** | **PASS** |
| Kategori & konversi satuan stok | Tidak ada | Tidak ada | **Kategori + konversi satuan presisi + snapshot konversi historis** | **PASS** |
| Pemakaian vs rusak/terbuang | Hanya `OUT` umum | Hanya `OUT` umum | Alasan terpisah (`usage`/`waste`/`damaged`) + pratinjau sisa stok | **PASS** |
| Stock Opname & Reversal | Tidak ada | Hanya `adjustStock` manual | **`submitStockOpname`** (selisih otomatis, conflict guard, idempotent) & **`reverseStockMovement`** immutable | **PASS** |
| Kondisi stok & rekonsiliasi | Menipis vs Aman | Menipis vs Aman | **5 level** (`Aman`/`Menipis`/`Kritis`/`Habis`/`Nonaktif`) + **`reconcileInventoryItem`** + CSV | **PASS** |
| Transfer antar-outlet | Tidak ada | Tidak ada | Ditunda hingga ada cabang laundry kedua (`DEC-310`) | **DEFERRED** |
| Automatic stock deduction | Tidak ada | Tidak ada | Dievaluasi di dokumentasi; **tetap OFF** (`DEC-308`) | **PENDING APPROVAL** |

---

## C. Attendance Improvement

- **Masalah sebelumnya**: Shift melewati tengah malam gagal `checkOut` di hari berikutnya; status sesi dan keterlambatan tidak terpisah jelas; tidak ada tampilan durasi kerja; koreksi absensi memaksa hapus record; perubahan shift belum masuk Audit; belum ada ekspor CSV.
- **Perubahan & Alur Baru**: `activeAttendance` mendeteksi sesi hari ini maupun sesi malam terbuka (<= 18 jam); `MyAttendancePage` menampilkan jadwal, jam masuk/pulang, durasi live, tombol kontekstual + tautan cepat **Ajukan Izin / Lupa Absen**; `AttendancePage` menampilkan ringkasan harian/mingguan/bulanan, membedakan libur vs belum hadir, menyediakan form **Koreksi** beraudit, dan ekspor CSV.
- **Validasi & Pencegahan Duplikasi**: Foto selfie tetap divalidasi, `checkOut < checkIn` ditolak, double-tap dilindungi `submittingRef` + `idempotencyKey`, dan `decideRequest` menolak approval ganda.
- **Pengaruh Data Lama**: 100% backward compatible; `persist.ts` menormalisasi record lama dengan field `null`/hilang tanpa mengubah ID atau `lateMinutes` historis.

---

## D. Inventory Improvement

- **Masalah sebelumnya**: Daftar barang datar tanpa kategori/konversi/nonaktif; rawan galat floating-point; pemakaian tidak dibedakan dari rusak/tumpah; belum ada Stock Opname, reversal immutable, maupun rekonsiliasi ledger.
- **Perubahan**: `src/lib/inventory.ts` + ekstensi additive pada `store.ts`, `admin.ts`, dan `InventoryPage.tsx` menghadirkan konversi satuan (`1 jeriken = 5.000 ml`, `1 karung = 10.000 gram`, `1 pack = 100 pcs`) dengan snapshot konversi di setiap mutasi, Stock Opname dengan conflict guard (`expectedSystemStock`), reversal 1× immutable, soft-deactivate, 5 level kondisi stok, ringkasan per satuan (tidak pernah mencampur satuan berbeda), dan CSV stok & mutasi.
- **Pengaruh Data Lama**: Barang lama tanpa `category`/`purchaseUnit`/`conversionFactor`/`active` otomatis diperlakukan aktif (`active: true`) dan seluruh riwayat mutasi lama tetap terbaca utuh.

---

## E. Database Changes

Lihat detail tabel di [`architecture-and-rules.md`](./architecture-and-rules.md#4-database-change-proposal-rancangan-additive--belum-dijalankan). **Seluruh perubahan schema hanya berupa rancangan additive backward-compatible dan BELUM dijalankan pada database mana pun.**

---

## F. File Changes (Development 3)

| File | Perubahan | Alasan | Risiko |
|---|---|---|---|
| `src/lib/shifts.ts` | Diubah | Tambah `overnight?`, `workDurationMinutes`, `formatDuration`, `isOpenSessionActive` | Rendah (kompatibel 100% dengan `shifts.test.ts`) |
| `src/lib/attendance-summary.ts` | **Baru** | Klasifikasi status terpisah, rekap Owner, CSV absensi | Rendah (pure function) |
| `src/data/attendance.ts` | Diubah | `activeAttendance`, `idempotencyKey`, `correctAttendance`, Audit pada shift & absensi | Rendah (signature existing utuh) |
| `src/lib/inventory.ts` | **Baru** | `roundStockQty`, konversi satuan, `stockHealth` 5 level, `reconcileInventoryItem`, ringkasan per satuan, CSV | Rendah (pure function) |
| `src/data/store.ts` | Diubah | Field opsional additive + upgrade `buyStock`/`consumeStock`/`adjustStock` + `setInventoryItemActive`, `submitStockOpname`, `reverseStockMovement` | Rendah–Sedang (seluruh caller & test lama utuh) |
| `src/data/admin.ts` | Diubah | Parameter opsional `extras` (kategori & konversi) di `addInventoryItem` / `updateInventoryItem` | Rendah |
| `src/data/persist.ts` | Diubah | Normalisasi non-destruktif record historis `attendance`, `inventory`, `movements` | Rendah |
| `src/pages/MyAttendancePage.tsx` | Diubah | Durasi kerja, dukungan shift malam, guard double-tap, tautan izin/lupa absen | Rendah |
| `src/pages/AttendancePage.tsx` | Diubah | 4 kartu ringkas, filter status, koreksi inline beraudit, ekspor CSV | Rendah |
| `src/pages/InventoryPage.tsx` | Diubah | Pencarian/filter kategori, konversi satuan beli, alasan pakai/rusak, Stock Opname, soft-deactivate, CSV | Rendah–Sedang |
| `src/data/dev3-attendance.test.ts` & `dev3-inventory.test.ts` | **Baru** | 14 test suite komprehensif (Section 34–38) | Nihil |

---

## G. Regression Report

| Modul | Sebelum Dev 3 | Sesudah Dev 3 | Hasil Test | Status |
|---|---|---|---|---|
| Development 1 Core (`REG-001`–`REG-040`) | 17/17 PASS | 17/17 PASS | `dev1-regression.test.ts` | **PASS** |
| Development 2 Printing & Golden ESC/POS | 21/21 PASS | 21/21 PASS | `escpos.test.ts`, `dev2-printer-regression.test.ts`, `receipt.test.ts` | **PASS** (Code) · **PENDING PHYSICAL UAT** |
| Existing Shifts, Attendance & Inventory | 100% PASS | 100% PASS | `shifts.test.ts`, `domains.test.ts`, `inventory.test.ts`, `admin.test.ts`, `requests.test.ts` | **PASS** |
| Orders, Payments, Cash, Reports, POS, Projects, Payroll, Trash, Backup | 100% PASS | 100% PASS | Semua suite terkait lulus | **PASS** |

---

## H. Data Preservation Report

Terverifikasi otomatis pada lingkungan uji terisolasi (lihat [`rollback-and-uat.md`](./rollback-and-uat.md#1-data-reconciliation-report-isolated-synthetic-test-environment--section-38)): 0 data terhapus, 0 perubahan nilai finansial/kas/transaksi, 0 perubahan pada `LaundryApp`, 0 perubahan pada database produksi/VPS, dan seluruh data historis dengan field opsional `null`/hilang tetap terbaca utuh.

---

## I. Testing Results

- `node ./node_modules/oxlint/bin/oxlint src` → **PASS** (`0 errors, 0 warnings`, 126 file, 71ms)
- `node ./node_modules/vitest/vitest.mjs run` → **PASS** (**33/33 test files, 332/332 tests passed**, 0 failed, 0 skipped, 8,94s)
- `node ./node_modules/vite/bin/vite.js build` → **PASS** (`1,07s`, 2253 modul, JS `694,58 kB` gzip `196,54 kB`)
- `node ./node_modules/typescript/bin/tsc -b` → **BLOCKED** (Termux ARM64 platform limitation)
- **Error existing**: 1 Vite warning chunk > 500 kB. **Error baru**: **0**.

---

## J. Pending Business Decisions

Lihat tabel lengkap 10 keputusan (`DEC-301` s.d. `DEC-310`) beserta rekomendasi, alternatif, dan konsekuensinya di [`pending-decisions.md`](./pending-decisions.md).

---

## K. Manual Testing Guide

Lihat panduan langkah demi langkah untuk Karyawan dan Owner di [`rollback-and-uat.md`](./rollback-and-uat.md#3-manual-testing-guide-uat-per-peran--section-42k).

---

## L. Next Development Recommendation (Belum Diimplementasikan)

Sesuai roadmap Section 43, setelah Anda me-review hasil Development 1–3, mengonfirmasi keputusan bisnis terbuka, dan menyetujui langkah berikutnya:
- **Development 4 — UI/UX Modernization, Mobile Experience & Performance**: code-splitting untuk menghilangkan warning bundle > 500 kB, peningkatan ergonomi satu tangan di smartphone Android, loading/empty/error polish lintas halaman, dan optimasi performa PWA.
- *(Atau bila prioritas utama operasional adalah pemakaian multi-HP nyata di toko, jalankan **Development 5 / Backend PostgreSQL + Auth + Storage di `dandi-vps`** lebih awal dengan persetujuan Anda.)*

---

## Checklist Definition of Done (Section 41 — Status Jujur)

- **Data Preservation (8/8)**: `PASS` (lingkungan lokal/terisolasi; DB produksi tidak disentuh)
- **Attendance**: Absen masuk/pulang, anti-duplikasi, durasi, shift lintas hari, koreksi beraudit, rekap Owner, kebijakan baru tidak aktif sepihak = `PASS`; server timestamp & multi-device DB lock = `BLOCKED` (Backend)
- **Inventory**: Stok masuk/keluar, konversi satuan, ledger, rekonsiliasi, no double deduction/addition, Stock Opname, reversal, minimum stock, auto-deduction OFF = `PASS`; server multi-user concurrency = `BLOCKED` (Backend); multi-outlet transfer = `DEFERRED` (`DEC-310`)
- **Previous Development Protection (10/10)**: `PASS` (`332/332` tests; physical printer UAT tetap `NOT TESTED`)
- **Engineering Quality**: `vite build` = `PASS`, `oxlint` = `PASS`, `vitest` = `PASS`, `tsc -b` = `BLOCKED` (Termux ARM64), Docs/Rollback/UAT = `PASS`
