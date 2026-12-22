---
title: Frequently Asked Questions (FAQ) — Idola One
document_id: DOC-USR-004
version: 1.0.0
status: In Review
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./getting-started.md
  - ../13-operations/monitoring-and-troubleshooting.md
  - ../20-printing/printing-testing-and-troubleshooting.md
---

# FAQ — Idola One

**1. Kenapa data yang saya masukkan di `https://idola-one.my.id` sekarang tidak muncul di HP lain?**
Karena per commit `b1b6984`, aplikasi masih berada pada **Mode Pratinjau (`AS-IS`)** yang menyimpan data di `localStorage` masing-masing browser. Sinkronisasi lintas perangkat aktif setelah **Phase B (Backend Fastify + PostgreSQL di `dandi-vps`)** diimplementasikan.

**2. Kenapa total harga pesanan naik beberapa ratus rupiah dari perkalian berat × harga?**
Sesuai aturan bisnis (`BR-ORD-001`), total pesanan dibulatkan **ke atas** ke kelipatan `Rp1.000` (contoh: `3,7 kg × Rp8.000 = Rp29.600` dibulatkan menjadi `Rp30.000`, selisih `+Rp400` tertulis jelas di nota).

**3. Apakah pelanggan boleh mengambil cucian jika baru bayar DP / belum lunas?**
**Boleh** (`BR-ORD-005`). Status barang (`Diambil`) terpisah dari status bayar (`DP` / `Belum Bayar`). Sisa tagihan tetap tercatat di piutang dan Tanda Terima menampilkan label `BELUM LUNAS`.

**4. Bagaimana jika saya salah menghapus pesanan atau salah input nominal bayar?**
Owner dapat menggunakan fitur **Koreksi Pembayaran** di detail pesanan, atau memulihkan pesanan yang terhapus dari menu **Sampah (`/trash`)**. Seluruh riwayat tercatat otomatis di **Audit (`/audit`)**.

**5. Apakah nota sudah bisa dicetak langsung ke printer Bluetooth toko dari browser?**
Pada versi `AS-IS` baru tersedia pratinjau cetak browser (`window.print()` / Simpan PDF). Cetak langsung Bluetooth Classic ESC/POS tanpa pairing ulang dijadwalkan pada **Phase C** menggunakan bridge **RawBT** atau **Thin Android Wrapper**.

**6. Apakah Idola One membutuhkan langganan Supabase atau biaya bulanan tambahan?**
**Tidak.** Seluruh arsitektur target (`ADR-002`) berjalan 100% mandiri (*self-hosted*) di VPS pribadi **`dandi-vps`** dan domain **`idola-one.my.id`**.
