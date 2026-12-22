---
title: Frontend Overview, Folder Structure & Routing — Idola One
document_id: DOC-FE-001
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./state-and-components.md
  - ./design-system.md
  - ./pwa-architecture.md
---

# Frontend Overview, Folder Structure & Routing

## 1. Ringkasan Frontend (`IMPLEMENTED`)
Frontend **Idola One** dibangun dengan **React `19.3.1`**, **TypeScript `7.0.2` (strict)**, **Vite `8.3.8`**, **React Router `8.5.1`**, dan **Tailwind CSS `4.3.5`**. Path alias `@/` dipetakan ke `./src/` di `tsconfig.json` dan `vite.config.ts`. Base path mendukung konfigurasi dinamis melalui `VITE_BASE` (default `/` untuk VPS `https://idola-one.my.id`, dan `/Idola-One/` untuk GitHub Pages).

## 2. Struktur Folder `src/`

```text
src/
├── main.tsx               # Entry point React + AuthProvider + RouterProvider
├── index.css              # Token warna @theme (Eduplex), font DM Sans, CSS @media print
├── styles/components.css  # Kelas standar (.btn, .field, .card, .seg, .nav-link, .chip-check)
├── app/
│   ├── router.tsx         # 33 definisi rute + basename support
│   └── AppShell.tsx       # Shell responsif (sidebar desktop, bottom nav mobile, banner pratinjau)
├── components/            # 18 komponen reusable (BarChart, ConfirmDialog, DataList, PrintDialog, dll.)
├── data/                  # Store in-memory, persist.ts, admin.ts, trash.ts, backup.ts, seed-services.ts + 12 test files
├── lib/                   # Pure business logic (orders, finance, payroll, points, pos, projects, receipt, access, contact-sync) + 16 test files
└── pages/                 # 36 halaman fitur per modul
```

## 3. Peta Routing & Penjaga Akses (`src/app/router.tsx` & `src/lib/access.ts`)

| Kelompok | Routes | Akses (`canOpen`) |
|---|---|---|
| Publik / Sesi | `/sign-in`, `/businesses` | Semua pengguna |
| Beranda & Umum | `/dashboard`, `/notifications`, `/profile` | Semua pengguna terautentikasi |
| Operasional Laundry | `/orders`, `/orders/me`, `/orders/new`, `/orders/:orderId`, `/customers`, `/customers/:customerId`, `/services`, `/inventory` | Owner Laundry & Karyawan Laundry *(Layanan read-only & Stok pakai-saja untuk karyawan)* |
| Pengajuan & HR Pribadi | `/requests/new`, `/requests/me`, `/attendance/me`, `/shifts/me`, `/reports/payments` | Karyawan Laundry *(khusus `/requests/me`, `/attendance/me`, `/shifts/me` ditutup bagi Owner)* |
| Manajemen Owner Laundry | `/requests/review`, `/employees`, `/shifts`, `/attendance`, `/cashbook`, `/payroll`, `/reports`, `/projects`, `/audit`, `/trash`, `/backup`, `/businesses/manage`, `/settings/shop` | **Khusus Owner Laundry** |
| POS Minuman | `/pos`, `/pos/cashier`, `/pos/products` | Owner & Karyawan anggota usaha `beverage` |
| Fallback | `*` (`NotFoundPage`), `AccessDeniedPage` | Semua |

> **Temuan Audit (`GAP`)**: Pada `src/lib/access.ts`, Owner saat ini masih dapat mengakses `/requests/new` karena `allowed['owner:laundry']` memuat prefix `/requests`, padahal form buat pengajuan ditujukan bagi karyawan. Catatan ini masuk Technical Debt (`TD-03`).
