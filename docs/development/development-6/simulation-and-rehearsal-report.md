# Development 6 — Laporan Simulasi Operasional, Rekonsiliasi & Rehearsal Migrasi

## 1. Simulasi 1 Hari Operasional Penuh (5 Sesi) & Simulasi 7 Hari (Sections 30–31)

Dieksekusi secara otomatis pada [`src/data/dev6-e2e-uat-stabilization.test.ts`](../../../src/data/dev6-e2e-uat-stabilization.test.ts):
1. **Sesi 1 — Pembukaan**: Absen masuk karyawan + verifikasi double-tap absen masuk ditolak.
2. **Sesi 2 & 3 — Pagi & Siang**: Tambah pelanggan baru, buat pesanan kiloan dengan DP tunai, catat pemakaian detergen (`-300 ml`), ubah status `received → processing → ready → picked_up`, terima pelunasan QRIS, catat pengeluaran tunai Rp15.000.
3. **Sesi 4 — Injeksi Gangguan**:
   - Mock printer Bluetooth terputus → `PrintJobManager` mengembalikan `status: 'failed'`, transaksi tetap utuh.
   - Double-tap pelunasan → `IdempotencyRegistry` mengeksekusi tepat 1× (`replayed` pada tap kedua).
   - Sesi expired → `assertAuthorizedScope` mengembalikan `SESSION_EXPIRED`.
   - Pemakaian stok melebihi saldo (`1000 ml`, Staff A `-600 ml`, Staff B `-600 ml`) → Staff B ditolak, saldo tetap `400 ml` (tidak negatif).
4. **Sesi 5 — Penutupan & 7 Hari Lintas Tanggal**: Absen pulang, koreksi beraudit, stock opname cocok, tambah 7 transaksi lintas hari (DP + pelunasan bertahap), backup dengan checksum manifest, restore terisolasi, rekonsiliasi 13 metrik **selisih = 0** (termasuk `Saldo kas (Rp)` pasca perbaikan `BUG-601`), lalu buat transaksi baru pasca-restore dan pastikan nomor invoice unik (0 konflik).

---

## 2. Verifikasi Rekonsiliasi Keuangan Exact Fixture (Sections 14 & 20–22)

- **Skenario DP/Pelunasan Rp100.000**: Dibuat (`Rp0` / sisa `Rp100.000`, `unpaid`) → DP `Rp30.000` (`Rp30.000` / sisa `Rp70.000`, `partial`) → Bayar ke-2 `Rp20.000` (`Rp50.000` / sisa `Rp50.000`, `partial`) → Pelunasan `Rp50.000` (`Rp100.000` / sisa `Rp0`, `paid`) → Overpay `Rp1.000` ditolak → Cetak ulang ESC/POS tidak mengubah pembayaran atau stok.
- **Skenario Buku Kas + Batas Tanggal Kabisat (`2028-02-28` → `2028-02-29`)**:
  - Saldo awal: `Rp500.000`
  - Pemasukan operasional total: **`Rp575.000`** (`Tunai Rp275.000` + `Non-Tunai Rp300.000`)
  - Pengeluaran tunai: **`Rp80.000`**
  - Saldo kas fisik (khusus `cash`): **`Rp695.000`** | Saldo kas gabungan: **`Rp995.000`** — **Selisih Rp0**.

---

## 3. Verifikasi Absensi & Inventory Exact Fixture (Sections 23–27)

- **Durasi Absensi**: `08:10 → 17:15` = **`545 menit` (9 jam 5 menit kotor)** / **`485 menit` (8 jam 5 menit bersih setelah istirahat 60 menit)**; shift lintas tengah malam `22:00 → 06:00` = **`480 menit` (8 jam)**.
- **Ledger Stok**: `+5.000 + 10.000 - 125 - 250 - 25 + 100 = 14.700 ml` (**Selisih 0 ml**).

---

## 4. Synthetic Migration Rehearsal (`LaundryApp` → `Idola-One`) (Section 46)

- Fixture sintetis legacy (pesanan selesai, siap ambil ber-DP, dan dibatalkan) dipetakan deterministik ke schema `Idola-One`:
  - **0 record hilang**, **0 perubahan ID/nomor invoice historis**, **selisih nominal aktif = Rp0**, **idempotent** (menjalankan ulang mapper 2× menghasilkan 0 duplikasi).
- **Catatan**: Rehearsal menggunakan data sintetis; migrasi produksi nyata baru dilakukan pada Development 7 setelah Backend PostgreSQL aktif & mendapat persetujuan Owner.
