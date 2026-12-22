---
title: Attendance & Inventory Redesign Blueprint (TO-BE) — Idola One
document_id: DOC-RD-001
version: 1.0.0
status: In Review
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ../DECISION_LOG.md
  - ../07-database/data-dictionary.md
  - ../MASTER_DEVELOPMENT_PLAN.md
---

# Blueprint Redesign Khusus: Absensi & Inventory (`OWNER CONFIRMED` Exception)

Sesuai arahan Owner (`CONF-05`), modul **Absensi** dan **Stock & Inventory** tidak wajib menyalin implementasi `LaundryApp` dan dirancang ulang agar lebih akurat, adil, privat, dan tetap ringan bagi karyawan toko.

---

## Bagian 1 — Redesign Modul Absensi Karyawan (`TO-BE`)

### Evaluasi Masalah di Kedua Repo
- **`LEGACY` (`LaundryApp`)**: `CHECK_IN` dan `CHECK_OUT` disimpan sebagai 2 baris terpisah lalu digabung di client dengan limit 300 baris → rawan memotong data historis dan error saat shift melewati tengah malam; tidak ada pengajuan Lupa Absen terstruktur.
- **`AS-IS` (`Idola-One`)**: Sudah lebih baik (1 baris/hari, Lupa Absen terstruktur, koreksi owner beralasan), tetapi menyimpan foto base64 (`<= 400k` karakter) di `localStorage` dan belum menangani shift lintas tengah malam & retensi foto.

### Desain Final `TO-BE`
1. **Model Data (`attendance_records`)**: **1 baris per shift** diikat oleh `(employee_id, work_date)` dengan kolom `check_in_at TIMESTAMPTZ`, `check_out_at TIMESTAMPTZ`, `status`, `late_minutes`, `photo_in_path`, `photo_out_path`, `source` (`selfie`/`manual`/`forgot_request`), `note`.
2. **Status Kehadiran Lengkap**: `hadir_tepat`, `terlambat` (setelah *grace period*, usulan `10 menit` — `DEC-005`), `pulang_awal`, `izin`, `sakit`, `cuti`, `alpha`, `lupa_absen_terkoreksi`.
3. **Shift Lintas Tengah Malam**: `work_date` ditetapkan dari tanggal jam mulai shift; `check_out_at` boleh berada di tanggal kalender berikutnya selama `> check_in_at` dan `< check_in_at + 18 jam`.
4. **Waktu Server & Anti-Duplikat**: Timestamp selalu diambil dari jam server (`Asia/Jakarta`), bukan jam HP karyawan. Unique constraint `(employee_id, work_date)` menolak double check-in di level DB.
5. **Privasi & Storage Foto**: Kompres selfie di browser ke WebP/JPEG `<= 150 KB`, simpan di `/srv/storage/idola-one/attendance/YYYY/MM/`, layani hanya lewat endpoint terautentikasi (Owner & karyawan ybs), dan **hapus file foto otomatis setelah 90 hari** (metadata kehadiran tetap permanen — `DEC-005`).
6. **Integrasi Payroll**: Tampilkan ringkasan kehadiran (hadir, total menit telat, izin/sakit) di `PayrollPage` sebagai informasi Owner tanpa pemotongan otomatis kecuali Owner menetapkan rumus khusus.
7. **Yang Sengaja Tidak Dibangun**: Geofencing GPS ketat (sering error di dalam ruangan) dan pengenalan wajah AI.

---

## Bagian 2 — Redesign Modul Stock & Inventory Management (`TO-BE`)

### Evaluasi Masalah di Kedua Repo
- **`LEGACY` (`LaundryApp`)**: Sudah sangat baik di integritas konkurensi (`SELECT ... FOR UPDATE` mencegah stok negatif & race condition) + integrasi otomatis ke pengeluaran/kas saat beli stok, tetapi belum punya kategori, konversi satuan, opname, maupun pemisahan pemakaian vs barang rusak/hilang.
- **`AS-IS` (`Idola-One`)**: Menambahkan pembatalan pembelian stok yang membalik stok & kas secara atomik, tetapi struktur master & mutasi masih datar.

### Desain Final `TO-BE`
1. **Master Barang Terkategori**: Kelompokkan barang laundry menjadi 3 kategori jelas: **Bahan Cuci** (detergen, pewangi, pelembut, pemutih, penghilang noda), **Kemasan** (plastik, lakban, label, kertas thermal 58/80 mm), dan **Perlengkapan**.
2. **Satuan Dasar & Konversi Opsional**: Simpan `base_unit` (satuan pemakaian, mis. `liter`/`roll`/`pack`) + `purchase_unit` & `conversion_factor` opsional (mis. beli `1 jerigen` = `5 liter`). Tidak wajib diisi bila satuan beli dan pakai sama agar tidak membebani input.
3. **5 Tipe Mutasi Ledger Immutable (`inventory_movements`, selalu dalam transaksi `FOR UPDATE`)**:
   - `PURCHASE` (Owner): Tambah stok + catat `unit_cost` & `supplier` opsional + otomatis buat `expenses` & `cash_transactions OUT`.
   - `USAGE` (Karyawan/Owner): Kurangi stok untuk pemakaian operasional (2 klik cepat di HP); tolak jika stok `< 0`.
   - `WASTE` (Owner/Karyawan): Catat barang tumpah/rusak/hilang terpisah dari pemakaian normal agar kebocoran bahan terlihat.
   - `OPNAME` (Owner, berkala — `DEC-006`): Input stok fisik hasil hitung nyata; sistem menghitung selisih `+/-`, mewajibkan alasan, dan mencatat Audit.
   - `REVERSAL` (Owner): Pembalikan atomik stok + kas saat pembelian salah dibatalkan.
4. **Konsumsi Aktual vs Estimasi Biaya**: Tidak memotong stok detergen otomatis per kg pesanan (karena takaran mesin bervariasi). Gunakan mutasi `USAGE` aktual + tampilkan metrik **Estimasi Biaya Bahan per Kg** (`Total Pembelian Bahan Periode ÷ Total Kg Laundry Periode`) di Laporan Owner.
