---
title: Data Protection, Privacy Policy & Data Retention — Idola One
document_id: DOC-SEC-004
version: 1.0.0
status: In Review
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ../07-database/data-dictionary.md
  - ../07-database/backup-and-restore.md
  - ./security-architecture.md
---

# Data Protection, Privacy & Data Retention

> **Referensi Regulasi**: Pengelolaan data pribadi pelanggan dan karyawan mengacu pada prinsip dasar **UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP)** di Indonesia (pembatasan tujuan, minimalisasi data, keamanan penyimpanan, dan hak penghapusan). Dokumen ini adalah pedoman operasional internal dan **bukan** klaim sertifikasi hukum formal.

## 1. Klasifikasi Data

| Kelas | Contoh Data di Idola One | Aturan Perlindungan |
|---|---|---|
| **Secret** | Password hash (`argon2id`), session token, DB password, VAPID private key, SSH key | Hanya di `.env` VPS (`chmod 600`) atau kolom ter-hash; **dilarang masuk Git/log/response API** |
| **PII (Data Pribadi)** | Nama pelanggan, nomor WhatsApp, alamat, data karyawan, **foto selfie absensi** | Akses dibatasi per `shop_id` & role; enkripsi saat transit (HTTPS); foto disimpan di luar folder web publik |
| **Financial** | Pesanan, pembayaran, piutang, buku kas, gaji, insentif, pengeluaran | Transaksi ACID, perubahan wajib Audit Trail immutable, backup terenkripsi |
| **Internal** | Katalog layanan, pengaturan toko, log audit sistem | Akses terautentikasi sesuai peran |

## 2. Kebijakan Retensi & Penghapusan Data (`PROPOSED` — `DEC-005`)

| Jenis Data | Kebijakan Retensi Target | Mekanisme Penghapusan |
|---|---|---|
| **Transaksi Keuangan & Audit Log** (`orders`, `payments`, `cash_transactions`, `audit_logs`) | **Permanen / minimal 5 tahun** untuk rekonsiliasi pembukuan | Soft delete ke Sampah; Audit tidak pernah dihapus |
| **Data Pelanggan Aktif** | Selama pelanggan aktif atau memiliki histori transaksi | Penonaktifan (`active=false`) / anonimisasi atas permintaan pelanggan |
| **Foto Selfie Absensi** | **90 hari** (`DEC-005`), sementara metadata jam masuk/pulang tetap permanen | Cron pembersihan otomatis file fisik `> 90 hari` di `/srv/storage/idola-one/attendance/` |
| **Sampah (`/trash`)** | Hingga dibersihkan Owner secara sadar (atau kebijakan auto-purge > 90 hari bila disetujui Owner) | Hapus permanen oleh Owner dengan konfirmasi + catatan Audit |
| **Backup Lokal & Off-Site** | 7 hari di `/srv/backups/` VPS + 30 hari di off-site | Rotasi otomatis cron (`find -mtime +7`) |

## 3. Perlindungan Data Saat Pengembangan & Testing
- Data contoh di repo (`src/data/store.ts`, `src/data/seed-services.ts`) **wajib 100% sintetis** (nama dan nomor telepon fiktif).
- Mengunduh salinan data produksi ke perangkat lokal hanya boleh dilakukan dengan izin eksplisit Owner dan wajib dihapus setelah pekerjaan selesai.
