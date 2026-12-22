---
title: Data Integrity & Migration Strategy (Supabase to Self-Hosted VPS) — Idola One
document_id: DOC-DB-004
version: 1.0.0
status: In Review
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./database-overview.md
  - ./backup-and-restore.md
  - ../19-legacy-comparison/database-mapping.md
  - ../PRODUCTION_READINESS.md
---

# Data Integrity & Migration Strategy

## 1. Jaminan Integritas Data (`TO-BE` PostgreSQL)
1. **Anti-Transaksi & Anti-Pembayaran Ganda**: Header `Idempotency-Key` pada `POST /api/orders` dan `POST /api/orders/:id/payments` + unique constraint `order_number` per `shop_id`.
2. **Anti-Kas Ganda**: Unique partial index pada `cash_transactions(shop_id, reference_type, reference_id)` untuk setiap sumber otomatis (`ORDER_PAYMENT`, `PROJECT_PAYMENT`, `EXPENSE`, `POS_SALE`).
3. **Anti-Stok Negatif & Race Condition**: Seluruh pengurangan stok wajib menjalankan `SELECT ... FROM inventory_items WHERE id = $1 FOR UPDATE` di dalam transaksi ACID (mewarisi pola `LaundryApp` `20261022170717`).
4. **Keseimbangan Kas Deterministik**: Operasi hapus/batal transaksi uang menghapus/menonaktifkan baris kas terkait dalam 1 transaksi SQL + menulis `audit_logs` + menyimpan snapshot ke `trash_entries` sehingga invariant `SUM(cash_in) - SUM(cash_out) == balance` selalu terjaga.
5. **Konsistensi Relasi & Soft Delete**: Foreign key dengan `ON DELETE RESTRICT` untuk entitas finansial (`orders`, `payments`, `laundry_project_payments`), melarang hard-delete tanpa melalui prosedur Sampah.

---

## 2. Strategi Migrasi Data Produksi (Supabase `LaundryApp` → `dandi-vps` PostgreSQL 16)

> **Aturan Mutlak (`OWNER CONFIRMED`)**: Proyek Supabase & APK Android **TIDAK BOLEH ditutup atau dihapus** sebelum seluruh 12 langkah di bawah selesai dan diverifikasi 0 selisih.

1. **Freeze Schema Baseline**: Kumpulkan seluruh 38 file migration `LaundryApp` + pastikan migration terakhir di produksi (`20261106073457` yang disebut di `99-archive/01-PRD.md`) ikut tercatat sebelum migrasi.
2. **Persetujuan Ekspor Owner (`DEC-008`)**: Minta izin eksplisit Owner sebelum menjalankan `pg_dump` dari database produksi Supabase.
3. **Ekspor Data & Storage**:
   - `pg_dump --schema=public --data-only` (dan skema) ke arsip terenkripsi di `dandi-vps` (tidak pernah di-commit ke Git).
   - Unduh seluruh file dari bucket Supabase Storage `attendance-photos` ke `/srv/storage/idola-one/attendance/`.
4. **Restore ke Staging DB di `dandi-vps`**: Jalankan dry-run ke database terpisah `idola_staging` di `shared_postgres`.
5. **Transformasi Terkontrol**:
   - Buat akun login baru di tabel `users` (`argon2id`) untuk Owner & karyawan aktif (tautkan `profiles.id` / `employee_id` tanpa mengubah UUID historis).
   - Gabungkan pasangan baris `CHECK_IN` + `CHECK_OUT` lama pada `attendance_records` ke format 1 baris per shift (`work_date`) sambil menyimpan tabel arsip sementara bila diperlukan.
6. **Rekonsiliasi 0 Selisih**: Jalankan kueri rekonsiliasi lengkap (lihat [backup-and-restore.md](./backup-and-restore.md) bagian 4). Jika ada selisih `!= 0`, **hentikan cutover** dan investigasi.
7. **Cutover & Rollback Readiness**: Lakukan freeze transaksi singkat (malam hari di luar jam operasional toko), ulangi final sync, aktifkan produksi `https://idola-one.my.id`, dan pantau ketat selama ≥ 2 minggu sebelum memensiunkan `LaundryApp`.
