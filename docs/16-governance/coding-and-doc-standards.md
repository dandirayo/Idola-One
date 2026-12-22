---
title: Coding Standards, Naming & Documentation Maintenance — Idola One
document_id: DOC-GOV-001
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./technical-debt-and-risks.md
  - ../17-ai-context/development-rules.md
---

# Coding Standards & Documentation Maintenance

## 1. Coding & Naming Standards (`IMPLEMENTED`)
- **TypeScript Strict**: Wajib lulus `tsc -b`, `npm run lint` (`oxlint`), dan `npm test` (`vitest run`).
- **Pemisahan Layer**: Pure logic di `src/lib/*` (bebas DOM/network agar 100% testable), state & API client di `src/data/*`, komponen di `src/components/*`, halaman di `src/pages/*`.
- **Naming Conventions**: Komponen & halaman `PascalCase.tsx`, modul domain/helper `kebab-case.ts`, dokumen Markdown `kebab-case.md`, tabel & kolom PostgreSQL `snake_case`, konstanta `UPPER_SNAKE_CASE`.
- **Uang & Satuan**: Gunakan aritmatika integer (`toTenths` / Rupiah bulat), **jangan** memakai floating point untuk total/saldo.

## 2. Aturan Pemeliharaan Dokumentasi (Wajib Setiap Perubahan)

| Jenis Perubahan | Dokumentasi yang Wajib Diperiksa & Diperbarui |
|---|---|
| **Fitur baru** | `02-product/feature-inventory.md`, `03-requirements/software-requirements-specification.md`, `14-user-guides/`, `12-testing/test-cases-and-uat.md` |
| **Perubahan database** | `07-database/entity-relationship-diagram.md`, `data-dictionary.md`, `data-integrity-and-migration.md` |
| **Perubahan API** | `08-api/api-overview.md`, `endpoint-and-error-spec.md`, `06-backend/external-integrations.md` |
| **Perubahan hak akses** | `09-security/authentication-authorization.md`, `security-architecture.md` |
| **Perubahan UI / Design** | `05-frontend/design-system.md`, `14-user-guides/` |
| **Perubahan deployment / VPS** | `10-infrastructure/`, `11-devops/` |
| **Perubahan aturan bisnis** | `01-business/business-rules.md`, `business-process.md`, `DECISION_LOG.md` |
| **Bug fix / Regression** | `REGRESSION_REGISTER.md`, `16-governance/technical-debt-and-risks.md`, `changelog.md` |
| **Perubahan arsitektur** | `04-architecture/high-level-and-low-level-design.md`, ADR baru di `04-architecture/decisions/` |
| **Rilis / Progres baru** | `PROGRESS_TRACKER.md`, `17-ai-context/current-progress.md`, `16-governance/changelog.md` |

## 3. Documentation Checklist Setiap Task (Termasuk AI Coding Agent)
- [ ] Apakah perubahan ini mengubah aturan bisnis, rute, model data, atau keamanan? Jika ya, dokumen terkait sudah diperbarui.
- [ ] Tidak ada dokumen duplikat, broken relative link, atau secret yang masuk ke `docs/`.
- [ ] `PROGRESS_TRACKER.md` & `17-ai-context/current-progress.md` mencerminkan status terbaru.
- [ ] Status dokumen tidak diubah ke `Approved` tanpa persetujuan eksplisit Owner.
