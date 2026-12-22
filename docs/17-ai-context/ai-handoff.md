---
title: AI Coding Agent Handoff (READ THIS FIRST) — Idola One
document_id: DOC-AI-001
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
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

## 2. Kondisi Saat Ini (`AS-IS`, Commit `b1b6984`)
- **Sudah tersedia (`IMPLEMENTED`)**: Frontend React 19 + TS strict + Vite 8 + Tailwind 4 lengkap (**36 halaman**, **18 komponen**, **28 suite test Vitest** termasuk uji properti kas 300 langkah), live sebagai pratinjau di `https://idola-one.my.id` (`dandi-vps`, Caddy Auto-HTTPS, cron auto-pull 5 menit).
- **Belum tersedia (`GAP` — Blocker Produksi)**:
  1. Backend API (Node.js 22 + Fastify + TypeScript) & PostgreSQL 16 aktif (`shared_postgres`).
  2. Autentikasi nyata (`argon2id` + `HttpOnly` cookie) & RBAC backend per `shop_id`/`business_id`.
  3. Jalur cetak **Bluetooth Thermal ESC/POS** (RawBT / Thin Android Wrapper) + uji fisik printer toko.
  4. Storage server untuk foto selfie (`/srv/storage/idola-one`) + redesign Absensi & Inventory.
  5. Migrasi & rekonsiliasi data produksi dari Supabase `LaundryApp` → `dandi-vps`.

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
