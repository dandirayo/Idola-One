# Development 7 — Data Migration, VPS Deployment, Production Cutover & Go-Live

**Repository**: `dandirayo/Idola-One`
**Branch Lokal**: `development/07-migration-production-readiness` (baseline `a73a84e`, mencakup perubahan lokal Dev 4–6, belum di-commit/push/deploy)
**Referensi Lama (READ-ONLY)**: `dandirayo/LaundryApp` (`75bbb45`, 0 perubahan)
**Status Resmi**: **`DEVELOPMENT 7A–7C COMPLETED — READY FOR VPS INSPECTION APPROVAL`** *(berhenti tepat di **APPROVAL GATE 1**; tidak ada akses/perubahan VPS produksi, database nyata, storage nyata, DNS, maupun penghentian Supabase)*

## Approval Register (Section 53)

| Approval | Scope | Status Aktual | Evidence |
|---|---|---|---|
| **Development 7A** | Readiness & Architecture Audit | **APPROVED & DONE** | Instruksi Owner + [`migration-plan-and-mapping.md`](./migration-plan-and-mapping.md) |
| **Development 7B** | Local Migration Tooling | **APPROVED & DONE** | [`migration/lib/engine.mjs`](../../../migration/lib/engine.mjs), [`migration/cli.mjs`](../../../migration/cli.mjs) |
| **Development 7C** | Synthetic Migration Test (5.000 Orders) | **APPROVED & DONE** | [`dry-run-and-reconciliation-report.md`](./dry-run-and-reconciliation-report.md) + `dev7-migration-rehearsal.test.ts` |
| **Development 7D** | VPS Read-Only Inspection | **APPROVED & DONE** | [`vps-inspection-report-7d.md`](./vps-inspection-report-7d.md) (0 perubahan di VPS) |
| **VPS Provisioning** | Server Configuration & Backend Phase B | **PENDING APPROVAL** | Menunggu hasil inspeksi 7D |
| **Development 7E** | Staging Deployment & Real Device UAT | **PENDING APPROVAL** | Menunggu 7D |
| **Development 7F** | Production Backup & Isolated Real Rehearsal | **PENDING APPROVAL** | Menunggu 7E & UAT Printer Fisik |
| **Development 7G** | Final Production Data Migration | **PENDING APPROVAL** | Menunggu 7F & rekonsiliasi 0 selisih |
| **Development 7H** | Production Cutover & Go-Live | **PENDING APPROVAL** | Menunggu 7G & persetujuan eksplisit `APPROVE DEVELOPMENT 7H` |
| **Development 7I** | Post-Go-Live Monitoring & Stabilization | **PENDING APPROVAL** | Menunggu 7H |
| **Legacy Shutdown** | Penghentian Sistem Lama (`LaundryApp`/Supabase) | **PENDING APPROVAL** | Hanya setelah pilot stabil & semua syarat terpenuhi |
| **Legacy Data Deletion** | Penghapusan Data Lama | **NOT AUTHORIZED** | Dilarang tanpa instruksi terpisah |

## Indeks Dokumen Development 7

| Dokumen | Isi Utama |
|---|---|
| [`migration-plan-and-mapping.md`](./migration-plan-and-mapping.md) | Source of Truth Matrix, Schema Mapping `LaundryApp` → `Idola-One`, Transformation Rules, Auth/Storage/Device Migration Plan, Diagram Mermaid |
| [`dry-run-and-reconciliation-report.md`](./dry-run-and-reconciliation-report.md) | Hasil nyata dry-run 5.000 transaksi, crash-resume recovery drill, idempotency re-run, rekonsiliasi finansial/stok/absensi/storage & estimasi downtime |
| [`vps-cutover-and-rollback-runbook.md`](./vps-cutover-and-rollback-runbook.md) | Rencana & Runbook 7D–7I (VPS Inspection, Staging, Production Backup, Cutover, 2-Mode Rollback, Monitoring 30 Hari & Retensi Legacy — belum dieksekusi) |
| [`final-report-7a-7c.md`](./final-report-7a-7c.md) | Laporan Akhir Development 7A–7C (Bagian A–N), Checklist DoD & Approval Gate 1 |
| [`server-phase-d-report.md`](./server-phase-d-report.md) | Laporan Server Phase D1–D2 (Staging/UAT, Source of Truth 35 tabel, Perbaikan Tooling, Synthetic Drill & Rencana D3–D7) |
| [`server-phase-d3-audit-report.md`](./server-phase-d3-audit-report.md) | Laporan Server Phase D3 (Production Read-Only Data Audit — Status C: Pending Read-Only Access, Schema Inventory 35 Tabel, Issue Register & 17 Modular SQL Audit Scripts) |
| [`not-yet.md`](./not-yet.md) | Daftar lengkap seluruh item yang belum selesai (D3 live, UAT & printer fisik, gap skema/keamanan, provisioning VPS, D4–D7, E–G, post-release & git push) |
