---
title: AI Context — System Knowledge — Idola One
document_id: DOC-AI-003
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./module-map.md
  - ../05-frontend/state-and-components.md
  - ../07-database/entity-relationship-diagram.md
---

# System Knowledge (AI Reference)

## Cara Kerja Sistem (`AS-IS`)
- Seluruh halaman di `src/pages/` terhubung lewat `src/app/router.tsx` (33 route) di dalam `AppShell.tsx`.
- Kontrol tampilan peran dikelola oleh `src/lib/auth.tsx` (AuthContext) dan `src/lib/access.ts` (`canOpen`, `navFor`, `accessibleBusinesses`).
- Seluruh kalkulasi domain (uang, pembulatan, periode kas, shift, insentif, nota, kontak) berada di pure module `src/lib/*`.
- State operasional berada di `src/data/store.ts` (dipecah ke `admin.ts`, `trash.ts`, `attendance.ts`, `payroll.ts`, `pos.ts`, `projects.ts`, `business.ts`, `backup.ts`) dan disimpan otomatis ke `localStorage` via `src/data/persist.ts` (`idola-one:data:v1`, v2).

## Arah Evolusi (`TO-BE`)
- **Titik Integrasi Backend**: Ganti implementasi di `src/data/*` agar memanggil Fastify REST API (`/api/v1/*`), pertahankan kontrak fungsi & `src/lib/*` sebagai shared validation/estimation.
- **Keterhubungan Antar-Modul**: Pembayaran Pesanan, Pembayaran Proyek, dan POS mengalir `IN` ke `cash_transactions`; Pembelian Stok, Pengeluaran, Gaji, Insentif, dan Kasbon mengalir lewat `expenses` → `OUT` ke `cash_transactions`; Hapus/Batal Owner membalik baris kas terkait + menulis `audit_logs` + menyimpan snapshot ke `trash_entries`.
