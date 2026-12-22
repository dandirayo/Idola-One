---
title: Technical Debt & Risk Register — Idola One
document_id: DOC-GOV-002
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ../REGRESSION_REGISTER.md
  - ../DECISION_LOG.md
  - ../MASTER_DEVELOPMENT_PLAN.md
---

# Technical Debt & Risk Register

## 1. Technical Debt Register (`VERIFIED AGAINST SOURCE`)

| ID | Area | Finding | Impact | Recommendation | Priority |
|---|---|---|---|---|---|
| `TD-01` | Data Layer | Komentar baris 1 `src/data/store.ts` & paragraf 2 `README.md` masih menyebut data hilang saat refresh, padahal `persist.ts` menyimpan ke `localStorage`. | Membingungkan developer/AI baru | Perbarui komentar & `README.md` saat izin edit luar `docs/` diberikan | P2 |
| `TD-02` | Security / Repo | Repo `dandirayo/Idola-One` berstatus **Public** di GitHub meski `99-archive/04-BACKEND.md` meminta Private. | Detail arsitektur internal terbuka ke publik | Konfirmasi Owner (`DEC-003`) ubah ke Private sebelum Phase B | **P0** |
| `TD-03` | Access Control | `src/lib/access.ts` memberi akses prefix `/requests` untuk `owner:laundry`, sehingga Owner masih bisa membuka `/requests/new` (form buat pengajuan karyawan). | Minor inkonsistensi peran | Pisahkan `/requests/review` saja untuk Owner di `access.ts` & backend | P2 |
| `TD-04` | Frontend Bundle | Chunk JS hasil build Vite ~640 KB (~180 KB gzip), memunculkan peringatan chunk > 500 KB saat `vite build`. | Waktu muat awal sedikit lebih lambat di HP jaringan lambat | Tambahkan route-level `React.lazy()` code splitting di `router.tsx` | P2 |
| `TD-05` | CI/CD | `.github/workflows/ci.yml` memakai Node `24` sementara `deploy-pages.yml` memakai Node `22`. | Potensi perbedaan perilaku build antar workflow | Seragamkan versi Node di kedua workflow | P2 |
| `TD-06` | Printing Scale | `src/lib/receipt.ts` memakai `floor(cols/1.5)` (`1.5em`) untuk Label Cucian, lebih kecil dari ESC/POS `GS ! 17` 2×2 (`cols/2`) pada `LaundryApp`. | Label cucian kurang menonjol di rak | Kembalikan ke `2×2` (`cols/2`) pada engine `escpos.ts` Phase C | **P1** |
| `TD-07` | UI Minor (`audit/laporan-audit-2.md`) | 3 temuan visual kecil: kartu Masuk/Keluar Buku Kas bertumpuk di HP, checkbox "Tampilkan nonaktif" masih native, sidebar layar pendek tanpa fade bawah. | Minor estetika mobile | Rapikan di Phase E (UI/UX Refinement) | P3 |
| `TD-08` | Legacy Auth Debt (`LaundryApp`) | `supabase/functions/join-employee-user` memuat fallback invite `'IDOLA2026'` & `CORS: *`. | **Dilarang diwariskan** ke backend baru | Bangun pembuatan akun karyawan Owner-only di Fastify API | **P0** |

---

## 2. Risk Register

| Risk ID | Kategori | Risiko | Dampak | Probabilitas | Mitigasi |
|---|---|---|---|---|---|
| `RSK-01` | Hardware | Printer Bluetooth Classic toko gagal dicetak dari web murni | **Tinggi (Blocker)** | Tinggi | Jalur hybrid RawBT / Thin Android Wrapper + uji fisik sebelum cutover |
| `RSK-02` | Data | Selisih data atau kehilangan transaksi saat migrasi Supabase → `dandi-vps` | **Kritis** | Sedang | Dry-run staging, checklist rekonsiliasi 0 selisih, jangan tutup Supabase/APK sebelum pilot sukses |
| `RSK-03` | Concurrency | Pesanan/pembayaran ganda saat jaringan toko putus | **Tinggi** | Sedang | Wajib `Idempotency-Key` & row lock `FOR UPDATE` di backend |
| `RSK-04` | Security | Kebocoran data atau akses ilegal jika mode pratinjau dipakai produksi | **Kritis** | Rendah (terkontrol) | Banner pratinjau jelas; larangan tegas pakai produksi sebelum Auth/RBAC Phase B |
| `RSK-05` | Infra | Kerusakan VPS tunggal tanpa off-site backup | **Tinggi** | Rendah | Tambahkan off-site backup terenkripsi harian (`rclone`) + uji restore bulanan |
