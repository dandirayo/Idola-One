---
title: AI Coding Agent Handoff (READ THIS FIRST) — Idola One
document_id: DOC-AI-001
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-25
last_verified_commit: d30d80b
classification: Public
related_documents:
  - ./project-context.md
  - ./module-map.md
  - ./critical-constraints.md
  - ../MASTER_DEVELOPMENT_PLAN.md
  - ../DECISION_LOG.md
---

# AI Coding Agent Handoff — WAJIB BACA PERTAMA

Dokumen ringkas ini dirancang agar AI Coding Agent baru (Codex, Antigravity, Claude, dll.) atau developer baru dapat langsung bekerja **tanpa mengulang audit dan tanpa merusak aturan bisnis**.

## 1. Apa Project Ini?
**Idola One** (`dandirayo/Idola-One`) adalah aplikasi web responsif multi-usaha (**Idola Laundry + POS Minuman**) yang menggantikan aplikasi Android Flutter & `admin_dashboard_web` dari repo lama `dandirayo/LaundryApp`, dengan target **100% self-hosted di VPS pribadi `dandi-vps`** (`https://idola-one.my.id`) **tanpa Supabase Cloud**.

## 2. Kondisi Saat Ini (`AS-IS`, Commit `d30d80b`)
- **Sudah tersedia & LIVE di `https://idola-one.my.id` (`dandi-vps`)**:
  - Frontend React 19 + TS strict + Vite 8 + Tailwind 4 + PWA (`idola-one-web`), Backend API Node.js (`idola-one-api`), dan PostgreSQL 16 (`idola-one-db`) berjalan self-hosted di `dandi-vps` belakang Caddy Auto-HTTPS (`/health/ready`: `database: ok`, `storage: ok`).
  - Fitur operasional lengkap & live: Pesanan + ESC/POS Bluetooth, Bulk Contact Import (Phase A–C), Tampilan Karyawan Super Simpel, Pengeluaran Cepat (Gas/Plastik `30–55`/Freelance `kg`+`item`), Lembur & Masuk Hari Libur (+Rp20rb), Hitung-hitungan Akhir Mingguan Owner, Pengingat Jatuh Tempo + Izin Notifikasi Browser, Kabari via WhatsApp (rincian harga + notes + default WA Business), Kontrol Penuh Absensi Owner, dan Proyek Thrifting (karung/kg/potongan Lalamove).
  - Log trace perubahan lengkap tercatat di [changelog.md](../16-governance/changelog.md) dan seluruh aktivitas mutasi aplikasi tercatat otomatis di menu **Audit** (`/audit`).
- **Belum selesai (`GAP` — Lihat `docs/development/development-7/not-yet.md`)**:
  1. Eksekusi live 17 script SQL read-only **Server Phase D3** pada database produksi `LaundryApp` (menunggu akses read-only DB/storage).
  2. Uji fisik berdampingan printer Bluetooth thermal toko (`physical-printer-uat.md`) & sign-off Owner UAT.
  3. **Server Phase D4–D7** (backup produksi, restore terisolasi, rehearsal migrasi data nyata, cutover) dan **Contact Phase D** (Google OAuth & People API).

## 3. Prioritas Berikutnya (Setelah Owner Menyetujui Keputusan di `DECISION_LOG.md`)
1. Konfirmasi 6 keputusan terbuka (`DEC-001` s.d. `DEC-006`) di [DECISION_LOG.md](../DECISION_LOG.md).
2. Eksekusi **Phase B** ([MASTER_DEVELOPMENT_PLAN.md](../MASTER_DEVELOPMENT_PLAN.md)): bangun Backend Fastify + PostgreSQL + Auth/RBAC + transaksi atomik Order/Payment/Cash.
3. Eksekusi **Phase C**: porting engine byte ESC/POS dari `LaundryApp/bluetooth_receipt_printer.dart` ke `src/lib/escpos.ts` + RawBT/Wrapper.

## 4. Yang TIDAK Boleh Diubah / Dilanggar
- **Jangan** memisahkan web kasir dan web admin ke repo/branch berbeda (`ADR-001`).
- **Jangan** memperkenalkan kembali Supabase Cloud atau SaaS berbayar (`ADR-002`).
- **Jangan** menggunakan floating point untuk total/pembulatan uang (`BR-ORD-001`).
- **Jangan** mencampur status pengerjaan laundry dengan status pembayaran (`BR-ORD-005`).
- **Jangan** mengubah/menghapus baris Audit Trail, atau menghapus data produksi lama Supabase sebelum cutover & pilot ≥ 14 hari selesai.
- **Jangan** melakukan `git push`, deployment, atau migration produksi tanpa persetujuan eksplisit Owner.

## 5. Urutan Dokumen Wajib Baca
1. [project-context.md](./project-context.md) & [critical-constraints.md](./critical-constraints.md)
2. [module-map.md](./module-map.md) & [business-knowledge.md](./business-knowledge.md)
3. [DECISION_LOG.md](../DECISION_LOG.md) & [PROGRESS_TRACKER.md](../PROGRESS_TRACKER.md)
4. [MASTER_DEVELOPMENT_PLAN.md](../MASTER_DEVELOPMENT_PLAN.md)

## 6. Cara Memverifikasi Perubahan Kode
```bash
npm run lint && npm test && npm run build
```
*(Semua 28 suite test Vitest & TypeScript strict wajib hijau sebelum selesai, dan perbarui dokumen terkait sesuai tabel di `16-governance/coding-and-doc-standards.md`.)*
