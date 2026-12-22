# Development 4 — Baseline & Performance Checkpoint (Immutable)

> [!IMPORTANT]
> Snapshot ini direkam **sebelum** perubahan source code Development 4 dilakukan.

---

## 1. Git & Environment Baseline

| Item | Nilai Aktual |
|---|---|
| **Repository** | `dandirayo/Idola-One` |
| **Branch** | `development/04-ui-ux-performance` (dibuat dari `main` bersih) |
| **Baseline Commit** | `a73a84e` |
| **Legacy Reference (Read-Only)** | `dandirayo/LaundryApp` (`75bbb45`, `0` perubahan) |
| **Stack Aktual** | React `19.3.1`, React Router `8.5.1`, Tailwind CSS `4.3.5`, Lucide React `1.73.0`, Vite `8.3.8` (Rolldown), Vitest `5.1.0`, Oxlint `1.93.0` |
| **State Management** | `useSyncExternalStore` + `localStorage` (`idola-one:data:v1`, `idola-one:printer:v1`, `idola-one:auto-print`) |
| **Service Worker** | Belum ada (`NO_SERVICE_WORKER`); `public/manifest.webmanifest` tersedia |
| **Dependency Baru** | `0` (tetap tanpa penambahan dependency) |

---

## 2. Baseline Build, Lint, Test & Bundle Metrics (Pre-Dev 4)

| Metrik / Check | Nilai Baseline (`a73a84e`) | Status |
|---|---|---|
| **Vitest Suite** | **33/33 test files PASS, 332/332 tests PASS** (8,94s) | **PASS** |
| **Oxlint (`src/`)** | **0 errors, 0 warnings** (126 file) | **PASS** |
| **Vite Build** | `1,07s` — **1 monolithic JS chunk `694,58 kB` (`196,54 kB` gzip)** + CSS `42,32 kB` (`9,08 kB` gzip) | **PASS (Warning > 500 kB)** |
| **TypeScript (`tsc -b`)** | `@typescript/typescript-android-arm64` tidak tersedia di Termux ARM64 | **BLOCKED (Platform)** |
| **Browser Lighthouse / Playwright Screenshots** | Tidak tersedia browser headless Chromium di Termux ARM64 | **NOT TESTED (Platform)** |
| **Development 2 Physical Printer UAT** | Menunggu uji fisik di HP & printer toko | **PENDING PHYSICAL UAT** |

---

## 3. Baseline UI/UX & Accessibility Findings (Pre-Dev 4)

1. **Monolithic Bundle (`694,58 kB`)**: Seluruh 36 halaman di-import eager di `src/app/router.tsx` sehingga memicu warning Vite `> 500 kB` dan membebani waktu muat awal HP Android.
2. **Kontras Warna WCAG AA (`--color-muted: #8a8a96`)**: Rasio kontras hanya **3,43:1** di atas `#ffffff` dan **3,18:1** di atas `#f6f6f2` (di bawah standar WCAG 2.2 AA `4,5:1` untuk teks normal).
3. **Navigasi Keyboard & Aksesibilitas**: Belum ada tautan *Skip to main content* (`Lewati ke konten utama`) dan belum ada tombol `Escape` untuk menutup laci menu HP di `AppShell.tsx`.
4. **Indikator Konektivitas Offline**: Belum ada indikator banner otomatis saat perangkat HP kehilangan sinyal internet (`navigator.onLine`).
5. **Kalkulator Kembalian Tunai (`DEC-009` — Disetujui Owner)**: Form pembayaran di `OrderDetailPage.tsx` belum memiliki quick-amount `50%` dan kalkulator uang diterima/kembalian tunai opsional.
6. **PWA Manifest**: `public/manifest.webmanifest` belum menyertakan `scope`, `orientation`, `categories`, `maskable`, dan `theme-color` di `index.html` (`#1f1f2e`) sedikit berbeda dari manifest (`#1e1e2d`).
7. **Angka KPI**: `StatCard` belum menerapkan `tabular-nums` secara konsisten.
