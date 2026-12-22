# Development 5 — Security, Reliability, Backup & Self-Hosted VPS Infrastructure

**Repository**: `dandirayo/Idola-One`
**Branch Lokal**: `development/05-security-reliability-infrastructure` (dari baseline `a73a84e`, mencakup perubahan lokal Dev 4, belum di-commit/push/deploy)
**Referensi Lama (READ-ONLY)**: `dandirayo/LaundryApp` (`75bbb45`, 0 perubahan)
**Status**: **DEVELOPMENT 5 IMPLEMENTED — PENDING INFRASTRUCTURE VERIFICATION** *(tidak ada perubahan pada VPS produksi, database nyata, atau `LaundryApp`)*

## Indeks Dokumen Development 5

| Dokumen | Isi Utama |
|---|---|
| [`baseline-and-architecture.md`](./baseline-and-architecture.md) | Inventaris arsitektur aktual vs target, audit ketergantungan Supabase, diagram Mermaid, matriks software VPS, resource planning `dandi-vps`, struktur direktori Linux |
| [`security-review-report.md`](./security-review-report.md) | Temuan review keamanan defensif, autentikasi/RBAC, isolasi multi-bisnis/outlet, upload & storage security, environment & secret management, reliability & failure handling |
| [`backup-and-dr-plan.md`](./backup-and-dr-plan.md) | Strategi backup 3-2-1, usulan jadwal/retensi, RPO/RTO, hasil nyata local restore drill (100 transaksi + 2 attachment), dan Disaster Recovery Plan 17 skenario |
| [`vps-runbook-pemula.md`](./vps-runbook-pemula.md) | Panduan operasional VPS ramah pemula dalam Bahasa Indonesia (23 prosedur bertag keselamatan) |
| [`final-report.md`](./final-report.md) | Laporan Akhir Development 5 (Bagian A–O) & Checklist Definition of Done |

## Artefak Kode & Konfigurasi Lokal yang Dibuat

- Keamanan & Reliability: [`src/lib/security.ts`](../../../src/lib/security.ts), [`src/data/backup.ts`](../../../src/data/backup.ts) (integritas & rekonsiliasi), [`src/data/dev5-security-reliability.test.ts`](../../../src/data/dev5-security-reliability.test.ts)
- Infrastruktur Self-Hosted (Template Lokal): [`.env.example`](../../../.env.example), [`infra/Dockerfile`](../../../infra/Dockerfile), [`infra/.dockerignore`](../../../infra/.dockerignore), [`infra/docker-compose.selfhosted.yml`](../../../infra/docker-compose.selfhosted.yml), [`infra/Caddyfile.idola-one.template`](../../../infra/Caddyfile.idola-one.template), [`infra/postgres/init-roles.sql.template`](../../../infra/postgres/init-roles.sql.template)
- Otomasi Backup/Restore Terisolasi: [`scripts/backup-local.mjs`](../../../scripts/backup-local.mjs), [`scripts/restore-local.mjs`](../../../scripts/restore-local.mjs)
- CI Quality Gate (Non-Deploy): [`.github/workflows/ci.yml`](../../../.github/workflows/ci.yml)
