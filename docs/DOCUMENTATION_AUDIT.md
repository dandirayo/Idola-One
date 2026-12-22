---
title: Documentation Audit & Consolidation Record — Idola One
document_id: DOC-AUD-001
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./README.md
  - ./DOCUMENTATION_INDEX.md
  - ./99-archive/README.md
  - ./FEATURE_PARITY_MATRIX.md
---

# Documentation Audit & Consolidation Record

Dokumen ini mencatat hasil lengkap **Stage 1 (Discovery & Audit)**, **Stage 2 (Documentation Planning)**, dan **Stage 2B (Cross-Repository Comparative Audit)** antara `dandirayo/Idola-One` (`b1b6984`) dan `dandirayo/LaundryApp` (`75bbb45`) pada tanggal `2026-12-22`.

---

## 1. Inventory & Konsolidasi Dokumentasi Lama

| No | Dokumen Lama | Lokasi Awal | Kondisi Awal | Tindakan | Lokasi Baru (Single Source of Truth) | Status Arsip |
|---:|---|---|---|---|---|---|
| 1 | `README.md` | `README.md` (root) | Inconsistent (sebut data hilang saat refresh) | **KEEP (di luar scope edit)** | Dicatat di [technical-debt-and-risks.md](./16-governance/technical-debt-and-risks.md) menunggu izin edit root | Tidak disentuh |
| 2 | `01-PRD.md` | `docs/01-PRD.md` | Outdated (masih sebut Supabase & domain ditunda) | **UPDATE & MOVE** | [02-product/product-requirements-document.md](./02-product/product-requirements-document.md) | Diarsipkan di `docs/99-archive/01-PRD.md` |
| 3 | `02-APPFLOW.md` | `docs/02-APPFLOW.md` | Outdated (diagram sebut Sesi Supabase & RLS) | **UPDATE & SPLIT** | [15-diagrams/business-and-user-flows.md](./15-diagrams/business-and-user-flows.md) & [02-product/user-personas-and-journeys.md](./02-product/user-personas-and-journeys.md) | Diarsipkan di `docs/99-archive/02-APPFLOW.md` |
| 4 | `03-IMPLEMENTATION-PLAN.md` | `docs/03-IMPLEMENTATION-PLAN.md` | Outdated (17 Nov 2026, belum catat Audit/Backup/Trash/Points selesai di UI) | **UPDATE & SPLIT** | [IMPLEMENTATION_ROADMAP.md](./IMPLEMENTATION_ROADMAP.md) & [17-ai-context/current-progress.md](./17-ai-context/current-progress.md) | Diarsipkan di `docs/99-archive/03-IMPLEMENTATION-PLAN.md` |
| 5 | `04-BACKEND.md` | `docs/04-BACKEND.md` | Outdated (tulis domain ditunda & repo private) | **UPDATE & SPLIT** | [04-architecture/decisions/ADR-002-self-hosted-vps-no-supabase.md](./04-architecture/decisions/ADR-002-self-hosted-vps-no-supabase.md), [06-backend/backend-overview.md](./06-backend/backend-overview.md), [10-infrastructure/vps-and-network-architecture.md](./10-infrastructure/vps-and-network-architecture.md) | Diarsipkan di `docs/99-archive/04-BACKEND.md` |
| 6 | `05-DESIGN-SYSTEM.md` | `docs/05-DESIGN-SYSTEM.md` | Complete (perlu sync terbaru) | **UPDATE & MOVE** | [05-frontend/design-system.md](./05-frontend/design-system.md) | Diarsipkan di `docs/99-archive/05-DESIGN-SYSTEM.md` |
| 7 | `06-ADMIN-CRUD.md` | `docs/06-ADMIN-CRUD.md` | Complete (4 pertanyaan terbuka) | **MERGE** | [01-business/business-rules.md](./01-business/business-rules.md) & [06-backend/business-logic-and-validation.md](./06-backend/business-logic-and-validation.md) | Diarsipkan di `docs/99-archive/06-ADMIN-CRUD.md` |
| 8 | `07-GOOGLE-CONTACTS.md` | `docs/07-GOOGLE-CONTACTS.md` | Outdated (belum cantumkan `https://idola-one.my.id`) | **UPDATE & MERGE** | [06-backend/external-integrations.md](./06-backend/external-integrations.md) | Diarsipkan di `docs/99-archive/07-GOOGLE-CONTACTS.md` |
| 9 | `laporan-audit-1.md` | `audit/laporan-audit-1.md` | Complete (historis) | **KEEP (di luar `docs/`)** | Direferensikan dari [12-testing/testing-strategy-and-plan.md](./12-testing/testing-strategy-and-plan.md) | Tetap di `audit/` |
| 10 | `laporan-audit-2.md` | `audit/laporan-audit-2.md` | Complete (3 temuan minor tersisa) | **KEEP & MERGE DEBT** | 3 temuan minor dimasukkan ke [16-governance/technical-debt-and-risks.md](./16-governance/technical-debt-and-risks.md) | Tetap di `audit/` |

---

## 2. Temuan Ketidaksesuaian Dokumentasi Lama vs Source Code Aktual

1. **Visibilitas Repo (`GAP`)**: `99-archive/04-BACKEND.md` menyatakan repo harus *private*, namun di GitHub saat ini `dandirayo/Idola-One` berstatus **Public**. Seluruh dokumen di `docs/` dijaga berklasifikasi `Public`-safe (nol password, token, IP/kredensial rahasia).
2. **Domain & Hosting (`GAP`)**: Dokumen lama mencatat *"Domain: ditunda"*, padahal per `2026-12-22` domain **`https://idola-one.my.id`** sudah live di `dandi-vps` dengan Caddy Auto-HTTPS.
3. **Persistensi Pratinjau (`GAP`)**: `README.md` (paragraf 2) & komentar `src/data/store.ts` masih menyebut data hilang saat refresh, padahal `src/data/persist.ts` sudah menyimpan persisten ke `localStorage` (`idola-one:data:v1`, versi `2`).
4. **Progres Fitur (`GAP`)**: `99-archive/03-IMPLEMENTATION-PLAN.md` belum mencerminkan modul yang sudah selesai di sisi UI (`AuditPage`, `BackupPage`, `TrashPage`, `ProfilePage`, `points.ts`, `google-contacts.ts`, manajemen kategori layanan, dan 28 suite test Vitest).
5. **PWA (`GAP`)**: `public/manifest.webmanifest` tersedia, tetapi belum ada Service Worker (`NO_SERVICE_WORKER`).
6. **Perbedaan Aturan Minimum 3 kg (`LEGACY` vs `AS-IS`)**: `LaundryApp` menolak input `< 3 kg` di UI kecuali override (`allowBelowMinimum`), sedangkan `Idola-One` mengizinkan berat aktual lalu menambahkan baris `Minimal 3 kg` (`shortfall`) kecuali `skipMinKg=true`. Dicatat sebagai `OWNER DECISION` di [DECISION_LOG.md](./DECISION_LOG.md).
7. **Versi Node.js CI (`GAP`)**: `.github/workflows/ci.yml` menggunakan Node `24`, sedangkan `.github/workflows/deploy-pages.yml` menggunakan Node `22`.

---

## 3. Ringkasan Audit Keamanan Awal (Phase 2)

- **Kondisi Sebelum Audit**: Tidak ada `SECURITY.md`, tidak ada folder `09-security/`, autentikasi masih mode pratinjau tanpa password, otorisasi hanya UI guard (`src/lib/access.ts`), dan tidak ada dokumen Incident Response / DRP / Privasi Data.
- **Referensi Operasional Legacy Ditemukan**: `LaundryApp/Knowledge Core/deployment/` (`03-SECRETS-AND-ACCESS.md`, `05-OPERATIONS-RUNBOOK.md`, `06-BACKUP-ROLLBACK-DR.md`) memiliki bahan operasional yang dijadikan referensi penulisan dokumentasi baru (dengan memperbaiki temuan keamanan legacy seperti penghapusan fallback invite code hardcoded `'IDOLA2026'` dan `CORS: *` pada `join-employee-user`).
- **Tindakan Dokumentasi**: Dibangun 8 dokumen keamanan defensif lengkap di `docs/09-security/` tanpa membocorkan rahasia produksi.
