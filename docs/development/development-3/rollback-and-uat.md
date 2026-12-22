# Development 3 — Data Reconciliation Report, Rollback Plan & Manual Testing Guide

---

## 1. Data Reconciliation Report (Isolated Synthetic Test Environment — Section 38)

> [!NOTE]
> Tabel berikut merupakan hasil verifikasi pada lingkungan uji terisolasi dengan data sintetis (`33/33` test files, `332/332` tests), **bukan** rekonsiliasi database produksi (database produksi tidak diakses di Development 3).

| Area | Kondisi Sebelum Dev 3 | Kondisi Sesudah Dev 3 | Expected Difference | Status |
|---|---|---|---|---|
| Jumlah pelanggan existing | Utuh | Utuh | `0` | **PASS** |
| Jumlah karyawan existing | Utuh | Utuh | `0` | **PASS** |
| Transaksi historis | Utuh | Utuh | `0` | **PASS** |
| Pembayaran historis | Utuh | Utuh | `0` | **PASS** |
| Total pendapatan historis | Utuh | Utuh | `0` | **PASS** |
| Saldo kas historis | Utuh | Utuh (300 langkah property test seimbang) | `0` | **PASS** |
| Absensi historis (termasuk `NULL`/tanpa shift/foto) | Utuh | Utuh + terhidrasi aman (`dev3-attendance.test.ts`) | `0` | **PASS** |
| Master barang existing (tanpa kategori/konversi) | Utuh | Utuh + `active: true` default (`dev3-inventory.test.ts`) | `0` | **PASS** |
| Riwayat stok historis | Utuh | Utuh + fixture rekonsiliasi `14.700 ml` seimbang | `0` | **PASS** |
| Konfigurasi printer (`idola-one:printer:v1`, `auto-print`, `paperWidth`) | Utuh (Dev 2) | Utuh | `0` | **PASS** |
| Golden receipt ESC/POS (`escpos.test.ts`) | 14/14 PASS | 14/14 PASS | `0` | **PASS** |

---

## 2. Rollback Plan Development 3 (Section 39)

- **Baseline Commit**: `b1b6984910c8067994116bdabe4915c65ee4ab10`
- **Dependency Baru**: **TIDAK ADA** (`package.json` & `package-lock.json` utuh).
- **Database Migration Dijalankan**: **TIDAK ADA**.
- **File Baru Khusus Dev 3**:
  - `src/lib/attendance-summary.ts`
  - `src/lib/inventory.ts`
  - `src/data/dev3-attendance.test.ts`
  - `src/data/dev3-inventory.test.ts`
- **File Dimodifikasi Khusus Dev 3**:
  - `src/lib/shifts.ts`
  - `src/data/attendance.ts`
  - `src/pages/MyAttendancePage.tsx`
  - `src/pages/AttendancePage.tsx`
  - `src/pages/InventoryPage.tsx`
  - Bagian additive pada `src/data/store.ts`, `src/data/admin.ts`, `src/data/persist.ts` *(Catatan: jangan jalankan `git checkout HEAD` penuh pada `store.ts` & `persist.ts` agar perbaikan Dev 1 tetap terjaga — rollback cukup pada fungsi additive Dev 3).*
- **Keamanan Data saat Rollback**: Seluruh field baru pada `AttendanceRecord`, `InventoryItem`, `StockMovement`, dan `ShiftRow` bersifat opsional additive. Bila UI/logika dikembalikan ke versi sebelumnya, data yang sudah tersimpan di `idola-one:data:v1` tetap 100% terbaca tanpa penghapusan.

---

## 3. Manual Testing Guide (UAT per Peran — Section 42K)

### A. Sudut Pandang Karyawan
1. Login sebagai **Karyawan** (mis. Rina) → buka **Absensi Saya (`/attendance/me`)**.
2. Cek jadwal hari ini, tekan **Absen Masuk**, ambil selfie → pastikan status berubah ke `Sedang bekerja`, jam masuk tampil, dan tombol **Absen Masuk** nonaktif (tidak bisa double-tap).
3. Tekan **Absen Pulang**, ambil selfie → pastikan durasi kerja muncul dan status berubah menjadi `Selesai` (bila sebelumnya telat, chip `Terlambat X mnt` tetap tampil).
4. Cek tombol **Ajukan Izin / Lupa Absen** mengarah ke `/requests/new`.
5. Buka **Stok (`/inventory`)**: cari barang, klik **Pakai Stok**, pilih jenis (`Pemakaian operasional` / `Barang rusak` / `Terbuang`), masukkan jumlah → periksa pratinjau `Stok sebelum → estimasi sesudah` → simpan dan pastikan tombol **Beli Stok** / **Stock Opname** tidak muncul untuk karyawan.

### B. Sudut Pandang Owner / Admin
1. Login sebagai **Owner** → buka **Absensi (`/attendance`)**:
   - Periksa 4 kartu ringkasan (`Hadir`, `Terlambat`, `Total Durasi Kerja`, `Izin / Pengajuan`).
   - Pastikan karyawan libur tampil terpisah dari karyawan terjadwal yang belum absen.
   - Klik ikon pensil (**Koreksi**) pada satu catatan absensi, ubah jam pulang, isi alasan minimal 5 karakter → simpan → cek badge `Dikoreksi` muncul dan tercatat di **Audit (`/audit`)**.
   - Klik **Ekspor CSV** dan pastikan file `.csv` terbuka rapi.
2. Buka **Stok (`/inventory`)**:
   - Klik **Tambah Barang**: isi contoh `Detergen Cair`, kategori `Bahan Cuci`, satuan dasar `ml`, minimum `1000`, satuan beli `jeriken`, isi `5000` → simpan.
   - Klik **Beli Stok** pada barang tersebut dengan opsi satuan beli aktif (mis. `1 jeriken`, Rp85.000) → pastikan pratinjau `+5.000 ml`, stok bertambah `5.000 ml`, dan 1 baris kas keluar `Rp85.000` tercatat di **Buku Kas**.
   - Klik **Stock Opname**, ubah angka fisik satu barang (mis. `4800`), isi alasan `Opname mingguan` → simpan → pastikan selisih `-200 ml` tercatat di Riwayat Mutasi & **Audit**.
   - Uji **Nonaktifkan** barang berriwayat dan pastikan riwayat mutasi tetap tampil.
   - Klik **CSV** & **CSV Mutasi** untuk verifikasi ekspor.
3. *(Catatan: peran Supervisor/Admin terpisah belum ada di arsitektur RBAC aktual yang hanya memiliki `owner` & `employee`.)*
