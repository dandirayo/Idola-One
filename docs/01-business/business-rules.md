---
title: Business Rules Catalog — Idola One
document_id: DOC-BUS-005
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./business-process.md
  - ../DECISION_LOG.md
  - ../FEATURE_PARITY_MATRIX.md
  - ../06-backend/business-logic-and-validation.md
---

# Business Rules Catalog — Idola One

Katalog seluruh aturan bisnis resmi dengan ID unik (`BR-xxx`), memisahkan kondisi `IMPLEMENTED` (`AS-IS`), `LEGACY` (`LaundryApp`), dan `OWNER DECISION`.

---

## 1. Order & Pricing Rules

### `BR-ORD-001` — Aritmatika Uang Integer & Pembulatan Ke Atas Kelipatan Rp1.000
- **Module**: Order Management
- **Description**: Seluruh subtotal baris dihitung dengan bilangan bulat sepersepuluh Rupiah (`toTenths(qty) * price`) agar bebas galat floating-point, lalu total akhir pesanan dibulatkan **ke atas** ke kelipatan `Rp1.000`.
- **Actor**: Sistem (Kasir/Owner saat membuat/mengubah pesanan)
- **Business Formula**:
  - `lineAmount = round((round(qty * 10) * price) / 10)`
  - `orderTotal = ceil(sumInTenthRupiah / 10000) * 1000` (jika `subtotal > 0` dan bukan kelipatan `1000`, tambah selisih ke kelipatan `1000` berikutnya).
- **Expected Result**: `3,7 kg × Rp8.000 = Rp29.600` → total final **`Rp30.000`** (`Pembulatan +Rp400`).
- **Source Reference**: `Idola-One/src/lib/orders.ts` (`sumInTenthRupiah`, `orderTotal`); `LaundryApp/supabase/migrations/20260920094500_round_up_totals_and_improve_notifications.sql` (`round_order_total`).
- **Implementation Status**: `IMPLEMENTED` (Identik antara `AS-IS` & `LEGACY`).

### `BR-ORD-002` — Minimum Berat Laundry Kiloan (3 kg) `[OWNER DECISION: DEC-001]`
- **Module**: Order Management
- **Description**: Pesanan kiloan memiliki batas minimum **`3 kg`**, kecuali pengecualian diaktifkan (`skipMinKg` / `allowBelowMinimum`).
- **Perbedaan Aktual (`LEGACY` vs `AS-IS`)**:
  - `LEGACY` (`LaundryApp/order_create_page.dart:2508`): Input `< 3.0 kg` **ditolak di form** kecuali kasir mencentang `allowBelowMinimum` (yang menagih sesuai berat aktual tanpa biaya tambahan).
  - `AS-IS` (`Idola-One/src/lib/orders.ts:44–78`): Kasir **boleh** menginput berat asli (mis. `2,5 kg`); jika `skipMinKg = false`, selisih `0,5 kg` otomatis ditambahkan ke tagihan baris kiloan pertama dan tampil sebagai `"Minimal 3 kg"` di nota.
- **Exception**: Jika `skipMinKg = true`, tagihan dihitung murni sesuai berat aktual.
- **Implementation Status**: `DIFFERENT` — menunggu konfirmasi Owner (`DEC-001`).

### `BR-ORD-003` — Satuan Desimal vs Bilangan Bulat
- **Module**: Order Management & Services
- **Description**: Satuan `kg`, `m`, dan `m²` boleh bernilai desimal kelipatan `0,1`; satuan `pcs`, `pasang`, dan `set` wajib bilangan bulat positif.
- **Source Reference**: `src/lib/orders.ts` (`DECIMAL_UNITS`, `isDecimalUnit`).
- **Implementation Status**: `IMPLEMENTED`.

### `BR-ORD-004` — Snapshot Harga & Nama Layanan (Immutability Historis)
- **Module**: Service & Order Management
- **Description**: Perubahan harga master atau penonaktifan layanan **tidak boleh** mengubah total atau nama layanan pada pesanan yang sudah tercipta sebelumnya.
- **Source Reference**: `src/data/store.ts` (`OrderItem`); `LaundryApp` (`order_items.service_name_snapshot`, `unit_price`).
- **Implementation Status**: `IMPLEMENTED` (Identik antara `AS-IS` & `LEGACY`).

### `BR-ORD-005` — Pemisahan Status Pengerjaan & Status Pembayaran
- **Module**: Order & Payment Management
- **Description**: Status pengerjaan (`received` → `processing` → `ready` → `picked_up` / `cancelled`) **terpisah mutlak** dari status pembayaran (`unpaid` / `partial` / `paid`). Pesanan berstatus `ready` **diizinkan** diubah menjadi `picked_up` walaupun masih belum lunas; sisa tagihan tetap tercatat sebagai piutang.
- **Source Reference**: `src/lib/orders.ts` (`nextStatuses`, `paymentStatus`); `LaundryApp/supabase/migrations/20260913034252_allow_unpaid_order_pickup.sql`.
- **Implementation Status**: `IMPLEMENTED` (Identik antara `AS-IS` & `LEGACY`).

### `BR-ORD-006` — Ubah Layanan Kiloan Pesanan Aktif
- **Module**: Order Management
- **Actor**: Khusus Owner.
- **Precondition**: Status pesanan masih `received` atau `processing`.
- **Validation**: Harga dihitung ulang dari katalog aktif; item satuan tidak berubah; total baru **tidak boleh lebih kecil dari nominal yang sudah dibayar (`paid`)**; wajib tercatat di Audit.
- **Source Reference**: `src/components/KiloEditor.tsx`, `src/data/store.ts`; Legacy: `20261007121227_owner_edit_kilo_order_service.sql`.
- **Implementation Status**: `IMPLEMENTED`.

---

## 2. Payment, Cash & Admin Reversal Rules

### `BR-PAY-001` — Batas Pembayaran & Pencegahan Penghitungan Ganda DP
- **Module**: Payment & Cash Management
- **Description**: Akumulasi seluruh pembayaran pesanan tidak boleh melebihi `order.total`. Setiap transaksi pembayaran (`DP` maupun `Pelunasan`) mencatat 1 baris kas masuk sebesar **nominal yang benar-benar diterima saat itu**, sehingga DP tidak pernah dihitung dua kali sebagai pemasukan.
- **Validation**: `amount > 0` dan `existingPaid + amount <= order.total`.
- **Source Reference**: `src/lib/finance.ts`, `src/data/store.ts`, `src/data/correction.test.ts`; Legacy: `record_order_payment`.
- **Implementation Status**: `IMPLEMENTED`.

### `BR-PAY-002` — Koreksi Pembayaran oleh Owner
- **Module**: Payment Management
- **Actor**: Khusus Owner.
- **Validation**: Nominal, metode, dan tanggal dapat dikoreksi; total semua pembayaran tetap `<= order.total`; tanggal masa depan ditolak; koreksi tanpa perubahan ditolak; status bayar otomatis menyesuaikan (bisa turun dari `Lunas` ke `DP`); baris kas & Audit diperbarui serentak.
- **Source Reference**: `src/data/admin.ts`, `src/data/correction.test.ts`; Legacy: `20261011165213_owner_correct_order_payment.sql`.
- **Implementation Status**: `IMPLEMENTED`.

### `BR-CSH-001` — Pemisahan Saldo Awal dari Pemasukan Operasional
- **Module**: Cash Management
- **Description**: Kategori kas `"Saldo Awal"` (`OPENING_CATEGORY`) ikut dihitung dalam **Saldo Kas (`balance`)**, tetapi **dikecualikan** dari total pemasukan operasional periode (`summarize`).
- **Source Reference**: `src/lib/finance.ts` (`OPENING_CATEGORY`, `summarize`, `balance`).
- **Implementation Status**: `IMPLEMENTED`.

### `BR-ADM-001` — Hapus/Batal Transaksi Uang, Pembalikan Kas & Sampah `[DEC-007]`
- **Module**: Admin CRUD, Cash, Trash, Audit
- **Actor**: Khusus Owner.
- **Description**:
  - Setiap penghapusan/pembatalan data yang berdampak uang (pesanan, pembayaran, kas manual, pengeluaran, gaji, insentif, proyek) **wajib menyertakan alasan**.
  - **Membalik kas** dilakukan dengan menghapus baris kas terkait dan mencatat Audit (bukan menambah baris negatif), sehingga `SUM(kas) === SUM(semua pembayaran aktif) - SUM(semua pengeluaran aktif)`.
  - Seluruh data terhapus (kecuali Audit & Notifikasi) masuk ke **Sampah (`State.trash`)** dengan snapshot delta (`applyWithTrash`) dan hanya dapat dipulihkan jika ID tidak bentrok, data tidak berubah, dan entitas induk masih ada.
  - Pengeluaran otomatis (stok, gaji, insentif, kasbon) **tidak** dihapus langsung dari daftar pengeluaran — harus dibatalkan dari modul sumbernya agar tetap konsisten.
  - **Audit Trail tidak pernah dapat diubah atau dihapus** oleh peran mana pun.
- **Source Reference**: `src/data/admin.ts`, `src/data/trash.ts`, `src/data/admin.test.ts`, `src/data/trash.test.ts`, `docs/99-archive/06-ADMIN-CRUD.md`.
- **Implementation Status**: `IMPLEMENTED` (di client store; diuji 300 langkah properti acak); `PLANNED` di PostgreSQL.

---

## 3. Customer, HR, Payroll, Inventory & Project Rules

### `BR-CUS-001` — Normalisasi Nomor Telepon Indonesia & Dedup Kontak
- **Module**: Customer Management
- **Description**: Nomor HP minimal 9 digit dinormalkan ke awalan `62` tanpa `+` (`0812...` → `62812...`) untuk tautan WhatsApp (`wa.me`) dan pencegahan duplikasi saat sinkron Google Contacts.
- **Source Reference**: `src/lib/orders.ts` (`normalizePhone`), `src/lib/contact-sync.ts` (`phoneKey`, `withCs`, `stripCs`).
- **Implementation Status**: `IMPLEMENTED`.

### `BR-HR-001` — Validasi Absensi Selfie & Jam Server
- **Module**: Attendance Management
- **Description**: Karyawan aktif absen masuk maksimal 1× per hari/shift, wajib foto selfie, absen pulang wajib setelah jam masuk, keterlambatan dihitung dari jadwal shift (`lateMinutes`). Pada `TO-BE`, timestamp selalu dari jam server `Asia/Jakarta` dan foto disimpan terkompresi di storage VPS dengan retensi 90 hari (`DEC-005`).
- **Source Reference**: `src/data/attendance.ts`, `src/lib/shifts.ts`.
- **Implementation Status**: `IMPLEMENTED` (client); `TO-BE` (server redesign).

### `BR-PAYR-001` — Insentif Item Khusus (Sepatu, Helm, Tas)
- **Module**: Payroll & Orders
- **Description**: Item satuan bertanda `incentive: true` (sepatu, helm, tas) dapat diberi insentif per unit kepada karyawan pelaksana. Insentif baru dapat dibayar Owner setelah pesanan mencapai status `ready` (`Siap Diambil`), dan pembayaran mencatat pengeluaran + kas keluar secara atomik.
- **Source Reference**: `src/lib/payroll.ts` (`isValidIncentive`), `src/components/OrderIncentives.tsx`; Legacy: `20261011163437_laundry_projects_and_item_incentives.sql`.
- **Implementation Status**: `IMPLEMENTED`.

### `BR-INV-001` — Stok Tidak Boleh Negatif & Concurrency Lock
- **Module**: Inventory Management
- **Description**: Pemakaian (`OUT`) tidak boleh menghasilkan stok `< 0`. Di backend `TO-BE`, wajib menggunakan `SELECT ... FOR UPDATE` seperti `LEGACY` (`record_inventory_usage`). Pembelian stok otomatis mencatat pengeluaran & kas keluar.
- **Source Reference**: `src/data/inventory.test.ts`; Legacy: `20261022170717_atomic_inventory_purchase_and_usage.sql`.
- **Implementation Status**: `IMPLEMENTED` (client); `TO-BE` (PostgreSQL lock & redesign).

### `BR-PRJ-001` — Integritas Tarif & Batch Proyek B2B
- **Module**: B2B Projects
- **Description**: Tarif proyek (`pricing_unit`: `KG` atau `PIECE`) tidak boleh diubah setelah ada batch atau pembayaran. Penghapusan batch ditolak jika menyebabkan total tagihan proyek turun di bawah total yang sudah dibayar.
- **Source Reference**: `src/lib/projects.ts`, `src/data/projects.ts`, `docs/99-archive/06-ADMIN-CRUD.md`.
- **Implementation Status**: `IMPLEMENTED`.
