---
title: Secret Management Policy — Idola One
document_id: DOC-SEC-005
version: 1.0.0
status: In Review
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ../11-devops/environment-variables.md
  - ./security-overview-and-policy.md
---

# Secret Management Policy — Idola One

## 1. Pemisahan Variabel Publik vs Rahasia
- **Publik (Aman di frontend build `VITE_*`)**: `VITE_BASE`, `VITE_GOOGLE_CLIENT_ID` (OAuth Web Client ID publik). **Dilarang keras** menaruh secret API/DB dengan prefix `VITE_` karena Vite menyematkannya langsung ke bundle JavaScript browser.
- **Rahasia (Khusus Server VPS, `chmod 600`)**: `DATABASE_URL` / password DB, `SESSION_SECRET`, `VAPID_PRIVATE_KEY`, password enkripsi off-site backup (`rclone`), dan SSH private key.

## 2. Aturan Penyimpanan & Perlindungan
1. File `.env` & `.env.*` dikecualikan di `.gitignore` (hanya `.env.example` berisi placeholder kosong yang boleh masuk Git).
2. Di `dandi-vps`, seluruh file `.env` produksi disimpan di luar webroot (`/srv/vps-stack/` & `/srv/apps/`), dimiliki user `ubuntu` dengan izin `chmod 600`.
3. **Dilarang** menuliskan nilai secret di chat, screenshot, commit message, komentar kode, atau `fallback ?? 'HARDCODED_SECRET'` (perbaikan atas temuan `IDOLA2026` di `LaundryApp`).

## 3. Jadwal & Prosedur Rotasi Secret
- **Rutin**: Rotasi `SESSION_SECRET` dan password DB minimal setiap 12 bulan (atau setiap perubahan akses developer/perangkat).
- **Darurat**: Rotasi seketika (< 1 jam) jika dicurigai ada kebocoran file `.env`, kehilangan perangkat yang menyimpan SSH key, atau commit tidak sengaja ke Git (ikuti [incident-response-and-dr.md](./incident-response-and-dr.md)).
