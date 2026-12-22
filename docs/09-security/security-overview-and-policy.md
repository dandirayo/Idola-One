---
title: Security Overview & Security Policy — Idola One
document_id: DOC-SEC-001
version: 1.0.0
status: In Review
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./security-architecture.md
  - ./authentication-authorization.md
  - ./incident-response-and-dr.md
  - ../DECISION_LOG.md
---

# Security Overview & Security Policy — Idola One

> **Prinsip Kejujuran Keamanan**: Keberadaan dokumen keamanan **tidak** berarti sistem saat ini aman untuk produksi. Pada status `AS-IS` (`b1b6984`), aplikasi adalah pratinjau client-side tanpa autentikasi backend dan **belum boleh dipakai untuk menyimpan data produksi nyata** sampai seluruh kontrol `P0` diimplementasikan dan diverifikasi.

## 1. Tujuan & Ruang Lingkup Kebijakan
Melindungi integritas transaksi keuangan, kerahasiaan data pribadi pelanggan dan karyawan, serta ketersediaan layanan **Idola One** (`https://idola-one.my.id`) pada infrastruktur self-hosted **`dandi-vps`**.

## 2. Pelaporan Kerentanan (Responsible Disclosure Policy)
- Jika ditemukan potensi celah keamanan pada kode, konfigurasi, atau layanan `idola-one.my.id`, **jangan** mempublikasikan eksploitasi secara terbuka di issue publik.
- Laporkan secara privat langsung kepada pemilik repositori (`dandirayo`) melalui kanal privat GitHub Security Advisories atau kontak resmi Owner.
- Dilarang melakukan pengujian keamanan aktif, pemindaian agresif, atau eksploitasi terhadap layanan produksi tanpa izin tertulis dari pemilik.

## 3. Aturan Keamanan Publik vs Privat (`DEC-003`)
- Selama repositori `dandirayo/Idola-One` masih berstatus **Public**, seluruh dokumen dan kode **dilarang keras** memuat: password, hash password produksi, token, API key rahasia, private key SSH, connection string, atau data pelanggan asli.
- Rekomendasi Governance (`DEC-003`): Mengubah visibilitas repo ke **Private** sebelum masuk Phase B (pengembangan backend & migrasi data).

## 4. Referensi Keamanan Eksternal
- Audit Phase 2 mencatat bahwa dokumen operasional legacy tersedia di `LaundryApp/Knowledge Core/deployment/` (`03-SECRETS-AND-ACCESS.md`, `05-OPERATIONS-RUNBOOK.md`, `06-BACKUP-ROLLBACK-DR.md`). Konfirmasi apakah ada dokumen keamanan lain di luar repo tercatat pada `DEC-004`.
