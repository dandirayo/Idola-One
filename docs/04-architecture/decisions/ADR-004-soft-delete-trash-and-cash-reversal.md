---
title: ADR-004 — Mekanisme Sampah (Soft Delete), Pembalikan Kas & Audit Immutable
document_id: DOC-ADR-004
version: 1.0.0
status: In Review
owner: dandirayo
created_at: 2026-11-17
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./README.md
  - ../../01-business/business-rules.md
  - ../../DECISION_LOG.md
---

# ADR-004: Mekanisme Sampah (Soft Delete), Pembalikan Kas & Audit Immutable

- **ADR ID**: `ADR-004`
- **Date**: `2026-11-17`
- **Status**: `In Review` (Menunggu konfirmasi final `DEC-007`)

## Context & Problem
Dalam operasional kasir harian, kesalahan input (pesanan dobel, salah nominal bayar, salah input pengeluaran) pasti terjadi. Menghapus data langsung secara permanen berisiko menghilangkan jejak keuangan dan merusak keseimbangan kas.

## Decision & Rationale
1. Setiap penghapusan/pembatalan oleh Owner wajib menyertakan alasan (untuk data berdampak uang).
2. Pembalikan kas dilakukan dengan menghapus/menonaktifkan baris kas terkait secara atomik dalam 1 transaksi + mencatat Audit immutable (bukan menambah baris minus), sehingga `SUM(kas) == SUM(bayar) - SUM(keluar)`.
3. Data terhapus disimpan di **Sampah (`TrashPage`)** dengan validasi keamanan saat pulihkan (tolak jika ID bentrok, data berubah, atau induk hilang).
4. **Audit Trail tidak dapat diubah atau dihapus** oleh siapa pun.

## Verification Evidence (`AS-IS`)
Diverifikasi oleh uji properti acak 300 langkah (`src/data/admin.test.ts` & `src/data/trash.test.ts`) yang menjamin saldo kas selalu seimbang setelah serangkaian operasi buat, bayar, koreksi, hapus, dan pulihkan.
