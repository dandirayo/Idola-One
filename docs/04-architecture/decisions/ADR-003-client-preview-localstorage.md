---
title: ADR-003 — Lapisan Store Pratinjau Client-Side (localStorage) Sementara
document_id: DOC-ADR-003
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-11-17
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./README.md
  - ../../05-frontend/state-and-components.md
---

# ADR-003: Lapisan Store Pratinjau Client-Side (`localStorage`) Sementara

- **ADR ID**: `ADR-003`
- **Date**: `2026-11-17`
- **Status**: `Accepted (Temporary — AS-IS)`

## Context & Problem
Pengembangan UI & validasi alur bisnis 36 halaman dilakukan lebih dulu sementara backend self-hosted belum dibangun. Agar Owner dapat meninjau alur end-to-end di browser tanpa kehilangan isian setiap kali refresh, dibutuhkan penyimpanan sementara.

## Decision & Rationale
Menggunakan store in-memory (`src/data/store.ts`) dengan persistensi `localStorage` (`src/data/persist.ts`, key `idola-one:data:v1`, versi `2`, debounce `300ms`, otomatis nonaktif saat Vitest & `?as=` audit visual).

## Consequences
- **Peringatan Kritis**: Mode ini **bukan database bersama** dan **tidak aman untuk operasional produksi nyata** (data hanya hidup di 1 browser, foto selfie base64 cepat memenuhi kuota `localStorage`).
- Lapisan `src/data/persist.ts` akan **dihapus/digantikan** oleh API client setelah Backend Phase B siap.
