---
title: State Management & Component Architecture — Idola One
document_id: DOC-FE-002
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./frontend-overview.md
  - ./design-system.md
  - ../06-backend/backend-overview.md
---

# State Management & Component Architecture

## 1. State Management (`AS-IS` vs `TO-BE`)

### Kondisi Aktual (`AS-IS` — `IMPLEMENTED`)
- **Auth & Business Context (`src/lib/auth.tsx`)**: React Context `AuthProvider` menyimpan `session` (`name`, `role`, `employeeId?`) ke `localStorage` (`idola.preview.session`) dan `businessId` (`idola.preview.business`). Saat `import.meta.env.DEV === true`, query string `?as=owner|em1|em2|em3&biz=b1|b2` mengaktifkan login otomatis khusus audit visual (nonaktif di build produksi).
- **Operational Data Store (`src/data/store.ts`)**: Store reaktif tunggal menggunakan `useSyncExternalStore` tanpa library eksternal. Sub-modul domain dipecah rapi ke `admin.ts`, `attendance.ts`, `backup.ts`, `business.ts`, `payroll.ts`, `pos.ts`, `projects.ts`, dan `trash.ts`.
- **Browser Persistence (`src/data/persist.ts`)**: Menyimpan state ter-serialize ke `localStorage` (`STORAGE_KEY = 'idola-one:data:v1'`, `STORAGE_VERSION = 2`) dengan debounce `300ms` dan pembungkus `try/catch` aman jika kuota penuh/mode privat. Otomatis dinonaktifkan pada Vitest & mode `?as=`.

### Strategi Transisi ke Backend (`TO-BE` — `PLANNED`)
- Seluruh fungsi baca/tulis pada `src/data/*` akan diganti atau dibungkus dengan **API Client + TanStack Query** (caching, optimistic/loading states, invalidation) serta SSE listener untuk pembaruan lintas perangkat — sementara `src/lib/*` (pure functions) tetap dipakai sebagai validasi & estimasi instan sisi client.

---

## 2. Katalog Komponen Utama (`src/components/` — 18 File)

| Komponen | Fungsi Utama | Digunakan Di |
|---|---|---|
| `ui.tsx` | Primitif UI (Card, Badge, PageHeader, EmptyState, Toast/Alert, TimeField 24 jam) | Seluruh 36 halaman |
| `DataList.tsx` | Daftar universal dengan **4 mode tampilan** (Normal, Tabel, List kecil, Grid detail) | Pesanan, Pelanggan, Layanan, Stok, Tim |
| `ConfirmDialog.tsx` | Dialog konfirmasi standar + `DeleteButton` + input alasan wajib | Seluruh aksi hapus/batal Owner |
| `PrintDialog.tsx` | Portal pratinjau cetak `58`/`80 mm`, pemisah potong, cetak Nota+Label sekali tekan (`window.print()`) | `OrderDetailPage`, `OrderNewPage`, `SettingsPage` |
| `KiloEditor.tsx` | Form khusus Owner ubah layanan kiloan pesanan `received`/`processing` | `OrderDetailPage` |
| `PaymentHistory.tsx` | Daftar riwayat pembayaran pesanan + aksi koreksi/batal pembayaran Owner | `OrderDetailPage` |
| `OrderIncentives.tsx` | Penugasan karyawan & nominal insentif untuk item sepatu/helm/tas | `OrderNewPage`, `OrderDetailPage` |
| `CashRowActions.tsx` & `ManualCashForm.tsx` | Input kas manual (termasuk `Saldo Awal`) & aksi koreksi/hapus baris kas | `CashbookPage` |
| `GoogleContactsCard.tsx` | Kartu koneksi OAuth Google Contacts & pemicu sinkron 2 arah | `CustomersPage` |
| `SelfieCapture.tsx` | Pengambilan foto selfie via kamera browser (`getUserMedia`) | `MyAttendancePage` |
| `SearchSelect.tsx` & `PeriodPicker.tsx` | Pencarian dropdown pelanggan/layanan & pemilih periode (`today`/`yesterday`/`week`/`month`/`custom`/`all`) | Pesanan, Kas, Laporan, Audit |
| `BarChart.tsx`, `MiniCalendar.tsx`, `ProgressRing.tsx` | Visualisasi grafik omzet, kalender aktivitas, dan cincin progres proyek/target | `DashboardPage`, `ProjectsPage`, `ReportsPage` |
| `BottomNav.tsx` & `LogoMark.tsx` | Navigasi bawah mobile & logo vektor SVG (dark/light, dipakai di header & cetak nota) | `AppShell`, `PrintDialog` |
