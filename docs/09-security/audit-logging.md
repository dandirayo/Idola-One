---
title: Audit Trail & Security Logging — Idola One
document_id: DOC-SEC-006
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./security-architecture.md
  - ../01-business/business-rules.md
  - ../13-operations/monitoring-and-troubleshooting.md
---

# Audit Trail & Security Logging

## 1. Audit Trail Aplikasi (`IMPLEMENTED` Client / `PLANNED` DB)
- **Sumber Kode**: `AuditEntry` di `src/data/store.ts`, `src/data/admin.ts`, `src/pages/AuditPage.tsx`.
- **Struktur**: `id`, `at` (timestamp), `actor` (nama pelaku), `entity` (`Pesanan`/`Kas`/`Layanan`/`Gaji`/`Proyek`/`Backup`/dll.), `entityId`, `ref` (nomor nota/referensi), `action`, `before`, `after`, dan `reason` (alasan wajib pada koreksi/hapus uang).
- **Aturan Immutability**: Baris Audit **hanya ditambah (append-only)** — tidak ada tombol maupun endpoint `UPDATE` / `DELETE` untuk Audit, dan Audit tidak masuk ke `/trash`.
- **Perluasan pada Backend `TO-BE`**: Catat juga event **login gagal**, **login berhasil**, **penonaktifan akun karyawan**, **perubahan status pesanan**, **pembelian/opname stok**, dan **ekspor/restore backup**, dilengkapi paginasi server.

## 2. Security & Infrastructure Logging (`dandi-vps`)
- **Caddy Access & Error Logs**: `journalctl -u caddy` mencatat permintaan HTTPS, status 4xx/5xx, dan pembaruan sertifikat Let's Encrypt.
- **SSH & Intrusion Prevention**: `fail2ban` & `/var/log/auth.log` memantau percobaan login SSH ilegal.
- **Fastify API Logs (`TO-BE`)**: Structured JSON logging (`pino`) dengan `requestId`, `userId`, `route`, `statusCode`, `latencyMs` — **wajib melakukan redaksi (`redact`)** terhadap field `password`, `cookie`, `authorization`, dan token agar tidak pernah masuk log!
