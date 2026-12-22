---
title: External Integrations — Idola One
document_id: DOC-BE-003
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./backend-overview.md
  - ../20-printing/printer-architecture-and-compatibility.md
  - ../99-archive/07-GOOGLE-CONTACTS.md
---

# External Integrations — Idola One

Dokumen ini menginventarisasi **seluruh integrasi eksternal aktual** yang ditemukan di source code `Idola-One` (`b1b6984`) serta pembaruan konfigurasi domain **`https://idola-one.my.id`**. Tidak ada integrasi Supabase di kode `Idola-One`.

---

## 1. Google Contacts Sync (Google Identity Services + People API) — `IMPLEMENTED` (Opsional)
- **Sumber Kode**: `src/lib/contact-sync.ts` (aturan murni + unit test), `src/lib/google-contacts.ts` (GIS OAuth & People API v1), `src/components/GoogleContactsCard.tsx`.
- **Tujuan**: Pengganti fitur `flutter_contacts` Android pada `LaundryApp`.
- **Cara Kerja**:
  - Owner klik **Hubungkan Google** di `/customers`, memberi izin scope `contacts` & `userinfo.email`.
  - Token akses **hanya disimpan di memori tab** (tidak di `localStorage`) — otomatis kedaluwarsa saat tab ditutup atau ~1 jam.
  - Aturan sinkron:
    1. Impor kontak Google yang nomornya (dinormalkan via `phoneKey`, min. 9 digit) belum ada di aplikasi; akhiran `" CS"` dibuang (`stripCs`).
    2. Ekspor pelanggan baru ke Google dengan akhiran `" CS"` (`withCs`); pelanggan contoh pratinjau tidak pernah dikirim.
    3. Samakan nama kontak yang nomornya sudah ada; auto-sync saat halaman Pelanggan dibuka dibatasi maksimal 1× per 2 menit.
  - Fitur *"Reset kontak"* & *"Hapus Selain CS"* dari Android sengaja tidak dibuat untuk mencegah kehilangan kontak.
- **Konfigurasi Google Cloud Console (Pembaruan Domain Produksi)**:
  - **Authorized JavaScript origins** wajib menyertakan:
    - `https://idola-one.my.id` *(domain produksi VPS — ditambahkan dibanding dokumen lama `07-GOOGLE-CONTACTS.md`!)*
    - `http://localhost:5173` & `http://127.0.0.1:5173` (pengembangan lokal)
    - `https://dandirayo.github.io` (opsional jika GitHub Pages masih dipakai)
  - Variabel build: `VITE_GOOGLE_CLIENT_ID` (bukan rahasia; public OAuth Web Client ID).

## 2. WhatsApp Deep Link (`wa.me`) — `IMPLEMENTED`
- **Sumber Kode**: `src/lib/reports.ts` (`whatsappUrl`), `src/lib/orders.ts` (`readyPickupMessage`, `normalizePhone`).
- **Cara Kerja**: Membuka `https://wa.me/62...?text=<encoded>` langsung dari browser tanpa API WhatsApp berbayar (Rp 0). Digunakan untuk mengirim pesan "Siap Diambil" ke pelanggan dan mengirim Laporan Pembayaran harian karyawan ke `shop.ownerPhone`.
- **Fallback**: Jika nomor tidak valid (`< 9` digit), membuka `https://wa.me/?text=...` sehingga kasir tetap bisa memilih penerima manual.

## 3. Google Fonts (`DM Sans`) — `IMPLEMENTED`
- **Sumber Kode**: `index.html` (`fonts.googleapis.com`, `fonts.gstatic.com`).
- **Dampak Offline**: Non-kritis; browser otomatis fallback ke font sistem jika internet mati. (Pada optimasi PWA mendatang, font dapat di-bundle lokal seperti `LaundryApp/assets/fonts/` agar 100% offline.)

## 4. Bluetooth Thermal Printer Bridge (`TO-BE` — Phase C)
- Lihat spesifikasi lengkap di [20-printing/printer-architecture-and-compatibility.md](../20-printing/printer-architecture-and-compatibility.md) (RawBT Intent / Thin Android Wrapper).
