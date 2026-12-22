---
title: Deployment, Health Checks & Rollback Guide — Idola One
document_id: DOC-DEV-002
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./cicd-and-git-workflow.md
  - ../10-infrastructure/vps-and-network-architecture.md
  - ../07-database/backup-and-restore.md
---

# Deployment, Health Checks & Rollback Guide

## 1. Alur Deploy Produksi di `dandi-vps` (`IMPLEMENTED` Frontend / `TO-BE` Full Stack)

### Frontend Statis (`AS-IS` — Aktif di `https://idola-one.my.id`)
1. Script `/srv/vps-stack/scripts/deploy-app.sh Idola-One` melakukan:
   - `git -C /srv/apps/Idola-One pull --ff-only`
   - `npm ci && VITE_BASE=/ npm run build`
   - `rsync -a --delete dist/ /var/www/idola-one/`
2. Caddy langsung melayani file terbaru dari `/var/www/idola-one` tanpa restart dan tanpa downtime.

### Full Stack dengan Backend API & PostgreSQL (`TO-BE` — Phase B)
1. **Wajib Backup Pra-Deploy**: Jalankan `/srv/vps-stack/scripts/backup-daily.sh` sebelum menjalankan migration apa pun.
2. Pull kode terbaru, jalankan `docker compose build idola_api`, jalankan migration additive yang sudah lolos staging, lalu `docker compose up -d idola_api`.
3. Build frontend & sync ke `/var/www/idola-one`.

## 2. Post-Deployment Validation & Health Checks
- **Frontend HTTPS**: `curl -fsSI https://idola-one.my.id/` → wajib `200 OK`; `https://www.idola-one.my.id/` → `301`.
- **Security Block**: `curl -sI https://idola-one.my.id/.git/config` → wajib `403`.
- **Backend Health (`TO-BE`)**: `curl -fsS https://idola-one.my.id/api/v1/health` → wajib `200 OK` (termasuk status koneksi DB).
- **Resource VPS**: `free -h && df -h / && docker ps`.

## 3. Prosedur Rollback Cepat
- **Rollback Frontend**:
  ```bash
  cd /srv/apps/Idola-One && git checkout <commit-sebelumnya> && npm ci && VITE_BASE=/ npm run build && rsync -a --delete dist/ /var/www/idola-one/
  ```
- **Rollback Backend (`TO-BE`)**:
  - Jalankan kembali image Docker tag rilis sebelumnya (`docker compose up -d`).
  - Karena aturan migration adalah **additive-only** (tidak menghapus kolom lama saat rilis pertama), kode backend sebelumnya tetap kompatibel; bila terjadi korupsi data, restore dari backup pra-deploy di `/srv/backups/`.
- **Fallback Operasional Masa Transisi**: Selama masa pilot, aplikasi Android `LaundryApp` tetap tersedia sebagai cadangan sampai dinyatakan pensiun (Phase I).
