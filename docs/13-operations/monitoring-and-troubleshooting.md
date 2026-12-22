---
title: Monitoring, Logging, Troubleshooting & Recovery Runbook — Idola One
document_id: DOC-OPS-002
version: 1.0.0
status: In Review
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./operational-sop.md
  - ../09-security/incident-response-and-dr.md
  - ../11-devops/deployment-and-rollback.md
---

# Monitoring, Logging, Troubleshooting & Recovery Runbook

## 1. Monitoring & Logging (`AS-IS` & `TO-BE`)
- **Web & TLS**: `sudo systemctl status caddy` & `sudo journalctl -u caddy -n 50 --no-pager`.
- **Auto-Deploy**: `/srv/vps-stack/auto-deploy.log`.
- **Backup**: `/srv/backups/backup.log`.
- **Backend API & DB (`TO-BE`)**: `docker logs --tail 100 idola_api`, `docker logs --tail 50 shared_postgres`, `docker stats --no-stream`.
- **Alerting (`TO-BE`)**: Tambahkan skrip cron pengecekan `/api/v1/health` & threshold disk `> 80%` yang mengirim peringatan ke Owner (misal Telegram/webhook gratis).

## 2. Panduan Troubleshooting Masalah Umum

| Gejala | Kemungkinan Penyebab | Langkah Penanganan |
|---|---|---|
| `https://idola-one.my.id` `Connection timed out` / `reset` | Port 443 terblokir di Firewall Helipod atau UFW; atau Caddy berhenti | Cek `sudo ufw status`, cek Firewall panel Helipod, cek `sudo systemctl status caddy` |
| Error SSL / TLS alert | DNS A Record berubah atau rate limit Let's Encrypt | Cek `dig +short A idola-one.my.id @8.8.8.8`, cek `journalctl -u caddy`, jalankan `sudo systemctl reload caddy` |
| Halaman dalam (`/orders`, `/cashbook`) 404 saat refresh | Hilang aturan `try_files {path} /index.html` di Caddyfile | Pastikan blok `try_files {path} /index.html` ada di `/etc/caddy/Caddyfile` |
| Transaksi terasa gagal saat internet toko putus (`TO-BE`) | Koneksi seluler drop sebelum response diterima | **Jangan langsung input ulang!** Refresh daftar `/orders` dulu untuk cek apakah pesanan sudah masuk |
| Disk VPS mendekati penuh (`> 80%`) | Docker build cache / log menumpuk / foto selfie tidak terotasi | Jalankan `docker builder prune -f`, cek `du -sh /srv/backups /srv/storage /var/log` |
| Google Contacts gagal login | Origin `https://idola-one.my.id` belum terdaftar di Google Cloud Console atau akun belum di Test Users | Tambahkan origin & test user sesuai `06-backend/external-integrations.md` |

## 3. Recovery Runbook Ringkas (`TO-BE`)
1. **API Crash**: `docker compose restart idola_api` → cek `docker logs --tail 50 idola_api` → uji `/api/v1/health`.
2. **Kode Rilis Bermasalah**: Rollback commit/image sesuai [11-devops/deployment-and-rollback.md](../11-devops/deployment-and-rollback.md).
3. **Data Corrupt**: Hentikan akses tulis (`caddy` maintenance response), restore snapshot `/srv/backups/` terakhir ke DB, lakukan rekonsiliasi saldo kas, baru buka layanan kembali.
