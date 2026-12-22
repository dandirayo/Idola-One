---
title: Design System, Responsive Layout & Accessibility — Idola One
document_id: DOC-FE-003
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./frontend-overview.md
  - ../99-archive/05-DESIGN-SYSTEM.md
  - ../16-governance/technical-debt-and-risks.md
---

# Design System, Responsive Layout & Accessibility

> Konsolidasi dari [99-archive/05-DESIGN-SYSTEM.md](../99-archive/05-DESIGN-SYSTEM.md) dan hasil audit visual `audit/laporan-audit-1.md` & `audit/laporan-audit-2.md` (terverifikasi terhadap `src/index.css`, `src/styles/components.css`, `src/components/ui.tsx`).

## 1. Identitas Visual (Gaya "Eduplex")
- **Tipografi**: `DM Sans` (400/500/600/700 via Google Fonts di `index.html`, fallback sistem sans-serif).
- **Palet Token (`src/index.css` `@theme`)**:
  - Sidebar & aksen gelap (`#1e1e2d` / `#1f1f2e`), permukaan bersih (`surface` putih, `canvas` `#f6f6f2`), aksen utama hijau-limau (brand highlight) & kartu status pastel yang konsisten.
- **Ikonografi**: 100% ikon vektor **Lucide React** terpusat di `src/lib/icons.ts` (tanpa emoji dekoratif).

## 2. Skala Kontrol & Komponen Seragam
- Tinggi tombol & field distandarkan pada skala **`36 / 40 / 44 / 48 px`** untuk kenyamanan sentuh satu tangan di HP karyawan (diverifikasi 587 kontrol pada `audit/laporan-audit-2.md`).
- Kelas standar di `src/styles/components.css`: `.btn`, `.btn-primary`, `.btn-secondary`, `.btn-danger` (`background-repeat: no-repeat`), `.icon-btn`, `.field`, `.field-area` (radius 14 px), `.seg` / `.seg-item`, `.nav-link` / `.is-active`, `.scroll-thin`.
- **4 Mode Tampilan Daftar (`DataList.tsx`)**: Normal, Tabel, List kecil, dan Grid detail.

## 3. Responsiveness (Terverifikasi Audit Visual)
- Diuji pada 3 viewport utama: **Desktop (`1280 px`)**, **Tablet (`768 px`)**, dan **Mobile (`375 px`)** melintasi 29+ halaman (**87 tangkapan layar, 0 horizontal overflow**).
- Layout desktop memakai sidebar kiri + kolom kanan hanya pada layar `>= 1536 px`; mobile memakai **Bottom Navigation (`BottomNav.tsx`)**, filter geser satu baris (`21bf297`), grid KPI 2 kolom, dan jarak tepi 16 px (`5eb61c2`).
- Safe-area HP modern didukung lewat `viewport-fit=cover` dan `env(safe-area-inset-bottom)`.

## 4. Accessibility (`IMPLEMENTED` & `TO-BE`)
- **Sudah diterapkan**: Setiap halaman memiliki heading `<h1>` yang jelas, dialog konfirmasi & cetak memakai `role="dialog"`, `aria-modal="true"`, `aria-label`, dukungan tombol `Escape`, `aria-pressed` pada segmented controls, dan ikon dekoratif bertanda `aria-hidden`.
- **Perbaikan Minor Tersisa (`audit/laporan-audit-2.md` → `technical-debt-and-risks.md`)**:
  1. Kartu Masuk/Keluar Buku Kas di mobile dapat dibuat 2 kolom berdampingan.
  2. Checkbox "Tampilkan yang nonaktif" di Tim/Pelanggan/Layanan diseragamkan ke `chip-check`.
  3. Tambahkan indikator bayangan bawah pada sidebar layar pendek agar terlihat bisa digulir.
  4. Uji fokus keyboard & screen reader penuh pada perangkat nyata (`UNVERIFIED`).
