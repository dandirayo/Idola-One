---
title: CI/CD, Auto-Deploy & Git Workflow — Idola One
document_id: DOC-DEV-003
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./deployment-and-rollback.md
  - ../15-diagrams/sequence-and-operations.md
  - ../16-governance/coding-and-doc-standards.md
---

# CI/CD, Auto-Deploy & Git Workflow

## 1. GitHub Actions Workflows (`IMPLEMENTED`)
- **CI (`.github/workflows/ci.yml`)**: Berjalan otomatis pada setiap `push` ke `main` dan setiap `pull_request` → `npm ci` → `npm run lint` (`oxlint`) → `npm test` (`vitest run`) → `npm run build` (`tsc -b && vite build`). *(Temuan `TD-05`: `ci.yml` memakai Node 24 sedangkan `deploy-pages.yml` memakai Node 22 — rekomendasikan diseragamkan.)*
- **GitHub Pages (`.github/workflows/deploy-pages.yml`)**: Build dengan `VITE_BASE: /Idola-One/` + `cp dist/index.html dist/404.html` sebagai pratinjau mirror opsional.

## 2. Auto-Deploy ke `dandi-vps` (`IMPLEMENTED`)
- **Mekanisme Aktif (Opsi 1 — Zero GitHub Secrets)**: Cron `/etc/cron.d/dandi-vps-autopull` berjalan tiap **5 menit**, mengeksekusi `/srv/vps-stack/scripts/auto-pull-check.sh` dengan `flock` anti-bentrok. Saat ini difokuskan memantau branch `main` pada `Idola-One`.
- **Log Update**: `/srv/vps-stack/auto-deploy.log`.
- **Alternatif Instan (Opsi 2 — Opsional)**: Template workflow GitHub Actions SSH tersedia di luar repo (`~/projects/dandi-vps-stack/github-workflows/deploy-vps.yml`) bila suatu saat ingin deploy 0 detik.

## 3. Git Branching & Release Versioning Strategy
- **Satu branch utama (`main`)** + branch pendek `feature/<nama>` atau `fix/<nama>` yang digabung lewat PR setelah CI hijau, lalu dihapus.
- **Conventional Commits**: `feat(...)`, `fix(...)`, `docs(...)`, `refactor(...)`, `chore(...)`.
- **Semantic Versioning (`TO-BE` sejak rilis produksi pertama)**: `v1.0.0` (Go-Live), `v1.x.0` (fitur minor), `v1.0.x` (bugfix). Gunakan Git tag (`git tag -a v1.0.0`) untuk memudahkan rollback.
