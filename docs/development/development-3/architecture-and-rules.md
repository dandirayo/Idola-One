# Development 3 — Attendance & Inventory Architecture, Rules & DB Change Proposal

---

## 1. Arsitektur Smart Attendance (`src/lib/shifts.ts`, `src/lib/attendance-summary.ts`, `src/data/attendance.ts`)

### A. Pemisahan Dimensi Status (Section 9)
- **Status Sesi Kerja (`AttendanceSessionStatus`)**: `NOT_STARTED`, `CHECKED_IN`, `CHECKED_OUT`, `INCOMPLETE` (sesi belum pulang > 18 jam).
- **Status Ketepatan Waktu (`AttendancePunctuality`)**: `ON_TIME`, `LATE` (`lateMinutes > 0`, tetap dipertahankan meski sesi sudah `CHECKED_OUT`), `UNSCHEDULED` (hari libur / di luar jadwal — **tidak pernah** ditandai absen atau terlambat).
- **Koreksi & Audit**: `correctAttendance(id, patch, reason)` mempertahankan ID & foto lama, memvalidasi `checkOut >= checkIn`, menandai `corrected: true`, dan menulis `AuditEntry` sebelum/sesudah secara immutable.
- **Shift Lintas Hari (Section 10)**: `ShiftSlot.overnight?: true` mengizinkan shift malam (misal `20:00–04:00`). `activeAttendance(employeeId, now)` menemukan sesi terbuka dalam jendela `<= 18 jam` sehingga `checkOut` di hari berikutnya menutup sesi yang sama tanpa membelah menjadi dua sesi. Perubahan jadwal baru tercatat di Audit dan tidak pernah mengubah `lateMinutes` historis.
- **Kebijakan Tidak Diubah Tanpa Persetujuan**: `LATE_TOLERANCE_MIN = 10` (existing), selfie wajib (existing), GPS tidak diaktifkan, dan tidak ada pemotongan gaji otomatis.

---

## 2. Arsitektur Smart Inventory (`src/lib/inventory.ts`, `src/data/store.ts`, `src/data/admin.ts`)

### A. Master Data & Konversi Satuan Presisi (Section 17 & 18)
- Field additive opsional pada `InventoryItem`: `category`, `purchaseUnit`, `conversionFactor`, `active` (default `true` untuk seluruh data lama), `businessId`.
- `roundStockQty` membulatkan presisi 4 desimal agar bebas galat IEEE-754 (`0.1 + 0.2 === 0.3`).
- `buyStock(..., { usePurchaseUnit: true })` mengonversi jumlah beli ke satuan dasar (`convertToBaseUnit`) dan menyimpan snapshot (`inputQty`, `inputUnit`, `conversionFactor`) pada `StockMovement` sehingga perubahan faktor konversi di masa depan tidak pernah mengubah histori mutasi lama.

### B. Ledger, Opname, Reversal & Rekonsiliasi (Section 19–25)
- **Alasan Mutasi Terpisah**: `purchase`, `usage`, `waste`, `damaged`, `opname`, `reversal`, `adjustment`.
- **Anti-Duplikasi**: `idempotencyKey` opsional pada `buyStock`, `consumeStock`, `adjustStock`, `submitStockOpname`, dan `reverseStockMovement`.
- **Stock Opname (`submitStockOpname`)**: Menghitung `delta = fisik - sistem` secara atomik, mendeteksi konflik bila stok berubah setelah snapshot dibuka (`expectedSystemStock`), mewajibkan alasan `>= 5` karakter untuk selisih `!= 0`, dan idempotent.
- **Reversal Immutable (`reverseStockMovement`)**: Membuat mutasi balik tanpa menghapus histori asli, serta menolak membalik mutasi yang sama dua kali.
- **Kondisi Stok 5 Level (`stockHealth`)**: `ok` (Aman), `low` (Menipis `<= min`), `critical` (Kritis `<= 50% min`), `out` (Habis `<= 0`), `inactive` (Nonaktif).
- **Ringkasan Anti-Campur Satuan**: `summarizeInventoryByUnit` mengelompokkan total stok ketat per satuan (tidak pernah menjumlahkan `liter` + `pcs`).

---

## 3. Evaluasi Automatic Stock Deduction (Section 26 — **TIDAK DIAKTIFKAN**)

| Model | Kelebihan | Kekurangan | Rekomendasi untuk Idola One |
|---|---|---|---|
| **Manual (Input Karyawan)** | Fleksibel, mencerminkan pemakaian aktual di toko | Bergantung disiplin input staf | **Direkomendasikan untuk bahan cuci cair/bubuk** (detergen, pewangi) |
| **Per Kilogram** | Mudah diestimasi otomatis | Beberapa pesanan dicuci bersamaan dalam 1 siklus mesin → rawan meleset | Tidak disarankan sebagai pemotongan otomatis; gunakan **estimasi biaya bahan/kg** di laporan |
| **Per Transaksi** | Sederhana | Tidak akurat untuk ukuran cucian kecil vs besar | Kurang akurat |
| **Per Batch Mesin** | Dekat dengan proses cuci aktual | Menambah beban input batch pada karyawan | Tunda kecuali operasional sudah memakai pencatatan mesin |
| **Recipe / BOM** | Akurat untuk minuman POS (1 cup, 1 sedotan) | Butuh setup resep tiap produk POS | Kandidat bagus khusus **POS Minuman** setelah Owner menyetujui resep |
| **Hybrid** | Akurat + dapat direkonsiliasi opname | Lebih kompleks | **Rekomendasi Jangka Panjang**: Manual + Opname berkala untuk Laundry; BOM opsional untuk POS |

**Keputusan Aktual Dev 3**: Automatic stock deduction **OFF (tidak diaktifkan)**. Terverifikasi di `dev3-inventory.test.ts` bahwa pembuatan pesanan, DP, pelunasan, cetak nota, dan cetak ulang **0 mutasi** terhadap stok.

---

## 4. Database Change Proposal (Rancangan Additive — **BELUM DIJALANKAN**)

Karena aplikasi `Idola-One` saat ini masih client-side (`localStorage`), **tidak ada perubahan schema database produksi yang dijalankan di Development 3**. Rancangan additive berikut disiapkan untuk fase implementasi PostgreSQL 16 (`dandi-vps`):

| Tabel Target | Perubahan Additive Usulan | Tujuan | Dampak Data Lama | Backward Compatible | Status |
|---|---|---|---|---|---|
| `weekly_shifts` | Tambah kolom `is_overnight BOOLEAN NOT NULL DEFAULT FALSE` | Mendukung shift lintas tengah malam | Default `FALSE` menjaga seluruh shift lama | **Ya** | **Rancangan (Belum Dijalankan)** |
| `attendance_records` | Tambah kolom `corrected BOOLEAN NOT NULL DEFAULT FALSE`, `corrected_reason TEXT`, `idempotency_key TEXT UNIQUE` | Jejak koreksi Owner & cegah duplikasi server | Data lama tetap valid dengan default `FALSE` / `NULL` | **Ya** | **Rancangan (Belum Dijalankan)** |
| `inventory_items` | Tambah kolom `category TEXT`, `purchase_unit TEXT`, `conversion_factor NUMERIC(12,4)`, `is_active BOOLEAN NOT NULL DEFAULT TRUE`, `business_id UUID` | Kategori, konversi satuan, hapus lunak & isolasi bisnis | Barang lama tetap aktif (`TRUE`) dan konversi opsional (`NULL`) | **Ya** | **Rancangan (Belum Dijalankan)** |
| `inventory_movements` | Tambah kolom `reason TEXT`, `input_qty NUMERIC(12,4)`, `input_unit TEXT`, `conversion_factor NUMERIC(12,4)`, `reference_id TEXT`, `actor_name TEXT`, `idempotency_key TEXT UNIQUE` | Ledger audit lengkap, snapshot konversi & reversal | Mutasi lama terbaca dengan kolom opsional `NULL` | **Ya** | **Rancangan (Belum Dijalankan)** |
| `stock_transfers` *(Opsional)* | Tabel baru `stock_transfers` & `stock_transfer_items` | Transfer antar-outlet bila multi-outlet aktif | Tidak menyentuh tabel existing | **Ya** | **Deferred (Tunggu Multi-Outlet)** |
