# Development 6 — QA Audit, Traceability Matrix & Bug Register

## 1. Development Completeness Matrix (Section 6)

| Development | Target | Implementasi Aktual | Bukti Testing | Outstanding Issues | Status |
|---|---|---|---|---|---|
| **Dev 1** | Core Business Parity | Selesai di client (`store.ts`, `orders.ts`, `finance.ts`, `persist.ts`) | `dev1-regression.test.ts` (17/17 PASS) + `dev6-e2e-uat-stabilization.test.ts` | Backend server & DB lock (Phase B) | **VERIFIED (Client)** |
| **Dev 2** | Bluetooth Printer & Exact Receipt | Engine ESC/POS byte-for-byte `LaundryApp` (`escpos.ts`, `printer.ts`) | `escpos.test.ts` (14/14), `dev2-printer-regression.test.ts` (7/7), `receipt.test.ts` (15/15) | Uji cetak fisik di printer toko | **PENDING HARDWARE TEST** |
| **Dev 3** | Smart Attendance & Inventory | Overnight shift, duration, opname conflict guard, unit conversion, CSV | `dev3-attendance.test.ts` (7/7), `dev3-inventory.test.ts` (7/7) | Server timestamp & DB lock (Phase B) | **VERIFIED (Client)** |
| **Dev 4** | UI/UX & Performance | `React.lazy()` (`-62,6%` JS → `260,03 kB`), WCAG 2.2 AA+, `DEC-009` kembalian, `OfflineBanner` | `dev4-perf-regression.test.ts` (4/4), `vite build` 0 warning | Lighthouse lab & visual UAT di HP | **VERIFIED (Build/Perf) · PENDING DEVICE UAT** |
| **Dev 5** | Security, Backup & VPS Infra | `security.ts`, `backup.ts` manifest, `infra/*`, `scripts/backup-local.mjs`, `restore-local.mjs`, CI | `dev5-security-reliability.test.ts` (9/9) + CLI drill 0 diff | Backend PostgreSQL live & `pg_dump` staging | **PENDING INFRASTRUCTURE TEST** |

---

## 2. Route Coverage & No-Dead-Button Static Audit (Sections 10–11)

- **File TS/TSX non-test dipindai**: `96` file (`37` file halaman di `src/pages/`, `36` deklarasi route di `src/app/router.tsx`).
- **Broken internal `<Link>` / `navigate()` targets**: **`0`**.
- **Total elemen `<button>` dipindai**: **`179`** — **0 dead button** (seluruh tombol memiliki handler `onClick`, `onMouseDown`, `type="submit"`, atau prop spread komponen UI).
- **Temuan `TODO` / `FIXME` / `Coming Soon` / `onClick={() => {}}` / `console.log()` di `src/`**: **`0`**.
- **Catatan Transparansi**: Aplikasi masih berjalan pada mode pratinjau `localStorage` (`src/data/persist.ts`, `src/lib/auth.tsx`) hingga Backend PostgreSQL Phase B diaktifkan di VPS.

---

## 3. Bug Register & Test–Fix–Retest (Sections 47–50)

| Bug ID | Modul | Severity | Root Cause | Fix | Regression Test | Status |
|---|---|---|---|---|---|---|
| **`BUG-601`** | `src/data/backup.ts`, `scripts/backup-local.mjs`, `scripts/restore-local.mjs` | **P1 — HIGH** | Fungsi `summarizeStateMetrics` membaca `e.type === 'in'` padahal struktur aktual `CashEntry` (`src/lib/finance.ts`) memakai `e.direction === 'in'`. Akibatnya angka `Saldo kas (Rp)` pada laporan rekonsiliasi bernilai negatif keliru (walau selisih `before - after` tampak 0). | Diperbaiki ke `e.direction === 'in'` di `src/data/backup.ts` dan `(e.direction ?? e.type) === 'in'` di script CLI agar tetap kompatibel mundur. | Assertion `expect(cashRow.before).toBe(balance(endState.cash))` di `dev6-e2e-uat-stabilization.test.ts` + CLI drill ulang (`cashBalance: 520000`, diff `0`). | **RETEST PASSED** |

- **Unresolved P0**: **0**
- **Unresolved P1 (Client/Automated Scope)**: **0**

---

## 4. Requirement Traceability Matrix (Section 56)

| Req ID | Kebutuhan Bisnis | Source Code | Test Evidence | Status |
|---|---|---|---|---|
| `REQ-TRX-001` | Pembuatan transaksi, min 3kg, pembulatan Rp500, imutabilitas harga | `src/lib/orders.ts`, `src/data/store.ts` | `dev6-e2e-uat-stabilization.test.ts`, `orders.test.ts` | **PASS** |
| `REQ-PAY-001` | DP, pembayaran bertahap, pelunasan, penolakan overpay | `src/data/store.ts` | `dev6-e2e-uat-stabilization.test.ts`, `dev1-regression.test.ts` | **PASS** |
| `REQ-FIN-001` | Rekonsiliasi kas, pemisahan tunai/non-tunai, batas tanggal kabisat | `src/lib/finance.ts`, `src/lib/reports.ts` | `dev6-e2e-uat-stabilization.test.ts`, `finance.test.ts` | **PASS** |
| `REQ-PRN-001` | Exact ESC/POS parity `LaundryApp` & printer failure isolation | `src/lib/escpos.ts`, `src/lib/printer.ts` | `escpos.test.ts`, `dev2-printer-regression.test.ts` | **PASS (Code) · PENDING PHYSICAL UAT** |
| `REQ-ATT-001` | Absen masuk/pulang, durasi, overnight, anti-duplikasi, koreksi | `src/data/attendance.ts`, `src/lib/shifts.ts` | `dev3-attendance.test.ts`, `dev6-e2e-uat-stabilization.test.ts` | **PASS** |
| `REQ-INV-001` | Ledger stok akurat, konversi, concurrency anti-negatif, opname | `src/data/store.ts`, `src/lib/inventory.ts` | `dev3-inventory.test.ts`, `dev6-e2e-uat-stabilization.test.ts` | **PASS** |
| `REQ-SEC-001` | Isolasi multi-bisnis/outlet, RBAC, redaksi log, validasi upload/env | `src/lib/security.ts`, `src/lib/access.ts` | `dev5-security-reliability.test.ts`, `access.test.ts` | **PASS (Contract)** |
| `REQ-BCK-001` | Backup SHA-256, restore terisolasi, rekonsiliasi 0 selisih, no-conflict invoice | `src/data/backup.ts`, `scripts/*-local.mjs` | `dev5-security-reliability.test.ts`, `dev6-e2e-uat-stabilization.test.ts`, CLI drill | **PASS (Local)** |
| `REQ-MIG-001` | Pemetaan data `LaundryApp` → `Idola-One` idempotent & 0 selisih | Rehearsal mapper di `dev6-e2e-uat-stabilization.test.ts` | Synthetic Migration Rehearsal PASS | **PASS (Synthetic Only)** |
