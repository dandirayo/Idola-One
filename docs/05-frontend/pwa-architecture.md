---
title: PWA Architecture (AS-IS vs TO-BE) — Idola One
document_id: DOC-FE-004
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./frontend-overview.md
  - ../19-legacy-comparison/platform-capability-gap.md
  - ../20-printing/printer-architecture-and-compatibility.md
---

# PWA Architecture — Idola One

## 1. Kondisi Aktual (`AS-IS` — `IMPLEMENTED` Parsial)
- **Web App Manifest**: Tersedia di `public/manifest.webmanifest` (`name: "Idola One"`, `display: "standalone"`, `start_url: "./"`, `theme_color: "#1e1e2d"`, `background_color: "#f6f6f2"`, ikon `favicon.svg`) dan ditautkan dari `index.html` bersama `<meta name="mobile-web-app-capable" content="yes">`.
- **HTTPS**: Aktif penuh di `https://idola-one.my.id` melalui Caddy Let's Encrypt (prasyarat utama PWA sudah terpenuhi).
- **Service Worker**: **BELUM TERSEDIA (`NO_SERVICE_WORKER`)**. Artinya, aplikasi belum dapat menampilkan halaman saat internet mati total, belum memiliki caching aset otomatis, dan belum mendukung **Web Push Notification**.

## 2. Rancangan Target (`TO-BE` — Phase E)
1. **Service Worker (`vite-plugin-pwa` / Workbox)**:
   - *Precache* app shell (HTML, JS, CSS, font, ikon) dengan strategi `StaleWhileRevalidate` / `NetworkFirst` agar pembaruan di VPS langsung diterima karyawan saat reload.
   - **Larangan Cache Mutasi**: Endpoint mutasi (`/api/orders`, `/api/payments`, `/api/cash`, `/api/inventory`) **dilarang** di-cache oleh Service Worker; hanya data baca (daftar layanan, pelanggan) yang boleh memiliki read-cache ringan + banner indikator offline yang tegas.
2. **Web Push Notification (Pengganti FCM)**:
   - Menggunakan standar **Web Push (VAPID keys gratis 100%, tanpa Firebase/Google Cloud)** yang dikirim dari Fastify API saat ada pengajuan karyawan baru atau pesanan belum lunas lewat tenggat.
   - *Catatan iOS*: Di Safari iOS, Web Push hanya bekerja setelah pengguna menekan *"Add to Home Screen"* (install PWA).
3. **Batas Kemampuan PWA untuk Printer Thermal**:
   - Bahkan dengan PWA penuh, browser tidak dapat membuka koneksi **Bluetooth Classic SPP**. Karena itu, PWA tetap membutuhkan jalur hybrid (**RawBT Intent** atau **Thin Android Wrapper**) untuk mencetak ke printer thermal toko.
