---
title: Testing Strategy & QA Plan — Idola One
document_id: DOC-TST-001
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./test-cases-and-uat.md
  - ../03-requirements/requirements-traceability-matrix.md
  - ../20-printing/printing-testing-and-troubleshooting.md
---

# Testing Strategy & QA Plan

## 1. Inventaris Pengujian Eksisting (`IMPLEMENTED` — Commit `b1b6984`)
- **28 Suite Unit & Property Test (Vitest — `npm test`)**:
  - `src/data/` (12 suite): `admin.test.ts` (termasuk uji properti 300 langkah keseimbangan kas), `backup.test.ts`, `correction.test.ts`, `domains.test.ts`, `finance-domains.test.ts`, `inventory.test.ts`, `orders-store.test.ts`, `persist.test.ts`, `requests.test.ts`, `store.test.ts`, `team.test.ts`, `trash.test.ts` (300 langkah restore & saldo).
  - `src/lib/` (16 suite): `access.test.ts`, `contact-sync.test.ts`, `dashboard.test.ts`, `finance.test.ts`, `format.test.ts`, `notifications.test.ts`, `orders.test.ts`, `payroll.test.ts`, `points.test.ts`, `pos.test.ts`, `projects.test.ts`, `receipt.test.ts`, `reports.test.ts`, `requests.test.ts`, `search.test.ts`, `shifts.test.ts`.
- **Visual & Layout Audit Scripts**: `scripts/audit-shots.mjs` & `scripts/audit-measure.mjs` (hasil historis di `audit/laporan-audit-1.md` & `audit/laporan-audit-2.md`: 87 foto, 0 horizontal overflow, 587 kontrol diukur).
- **Static Checks**: `npm run lint` (`oxlint`) dan `tsc -b` pada CI (`.github/workflows/ci.yml`).

## 2. Lapisan Pengujian Target (`TO-BE` — Phase B s.d. Phase H)
1. **Unit & Domain Logic Tests**: Pertahankan 28 suite + tambah unit test byte-for-byte `src/lib/escpos.ts`.
2. **Backend Integration Tests (PostgreSQL nyata di staging/test DB)**: Uji transaksi SQL, `Idempotency-Key`, concurrency `FOR UPDATE` pada stok, serta **negative RBAC test** (karyawan/POS mencoba memanggil endpoint Owner → wajib `403`).
3. **End-to-End Tests (Playwright)**: Alur login → buat pesanan → bayar DP → pelunasan → ubah status → koreksi/hapus → pulihkan Sampah → tutup kas.
4. **Physical Device & Hardware Testing (`UNVERIFIED` saat ini)**:
   - Kamera selfie `getUserMedia` di HP Android karyawan toko.
   - Cetak fisik thermal Bluetooth 58/80 mm (8 test cases di `20-printing/printing-testing-and-troubleshooting.md`).
   - Unduhan CSV & JSON backup di Chrome Android.
5. **Security Review Policy**: Review defensif code/config & `npm audit` — tanpa pengujian penetrasi aktif pada server produksi tanpa izin Owner.
6. **Backup & Restore Test Plan**: Wajib uji restore dump SQL + rekonsiliasi 0 selisih sebelum go-live dan rutin bulanan.
