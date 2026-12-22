# Development 1 — Test & Verification Results

**Tanggal Eksekusi**: 2026-12-22
**Lingkungan Uji**: Isolated native ext4 scratch runner (`Node v26.15.0`, `Vitest 5.1.0`, `Oxlint 1.93.0`, `Vite 8.3.8`) di Termux Android ARM64 — **tanpa koneksi backend/produksi, tanpa data pelanggan asli, tanpa printer fisik**.

---

## 1. Perbandingan Baseline vs Pasca-Perubahan

| Pemeriksaan | Baseline (`b1b6984`) | Pasca Development 1 | Perubahan |
|---|---|---|---|
| **Vitest Test Files** | 28 passed (28/28) | **29 passed (29/29)** | `+1` file (`src/data/dev1-regression.test.ts`), **0 gagal** |
| **Vitest Test Cases** | 280 passed (280/280) | **297 passed (297/297)** | `+17` test cases regresi, **0 existing test diubah/dilemahkan** |
| **Oxlint (`src/`)** | 0 errors, 0 warnings (117 files) | **0 errors, 0 warnings (118 files)** | Bersih |
| **Vite Production Build** | PASS (`640,23 kB` JS, 1 chunk warning) | **PASS (`643,29 kB` JS, 1 chunk warning, 791ms)** | Stabil, 0 error |
| **TypeScript (`tsc -b`)** | **BLOCKED** (no `android-arm64` binary) | **BLOCKED** (platform Termux ARM64) | Perlu verifikasi di CI/x86_64/linux-arm64 |
| **Repository `LaundryApp`** | Clean (`0` perubahan) | **Clean (`0` perubahan)** | Terlindungi 100% |

---

## 2. Pemisahan Hasil Berdasarkan Kategori Pengujian

| Kategori Pengujian | Status | Detail Bukti |
|---|---|---|
| **Unit Tests** (`src/lib/*.test.ts`) | **PASS** | 14/14 test files lulus (termasuk `access.test.ts`, `dashboard.test.ts`, `orders.test.ts`, `finance.test.ts`, `reports.test.ts`, `receipt.test.ts`, `search.test.ts`, `points.test.ts`, `pos.test.ts`, `projects.test.ts`, `payroll.test.ts`, `shifts.test.ts`, `notifications.test.ts`, `format.test.ts`, `contact-sync.test.ts`) |
| **Store / Integration Tests** (`src/data/*.test.ts`) | **PASS** | 15/15 test files lulus (termasuk `dev1-regression.test.ts`, `store.test.ts`, `orders-store.test.ts`, `admin.test.ts`, `correction.test.ts`, `trash.test.ts`, `persist.test.ts`, `backup.test.ts`, `domains.test.ts`, `finance-domains.test.ts`, `inventory.test.ts`, `requests.test.ts`, `team.test.ts`) |
| **Static Lint & Bundle Check** | **PASS** | `oxlint src` 0 warning / 0 error; `vite build` 2249 modul terkompilasi sukses |
| **TypeScript CLI (`tsc -b`)** | **BLOCKED** | `typescript@7.0.2` memerlukan paket `@typescript/typescript-android-arm64` yang tidak tersedia di Termux Android; wajib dijalankan di Linux x86_64/ARM64 atau GitHub Actions sebelum merge/deploy |
| **Browser End-to-End (E2E) Test** | **NOT RUN** | Tidak ada Playwright/Cypress di `package.json` dan tidak ada browser headless dijalankan di Termux |
| **Manual Interactive UI Test** | **NOT RUN** | Verifikasi `OrderNewPage.tsx` & `OrderDetailPage.tsx` dilakukan melalui static inspection + `oxlint` + `vite build`; uji klik manual di HP Android direkomendasikan sebelum rilis |
| **Physical Device / Thermal Printer Test** | **NOT RUN** | Dilarang menggunakan printer fisik tanpa persetujuan; dijadwalkan di Development 2 |
| **Multi-User / Server Concurrency Test** | **BLOCKED** | Backend PostgreSQL & API belum dibangun (`REG-030`, `REG-033` menunggu Phase B) |

---

## 3. Ringkasan Status 40 Skenario Wajib (`REG-001` – `REG-040`)

- **PASS (Automated Vitest)**: **35 skenario** (33 penuh + 2 client-level guard dengan catatan batas infrastruktur: `REG-016` overpay guard, `REG-018` in-memory retry, `REG-032` store atomicity)
- **NOT APPLICABLE**: **1 skenario** (`REG-011` Diskon — fitur tidak ada di kedua repo)
- **BLOCKED (Menunggu Backend Phase B)**: **2 skenario** (`REG-030` Session expired server, `REG-033` Konkurensi 2 pengguna simultan)
- **NOT RUN (Hardware Fisik — Development 2)**: Aspek cetak fisik pada `REG-032` & `REG-036` (aspek template/store-level **PASS**)
- **FAIL**: **0 skenario**
