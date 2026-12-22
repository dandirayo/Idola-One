---
title: Documentation Index — Idola One
document_id: DOC-IDX-001
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./README.md
  - ./PROGRESS_TRACKER.md
  - ./DOCUMENTATION_AUDIT.md
---

# Documentation Index — Idola One

Indeks tunggal seluruh berkas dokumentasi dalam `docs/` beserta ID dokumen, cakupan, dan status verifikasinya terhadap commit `b1b6984` (`Idola-One`) dan `75bbb45` (`LaundryApp`).

## A. Master Hub & Planning Documents (`docs/`)

| Doc ID | File | Deskripsi | Status |
|---|---|---|---|
| `DOC-HUB-001` | [README.md](./README.md) | Pintu masuk utama (`START_HERE`) & jalur baca per peran | Verified Against Source |
| `DOC-IDX-001` | [DOCUMENTATION_INDEX.md](./DOCUMENTATION_INDEX.md) | Indeks lengkap seluruh dokumen | Verified Against Source |
| `DOC-AUD-001` | [DOCUMENTATION_AUDIT.md](./DOCUMENTATION_AUDIT.md) | Laporan audit Stage 1, 2, dan 2B serta pemetaan konsolidasi | Verified Against Source |
| `DOC-TRK-001` | [PROGRESS_TRACKER.md](./PROGRESS_TRACKER.md) | Pelacak progres dokumentasi & pengembangan lintas sesi | Verified Against Source |
| `DOC-DEC-001` | [DECISION_LOG.md](./DECISION_LOG.md) | Catatan keputusan Owner (Disetujui & Pending) | In Review |
| `DOC-MDP-001` | [MASTER_DEVELOPMENT_PLAN.md](./MASTER_DEVELOPMENT_PLAN.md) | Rencana pengembangan lengkap berprioritas P0–P3 (14 atribut/task) | In Review |
| `DOC-RDM-001` | [IMPLEMENTATION_ROADMAP.md](./IMPLEMENTATION_ROADMAP.md) | Roadmap bertahap Phase A s.d. Phase I | In Review |
| `DOC-FPM-001` | [FEATURE_PARITY_MATRIX.md](./FEATURE_PARITY_MATRIX.md) | Matriks paritas fitur lengkap `LaundryApp` vs `Idola-One` | Verified Against Source |
| `DOC-REG-001` | [REGRESSION_REGISTER.md](./REGRESSION_REGISTER.md) | Register penurunan fungsi/kualitas & rencana mitigasi | Verified Against Source |
| `DOC-PRD-RDY` | [PRODUCTION_READINESS.md](./PRODUCTION_READINESS.md) | Penilaian kesiapan produksi 20 area, DoD, Cutover & Rollback | In Review |

## B. Business & Product (`01-business/`, `02-product/`, `03-requirements/`)

| Doc ID | File | Deskripsi | Status |
|---|---|---|---|
| `DOC-BUS-001` | [01-business/business-overview.md](./01-business/business-overview.md) | Gambaran usaha, masalah, tujuan & manfaat digitalisasi | Verified Against Source |
| `DOC-BUS-002` | [01-business/business-model-canvas.md](./01-business/business-model-canvas.md) | BMC 9 blok (Usaha Laundry vs Aplikasi vs Peluang Komersial) | In Review |
| `DOC-BUS-003` | [01-business/business-requirements.md](./01-business/business-requirements.md) | BRD lengkap, stakeholder, scope, KPI & risiko bisnis | In Review |
| `DOC-BUS-004` | [01-business/business-process.md](./01-business/business-process.md) | Alur proses operasional Laundry, Kas, HR, Proyek & POS | Verified Against Source |
| `DOC-BUS-005` | [01-business/business-rules.md](./01-business/business-rules.md) | Katalog aturan bisnis unik (`BR-xxx`) & pembandingan legacy | Verified Against Source |
| `DOC-BUS-006` | [01-business/financial-model.md](./01-business/financial-model.md) | Rumus keuangan, TCO VPS self-hosted & daftar data dibutuhkan | In Review |
| `DOC-PRD-001` | [02-product/product-requirements-document.md](./02-product/product-requirements-document.md) | PRD terupdate (konsolidasi `01-PRD.md` + VPS self-hosted) | In Review |
| `DOC-PRD-002` | [02-product/feature-inventory.md](./02-product/feature-inventory.md) | Inventaris 36 halaman & fitur aktual per modul | Verified Against Source |
| `DOC-PRD-003` | [02-product/user-personas-and-journeys.md](./02-product/user-personas-and-journeys.md) | Persona, User Stories, User Journey & Acceptance Criteria | In Review |
| `DOC-REQ-001` | [03-requirements/software-requirements-specification.md](./03-requirements/software-requirements-specification.md) | SRS: Functional & Non-Functional Requirements serta constraints | In Review |
| `DOC-REQ-002` | [03-requirements/use-cases.md](./03-requirements/use-cases.md) | Use cases utama per aktor (Owner, Karyawan Laundry, Kasir POS) | Verified Against Source |
| `DOC-REQ-003` | [03-requirements/requirements-traceability-matrix.md](./03-requirements/requirements-traceability-matrix.md) | Traceability BR → FR → Source Code → Automated Tests | Verified Against Source |

## C. Architecture & Technical (`04-architecture/` s.d. `08-api/`, `15-diagrams/`)

| Doc ID | File | Deskripsi | Status |
|---|---|---|---|
| `DOC-ARC-001` | [04-architecture/architecture-overview.md](./04-architecture/architecture-overview.md) | C4 Model, AS-IS vs TO-BE, Tech Stack | Verified Against Source |
| `DOC-ARC-002` | [04-architecture/high-level-and-low-level-design.md](./04-architecture/high-level-and-low-level-design.md) | HLD, LLD, Data/Integration Architecture & Scalability | In Review |
| `DOC-ADR-000` | [04-architecture/decisions/README.md](./04-architecture/decisions/README.md) | Indeks Architecture Decision Records (ADR) | Verified Against Source |
| `DOC-ADR-001` | [04-architecture/decisions/ADR-001-unified-web-app.md](./04-architecture/decisions/ADR-001-unified-web-app.md) | Keputusan penyatuan Android + Admin Web menjadi 1 Web App | Verified Against Source |
| `DOC-ADR-002` | [04-architecture/decisions/ADR-002-self-hosted-vps-no-supabase.md](./04-architecture/decisions/ADR-002-self-hosted-vps-no-supabase.md) | Keputusan pindah dari Supabase ke VPS self-hosted | Verified Against Source |
| `DOC-ADR-003` | [04-architecture/decisions/ADR-003-client-preview-localstorage.md](./04-architecture/decisions/ADR-003-client-preview-localstorage.md) | Keputusan lapisan store pratinjau `localStorage` sementara | Verified Against Source |
| `DOC-ADR-004` | [04-architecture/decisions/ADR-004-soft-delete-trash-and-cash-reversal.md](./04-architecture/decisions/ADR-004-soft-delete-trash-and-cash-reversal.md) | Keputusan Sampah (soft delete), pembalikan kas & Audit immutable | In Review |
| `DOC-FE-001` | [05-frontend/frontend-overview.md](./05-frontend/frontend-overview.md) | Arsitektur React 19, struktur folder & 33 rute aplikasi | Verified Against Source |
| `DOC-FE-002` | [05-frontend/state-and-components.md](./05-frontend/state-and-components.md) | `useSyncExternalStore`, `persist.ts`, & katalog 18 komponen | Verified Against Source |
| `DOC-FE-003` | [05-frontend/design-system.md](./05-frontend/design-system.md) | Token warna Eduplex, skala kontrol, 4 mode daftar, responsive & a11y | Verified Against Source |
| `DOC-FE-004` | [05-frontend/pwa-architecture.md](./05-frontend/pwa-architecture.md) | Status `manifest.webmanifest` AS-IS & rencana Service Worker/Web Push | Verified Against Source |
| `DOC-BE-001` | [06-backend/backend-overview.md](./06-backend/backend-overview.md) | Kondisi AS-IS (client-only) & rancangan Fastify + PostgreSQL TO-BE | In Review |
| `DOC-BE-002` | [06-backend/business-logic-and-validation.md](./06-backend/business-logic-and-validation.md) | Modul `src/lib/*`, validasi, error handling & transaksi atomik | Verified Against Source |
| `DOC-BE-003` | [06-backend/external-integrations.md](./06-backend/external-integrations.md) | Google Contacts People API, WhatsApp `wa.me`, Google Fonts, Print | Verified Against Source |
| `DOC-DB-001` | [07-database/database-overview.md](./07-database/database-overview.md) | Model data client AS-IS & arsitektur PostgreSQL 16 TO-BE | Verified Against Source |
| `DOC-DB-002` | [07-database/entity-relationship-diagram.md](./07-database/entity-relationship-diagram.md) | ERD Mermaid lengkap seluruh entitas & kardinalitas | Verified Against Source |
| `DOC-DB-003` | [07-database/data-dictionary.md](./07-database/data-dictionary.md) | Data Dictionary kolom, tipe, key & klasifikasi sensitivitas | Verified Against Source |
| `DOC-DB-004` | [07-database/data-integrity-and-migration.md](./07-database/data-integrity-and-migration.md) | Constraints, `FOR UPDATE`, soft delete & strategi migrasi Supabase→VPS | In Review |
| `DOC-DB-005` | [07-database/backup-and-restore.md](./07-database/backup-and-restore.md) | Backup JSON/CSV, `pg_dump`, retensi, off-site & checklist rekonsiliasi | In Review |
| `DOC-API-001` | [08-api/api-overview.md](./08-api/api-overview.md) | Kontrak data layer AS-IS (`src/data/*`) & arsitektur REST API TO-BE | In Review |
| `DOC-API-002` | [08-api/endpoint-and-error-spec.md](./08-api/endpoint-and-error-spec.md) | Rancangan endpoint REST TO-BE, idempotency & format error standar | Draft |
| `DOC-DIA-001` | [15-diagrams/architecture-and-deployment.md](./15-diagrams/architecture-and-deployment.md) | Diagram Context, Container, Component, AS-IS/TO-BE, Network & Deploy | Verified Against Source |
| `DOC-DIA-002` | [15-diagrams/business-and-user-flows.md](./15-diagrams/business-and-user-flows.md) | Business Flow, User Journey, State Diagram Laundry & Data Flow | Verified Against Source |
| `DOC-DIA-003` | [15-diagrams/sequence-and-operations.md](./15-diagrams/sequence-and-operations.md) | Login/Order/Payment Sequence, Error Handling, Backup & CI/CD Flow | Verified Against Source |

## D. Security, Infrastructure, DevOps & Printing (`09-security/`, `10-infrastructure/`, `11-devops/`, `20-printing/`)

| Doc ID | File | Deskripsi | Status |
|---|---|---|---|
| `DOC-SEC-001` | [09-security/security-overview-and-policy.md](./09-security/security-overview-and-policy.md) | Kebijakan keamanan defensif & pelaporan kerentanan | In Review |
| `DOC-SEC-002` | [09-security/security-architecture.md](./09-security/security-architecture.md) | Trust boundary AS-IS/TO-BE, keamanan aplikasi, infra & file storage | In Review |
| `DOC-SEC-003` | [09-security/authentication-authorization.md](./09-security/authentication-authorization.md) | Auth AS-IS/TO-BE & Role-Permission Matrix lengkap | Verified Against Source |
| `DOC-SEC-004` | [09-security/data-protection-and-privacy.md](./09-security/data-protection-and-privacy.md) | Klasifikasi data, privasi (referensi UU PDP), retensi & penghapusan | In Review |
| `DOC-SEC-005` | [09-security/secret-management.md](./09-security/secret-management.md) | Pengelolaan env rahasia vs publik, OAuth Client ID & rotasi | In Review |
| `DOC-SEC-006` | [09-security/audit-logging.md](./09-security/audit-logging.md) | Audit Trail aplikasi immutable & logging keamanan server | Verified Against Source |
| `DOC-SEC-007` | [09-security/incident-response-and-dr.md](./09-security/incident-response-and-dr.md) | Prosedur Incident Response 8 tahap & Disaster Recovery Plan | In Review |
| `DOC-SEC-008` | [09-security/secure-development-checklist.md](./09-security/secure-development-checklist.md) | Panduan secure coding, dependency management & security checklist | In Review |
| `DOC-INF-001` | [10-infrastructure/infrastructure-overview.md](./10-infrastructure/infrastructure-overview.md) | Spesifikasi `dandi-vps`, komponen, kapasitas & estimasi biaya | Verified Against Source |
| `DOC-INF-002` | [10-infrastructure/vps-and-network-architecture.md](./10-infrastructure/vps-and-network-architecture.md) | Topologi jaringan, DNS `idola-one.my.id`, Caddy reverse proxy & SSL | Verified Against Source |
| `DOC-INF-003` | [10-infrastructure/storage-and-environments.md](./10-infrastructure/storage-and-environments.md) | Arsitektur storage lokal & pengelolaan dev/staging/production | In Review |
| `DOC-DEV-001` | [11-devops/local-development-and-setup.md](./11-devops/local-development-and-setup.md) | Prasyarat & panduan menjalankan lokal (`dev`, `lint`, `test`, `build`) | Verified Against Source |
| `DOC-DEV-002` | [11-devops/deployment-and-rollback.md](./11-devops/deployment-and-rollback.md) | Prosedur deploy VPS, GitHub Pages, healthcheck & rollback | Verified Against Source |
| `DOC-DEV-003` | [11-devops/cicd-and-git-workflow.md](./11-devops/cicd-and-git-workflow.md) | GitHub Actions, cron auto-pull 5 menit, branching & versioning | Verified Against Source |
| `DOC-DEV-004` | [11-devops/environment-variables.md](./11-devops/environment-variables.md) | Katalog environment variables AS-IS & TO-BE (tanpa nilai rahasia) | Verified Against Source |
| `DOC-PRT-001` | [20-printing/printer-architecture-and-compatibility.md](./20-printing/printer-architecture-and-compatibility.md) | BT Classic vs BLE, RawBT vs Thin Wrapper, konfigurasi 58/80 mm | Verified Against Source |
| `DOC-PRT-002` | [20-printing/receipt-specification.md](./20-printing/receipt-specification.md) | Spesifikasi elemen & perintah byte ESC/POS baseline `LaundryApp` | Verified Against Source |
| `DOC-PRT-003` | [20-printing/golden-receipt-reference.md](./20-printing/golden-receipt-reference.md) | 13 Golden Receipt Reference monospace 58 mm & 80 mm | In Review |
| `DOC-PRT-004` | [20-printing/printing-testing-and-troubleshooting.md](./20-printing/printing-testing-and-troubleshooting.md) | Test cases uji fisik printer & panduan troubleshooting | In Review |

## E. Testing, Operations, User Guides, Governance, AI Context & Legacy (`12` s.d. `19`, `99-archive/`)

| Doc ID | File | Deskripsi | Status |
|---|---|---|---|
| `DOC-TST-001` | [12-testing/testing-strategy-and-plan.md](./12-testing/testing-strategy-and-plan.md) | Strategi QA, 28 suite Vitest eksisting, visual audit & security policy | Verified Against Source |
| `DOC-TST-002` | [12-testing/test-cases-and-uat.md](./12-testing/test-cases-and-uat.md) | Katalog test cases (happy/edge/failure/RBAC/kas) & UAT checklist | In Review |
| `DOC-OPS-001` | [13-operations/operational-sop.md](./13-operations/operational-sop.md) | SOP harian, pengecekan app/DB/storage/backup & rekonsiliasi | In Review |
| `DOC-OPS-002` | [13-operations/monitoring-and-troubleshooting.md](./13-operations/monitoring-and-troubleshooting.md) | Monitoring resource, log, troubleshooting & recovery runbook | In Review |
| `DOC-OPS-003` | [13-operations/maintenance-and-continuity.md](./13-operations/maintenance-and-continuity.md) | Preventive maintenance, eskalasi insiden, RCA & continuity | In Review |
| `DOC-USR-001` | [14-user-guides/getting-started.md](./14-user-guides/getting-started.md) | Panduan awal masuk, pilih usaha & navigasi | Verified Against Source |
| `DOC-USR-002` | [14-user-guides/owner-guide.md](./14-user-guides/owner-guide.md) | Buku panduan lengkap Owner / Admin | Verified Against Source |
| `DOC-USR-003` | [14-user-guides/employee-and-cashier-guide.md](./14-user-guides/employee-and-cashier-guide.md) | Buku panduan Karyawan Laundry & Kasir POS Minuman | Verified Against Source |
| `DOC-USR-004` | [14-user-guides/faq.md](./14-user-guides/faq.md) | Pertanyaan umum operasional & teknis | In Review |
| `DOC-GOV-001` | [16-governance/coding-and-doc-standards.md](./16-governance/coding-and-doc-standards.md) | Standar coding, naming, aturan maintenance dokumentasi & checklist | Verified Against Source |
| `DOC-GOV-002` | [16-governance/technical-debt-and-risks.md](./16-governance/technical-debt-and-risks.md) | Technical Debt Register & Risk Register aktual | Verified Against Source |
| `DOC-GOV-003` | [16-governance/dependencies-and-licenses.md](./16-governance/dependencies-and-licenses.md) | Inventaris dependency & lisensi dari `package.json` | Verified Against Source |
| `DOC-GOV-004` | [16-governance/changelog.md](./16-governance/changelog.md) | Riwayat perubahan dari log commit Git aktual | Verified Against Source |
| `DOC-AI-001` | [17-ai-context/ai-handoff.md](./17-ai-context/ai-handoff.md) | Dokumen handoff ringkas untuk AI Coding Agent baru | Verified Against Source |
| `DOC-AI-002` | [17-ai-context/project-context.md](./17-ai-context/project-context.md) | Konteks proyek, stack, arsitektur & target | Verified Against Source |
| `DOC-AI-003` | [17-ai-context/system-knowledge.md](./17-ai-context/system-knowledge.md) | Cara kerja sistem, hubungan modul & data flow | Verified Against Source |
| `DOC-AI-004` | [17-ai-context/business-knowledge.md](./17-ai-context/business-knowledge.md) | Pengetahuan bisnis, rumus inti & glosarium istilah | Verified Against Source |
| `DOC-AI-005` | [17-ai-context/module-map.md](./17-ai-context/module-map.md) | Peta modul → source path → route → test → dampak perubahan | Verified Against Source |
| `DOC-AI-006` | [17-ai-context/development-rules.md](./17-ai-context/development-rules.md) | Aturan coding, testing, dokumentasi & Git workflow | Verified Against Source |
| `DOC-AI-007` | [17-ai-context/critical-constraints.md](./17-ai-context/critical-constraints.md) | Data/logika kritikal yang tidak boleh rusak & batasan keamanan | Verified Against Source |
| `DOC-AI-008` | [17-ai-context/current-progress.md](./17-ai-context/current-progress.md) | Ringkasan progres fitur aktual per commit `b1b6984` | Verified Against Source |
| `DOC-RD-001` | [18-roadmap/attendance-and-inventory-redesign.md](./18-roadmap/attendance-and-inventory-redesign.md) | Blueprint redesign khusus modul Absensi & Inventory | In Review |
| `DOC-LEG-001` | [19-legacy-comparison/repository-comparison.md](./19-legacy-comparison/repository-comparison.md) | Perbandingan mendalam & scoring `LaundryApp` vs `Idola-One` | Verified Against Source |
| `DOC-LEG-002` | [19-legacy-comparison/database-mapping.md](./19-legacy-comparison/database-mapping.md) | Pemetaan 35 tabel PostgreSQL `LaundryApp` → `Idola-One` | Verified Against Source |
| `DOC-LEG-003` | [19-legacy-comparison/platform-capability-gap.md](./19-legacy-comparison/platform-capability-gap.md) | Kesenjangan Native Android vs Web vs PWA vs Hybrid | Verified Against Source |
| `DOC-LEG-004` | [19-legacy-comparison/legacy-retirement-plan.md](./19-legacy-comparison/legacy-retirement-plan.md) | Rencana penghentian APK Android & Supabase secara aman | In Review |
| `DOC-ARC-999` | [99-archive/README.md](./99-archive/README.md) | Indeks 7 dokumen lama yang diarsipkan tanpa penghapusan | Archived |

## F. Development Execution Logs (`development/development-1/`)

| Doc ID | File | Deskripsi | Status |
|---|---|---|---|
| `DOC-DEV1-000` | [development/development-1/README.md](./development/development-1/README.md) | Indeks dokumen pelaksanaan Development 1 | Verified Against Source |
| `DOC-DEV1-001` | [development/development-1/baseline.md](./development/development-1/baseline.md) | Snapshot baseline immutable sebelum perubahan kode (`b1b6984`) | Immutable Baseline |
| `DOC-DEV1-002` | [development/development-1/implementation-plan.md](./development/development-1/implementation-plan.md) | Rencana kerja terperinci `DEV1-00` s.d. `DEV1-13` | Completed |
| `DOC-DEV1-003` | [development/development-1/progress-tracker.md](./development/development-1/progress-tracker.md) | Status & checkpoint akhir per modul Development 1 | Completed |
| `DOC-DEV1-004` | [development/development-1/change-log.md](./development/development-1/change-log.md) | Catatan perubahan 6 file `src/` + 1 suite tes baru | Verified Against Source |
| `DOC-DEV1-005` | [development/development-1/regression-tests.md](./development/development-1/regression-tests.md) | Pemetaan 40 skenario wajib `REG-001` s.d. `REG-040` | Verified Against Source |
| `DOC-DEV1-006` | [development/development-1/test-results.md](./development/development-1/test-results.md) | Bukti hasil uji terpisah (Unit, Integration, Lint, Build, Blocked/Not Run) | Verified Against Source |
| `DOC-DEV1-007` | [development/development-1/data-impact-assessment.md](./development/development-1/data-impact-assessment.md) | Evaluasi dampak data existing & `localStorage` (Zero Data Loss) | Verified Against Source |
| `DOC-DEV1-008` | [development/development-1/compatibility-report.md](./development/development-1/compatibility-report.md) | Laporan kompatibilitas data v1/v2, `NULL`, `LaundryApp` & modul terlindungi | Verified Against Source |
| `DOC-DEV1-009` | [development/development-1/rollback-plan.md](./development/development-1/rollback-plan.md) | Prosedur rollback presisi tanpa menyentuh `docs/` | Verified Against Source |
| `DOC-DEV1-010` | [development/development-1/known-issues.md](./development/development-1/known-issues.md) | Masalah tersisa di luar scope Development 1 | Verified Against Source |
| `DOC-DEV1-011` | [development/development-1/pending-decisions.md](./development/development-1/pending-decisions.md) | Daftar keputusan terbuka menunggu konfirmasi Owner | In Review |
| `DOC-DEV1-012` | [development/development-1/final-report.md](./development/development-1/final-report.md) | Laporan Akhir resmi Development 1 (Bagian A–K) | Completed |
| `DOC-DEV2-000` | [development/development-2/README.md](./development/development-2/README.md) | Indeks dokumen pelaksanaan Development 2 | Implemented — Pending Physical UAT |
| `DOC-DEV2-001` | [development/development-2/baseline.md](./development/development-2/baseline.md) | Snapshot baseline & safety checkpoint pasca Development 1 | Immutable Baseline |
| `DOC-DEV2-002` | [development/development-2/laundryapp-printer-audit.md](./development/development-2/laundryapp-printer-audit.md) | Audit mendalam source code `LaundryApp` (`75bbb45`) vs `Idola-One` | Verified Against Source |
| `DOC-DEV2-003` | [development/development-2/receipt-parity-matrix.md](./development/development-2/receipt-parity-matrix.md) | Matriks paritas ukuran kertas, ESC/POS bytes & 12 elemen nota | Verified Against Source |
| `DOC-DEV2-004` | [development/development-2/physical-printer-uat.md](./development/development-2/physical-printer-uat.md) | Panduan UAT fisik & checklist pengukuran berdampingan | Pending Physical UAT |
| `DOC-DEV2-005` | [development/development-2/rollback-plan.md](./development/development-2/rollback-plan.md) | Prosedur rollback 1-klik Feature Flag & rollback file lokal | Verified Against Source |
| `DOC-DEV2-006` | [development/development-2/final-report.md](./development/development-2/final-report.md) | Laporan Akhir resmi Development 2 (Bagian A–L & DoD) | Implemented — Pending Physical UAT |
| `DOC-DEV3-000` | [development/development-3/README.md](./development/development-3/README.md) | Indeks dokumen pelaksanaan Development 3 | Implemented Locally |
| `DOC-DEV3-001` | [development/development-3/baseline.md](./development/development-3/baseline.md) | Snapshot baseline & safety checkpoint pasca Dev 1 & 2 | Immutable Baseline |
| `DOC-DEV3-002` | [development/development-3/comparison-audit.md](./development/development-3/comparison-audit.md) | Perbandingan mendalam Absensi & Stok (`LaundryApp` vs `Idola-One`) | Verified Against Source |
| `DOC-DEV3-003` | [development/development-3/architecture-and-rules.md](./development/development-3/architecture-and-rules.md) | Arsitektur Absensi & Stok, Evaluasi Auto-Deduction & Proposal DB | Verified Against Source |
| `DOC-DEV3-004` | [development/development-3/rollback-and-uat.md](./development/development-3/rollback-and-uat.md) | Data Reconciliation Report, Rollback Plan & Panduan UAT | Verified Against Source |
| `DOC-DEV3-005` | [development/development-3/pending-decisions.md](./development/development-3/pending-decisions.md) | 10 Keputusan Bisnis Terbuka (`DEC-301`–`DEC-310`) | Pending Owner Approval |
| `DOC-DEV3-006` | [development/development-3/final-report.md](./development/development-3/final-report.md) | Laporan Akhir resmi Development 3 (Bagian A–L & DoD) | Completed (Local) |
| `DOC-DEV4-000` | [development/development-4/README.md](./development/development-4/README.md) | Indeks dokumen pelaksanaan Development 4 | Completed (Local) |
| `DOC-DEV4-001` | [development/development-4/baseline.md](./development/development-4/baseline.md) | Snapshot baseline & metrik bundle pre-Dev 4 (`a73a84e`) | Immutable Baseline |
| `DOC-DEV4-002` | [development/development-4/ui-ux-audit.md](./development/development-4/ui-ux-audit.md) | Matriks audit UI/UX & aksesibilitas seluruh modul | Verified Against Source |
| `DOC-DEV4-003` | [development/development-4/rollback-plan.md](./development/development-4/rollback-plan.md) | Prosedur rollback aman branch `development/04-ui-ux-performance` | Verified Against Source |
| `DOC-DEV4-004` | [development/development-4/final-report.md](./development/development-4/final-report.md) | Laporan Akhir resmi Development 4 (Bagian A–N & DoD) | Completed (Local) |
| `DOC-DEV5-000` | [development/development-5/README.md](./development/development-5/README.md) | Indeks dokumen pelaksanaan Development 5 | Implemented — Pending Infra Verification |
| `DOC-DEV5-001` | [development/development-5/baseline-and-architecture.md](./development/development-5/baseline-and-architecture.md) | Inventaris arsitektur, audit Supabase, diagram Mermaid & resource VPS | Verified Against Source |
| `DOC-DEV5-002` | [development/development-5/security-review-report.md](./development/development-5/security-review-report.md) | Temuan review keamanan defensif, RBAC, isolasi, storage & reliability | Verified Against Source |
| `DOC-DEV5-003` | [development/development-5/backup-and-dr-plan.md](./development/development-5/backup-and-dr-plan.md) | Strategi 3-2-1, hasil drill lokal 100 transaksi & DRP 17 skenario | Verified (Local Drill) |
| `DOC-DEV5-004` | [development/development-5/vps-runbook-pemula.md](./development/development-5/vps-runbook-pemula.md) | Panduan operasional VPS ramah pemula (Bahasa Indonesia, 17+ prosedur) | Verified Against Source |
| `DOC-DEV5-005` | [development/development-5/final-report.md](./development/development-5/final-report.md) | Laporan Akhir resmi Development 5 (Bagian A–O & DoD) | Implemented — Pending Infra Verification |
| `DOC-DEV6-000` | [development/development-6/README.md](./development/development-6/README.md) | Indeks dokumen pelaksanaan Development 6 | Automated Completed — Pending Owner UAT |
| `DOC-DEV6-001` | [development/development-6/qa-audit-and-bug-register.md](./development/development-6/qa-audit-and-bug-register.md) | Completeness Matrix, Route/Button Audit, RTM & Bug Register (`BUG-601`) | Verified Against Source |
| `DOC-DEV6-002` | [development/development-6/simulation-and-rehearsal-report.md](./development/development-6/simulation-and-rehearsal-report.md) | Laporan simulasi 1 & 7 hari, rekonsiliasi & rehearsal migrasi sintetis | Verified (Automated) |
| `DOC-DEV6-003` | [development/development-6/uat-checklists-and-signoff.md](./development/development-6/uat-checklists-and-signoff.md) | Checklist UAT Owner/Kasir/Karyawan, Printer Fisik & Sign-Off Template | Pending Owner UAT |
| `DOC-DEV6-004` | [development/development-6/final-report.md](./development/development-6/final-report.md) | Laporan Akhir resmi Development 6 (Bagian A–P & Go/No-Go Gate) | Automated Completed — Pending Owner UAT |
| `DOC-DEV7-000` | [development/development-7/README.md](./development/development-7/README.md) | Indeks Development 7 & Approval Register (7A–7I) | Stopped at Approval Gate 1 |
| `DOC-DEV7-001` | [development/development-7/migration-plan-and-mapping.md](./development/development-7/migration-plan-and-mapping.md) | Arsitektur Aktual vs Target, Source of Truth & Schema Mapping | Verified Against Source |
| `DOC-DEV7-002` | [development/development-7/dry-run-and-reconciliation-report.md](./development/development-7/dry-run-and-reconciliation-report.md) | Hasil Dry Run 5.000 Transaksi, Crash-Resume & Rekonsiliasi Rp0 | Verified (Synthetic Drill) |
| `DOC-DEV7-003` | [development/development-7/vps-cutover-and-rollback-runbook.md](./development/development-7/vps-cutover-and-rollback-runbook.md) | Rencana & Runbook 7D–7I (VPS, Staging, Cutover, Rollback, Monitoring) | Pending Approval |
| `DOC-DEV7-004` | [development/development-7/final-report-7a-7c.md](./development/development-7/final-report-7a-7c.md) | Laporan Akhir Development 7A–7C (Bagian A–N & Approval Gate 1) | Completed — Ready for 7D Approval |

> **Catatan file di luar `docs/` (tidak disentuh sesuai batasan scope):** `README.md` (root), `audit/laporan-audit-1.md`, dan `audit/laporan-audit-2.md` tetap utuh di lokasi semula dan direferensikan dari dokumentasi ini.
