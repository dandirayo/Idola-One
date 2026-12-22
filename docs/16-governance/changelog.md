---
title: Changelog — Idola One
document_id: DOC-GOV-004
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ../PROGRESS_TRACKER.md
  - ../17-ai-context/current-progress.md
---

# Changelog — Idola One

Riwayat perubahan aktual berdasarkan `git log` repository `dandirayo/Idola-One`.

## [Unreleased — Documentation Consolidation] — 2026-12-22
- **Docs**: Menyelesaikan audit menyeluruh Stage 1, Stage 2, Stage 2B (perbandingan lintas repo dengan `LaundryApp` `75bbb45`), serta konsolidasi penuh dokumentasi Single Source of Truth di `docs/` (Stage 3–9), termasuk Golden Receipt Reference, Redesign Blueprint Absensi & Inventory, Security Docs, Master Development Plan, dan AI Context.
- **Infra (`dandi-vps`, di luar repo)**: Domain resmi `https://idola-one.my.id` aktif dengan Caddy Auto-HTTPS, fokus khusus `Idola-One`, dan cron auto-pull 5 menit.

## Riwayat Commit Kode Aktual (Terverifikasi `git log`)
- **`b1b6984`** — Tambah cepat layanan dengan harga sendiri dan deteksi duplikat di Pesanan Baru.
- **`21bf297`** — Perbaiki filter kategori Pusat Pengajuan di HP (satu baris geser).
- **`e035ac0`** — Manajemen kategori layanan: tambah, ubah nama, hapus, dan pindahkan layanan.
- **`8785bd5`** — Rincian layanan (subkategori/ukuran/bahan/estimasi), transaksi terbesar di laporan keuangan, label catatan owner.
- **`5eb61c2`** — Rapikan tampilan HP: kartu pesanan, filter geser, jarak 16 px.
- **`1e4d268` / `d924ee9`** — Form pengajuan terstruktur (termasuk Lupa Absen), Biaya Operasional, dan perbaikan alamat Pages.
- **`ce8d087`** — Paritas aplikasi Android, top bar baru, dan keputusan PRD tanpa Supabase.
- **`7fe15bb`** — Katalog layanan asli: 161 layanan aktif, satuan `pasang`/`set`/`m`/`m²`, dikelompokkan per kategori.
- **`15f3529`** — Tampilan HP: skala sentuh, bilah navigasi bawah, layar karyawan besar.
