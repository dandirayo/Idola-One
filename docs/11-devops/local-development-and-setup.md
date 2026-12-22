---
title: Local Development & Installation Guide — Idola One
document_id: DOC-DEV-001
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./environment-variables.md
  - ./cicd-and-git-workflow.md
  - ../12-testing/testing-strategy-and-plan.md
---

# Local Development & Installation Guide

## 1. Prasyarat (`IMPLEMENTED`)
- **Node.js**: Versi `22 LTS` atau `24` (`package.json` diuji di CI Node `24` dan build VPS Node `22.24.0`; direkomendasikan seragamkan ke Node `22 LTS` atau `24`).
- **npm**: Bawaan Node.js (menggunakan `package-lock.json` — selalu jalankan `npm ci` untuk konsistensi).
- **Git**: Untuk kontrol versi.

## 2. Langkah Menjalankan Secara Lokal (`AS-IS`)
```bash
git clone https://github.com/dandirayo/Idola-One.git
cd Idola-One
npm ci
npm run dev
```
Buka `http://localhost:5173`. Pada mode pratinjau, pilih akun contoh (Owner / Karyawan) tanpa password.

## 3. Daftar Perintah NPM (`package.json`)

| Perintah | Aksi |
|---|---|
| `npm run dev` | Menjalankan Vite dev server lokal |
| `npm run lint` | Menjalankan `oxlint` pada seluruh kode |
| `npm test` | Menjalankan seluruh 28 suite test Vitest (`vitest run`) |
| `npm run build` | Type-check TypeScript (`tsc -b`) lalu build produksi (`vite build`) ke `dist/` |
| `npm run preview` | Pratinjau lokal hasil build `dist/` |

## 4. Audit Visual Lokal (Opsional)
Saat `npm run dev` berjalan:
- `node scripts/audit-shots.mjs <nama-folder>` — mengambil tangkapan layar ke `audit/screenshots/<nama-folder>/` (tidak ikut Git).
- `node scripts/audit-measure.mjs` — mengukur tinggi tombol & input pada 29 halaman.
- *Catatan*: Mode auto-login `?as=owner&biz=b1` hanya aktif saat `npm run dev` (`import.meta.env.DEV === true`).
