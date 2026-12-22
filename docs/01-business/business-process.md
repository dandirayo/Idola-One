---
title: Business Process Documentation — Idola One
document_id: DOC-BUS-004
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./business-rules.md
  - ../15-diagrams/business-and-user-flows.md
  - ../02-product/feature-inventory.md
---

# Business Process Documentation — Idola One

Seluruh proses bisnis operasional aktual (`IMPLEMENTED` pada frontend `Idola-One` + baseline `LEGACY` `LaundryApp` + rancangan `TO-BE`).

---

## 1. Proses Penerimaan & Pembuatan Pesanan Laundry (`BP-ORD-01`)
- **Tujuan**: Mencatat cucian masuk pelanggan secara akurat beserta estimasi/total tagihan dan pembayaran awal.
- **Aktor**: Owner, Karyawan Laundry.
- **Trigger**: Pelanggan menyerahkan cucian di kasir.
- **Input**: Pelanggan (pilih lama atau tambah cepat nama + nomor WA), daftar item layanan (kiloan/satuan/campuran, berat desimal `0,1` atau kuantitas bulat, atau tambah cepat layanan custom harga sendiri), flag `skipMinKg`, insentif karyawan (khusus item sepatu/helm/tas), pembayaran awal (`Belum Bayar` / `DP` / `Lunas` / manual), metode (`Tunai`/`Transfer`/`QRIS`), catatan.
- **Validasi**: Pelanggan wajib dipilih; minimal 1 item qty > 0; deteksi duplikat nama layanan/pelanggan (`b1b6984`); `paid <= total`; aturan minimum 3 kg (`DEC-001`); pembulatan ke atas kelipatan Rp1.000.
- **Output**: Pesanan berstatus `received` (`Diterima`), nomor nota unik, baris pembayaran & kas masuk (jika `paid > 0`), siap cetak Nota Pelanggan + Label Cucian.
- **Dampak Keuangan**: Kas masuk bertambah sebesar `paid` (bukan `total`), piutang = `total - paid`.
- **Bukti Implementasi**: `src/pages/OrderNewPage.tsx`, `src/lib/orders.ts`, `src/data/store.ts`; Legacy: `order_create_page.dart`, RPC `create_laundry_order`.

## 2. Proses Pengerjaan, Perubahan Status & Pengambilan (`BP-ORD-02`)
- **Tujuan**: Melacak progres fisik cucian hingga diambil pelanggan secara terpisah dari status pembayaran.
- **Aktor**: Owner, Karyawan Laundry.
- **Alur Status**: `received` (`Diterima`) → `processing` (`Diproses`) → `ready` (`Siap Diambil` / legacy: `Selesai`) → `picked_up` (`Diambil`). Pembatalan (`cancelled`) hanya dari `received`/`processing`.
- **Aturan Kritis**:
  - **Status pengerjaan dan status pembayaran terpisah.** Pelanggan **boleh** mengambil barang (`picked_up`) meski belum lunas (`allow_unpaid_order_pickup`), dan sisa tagihan tetap muncul sebagai piutang.
  - Saat status menjadi `ready`, hak insentif item (sepatu/helm/tas) menjadi layak dibayar Owner (`PayrollPage`), dan kasir dapat mengirim pesan WhatsApp "Siap Diambil" (`readyPickupMessage`).
  - Owner dapat mengubah layanan kiloan selama status `received` atau `processing` (`KiloEditor.tsx`), selama total baru `>= paid`.
- **Bukti Implementasi**: `src/pages/OrderDetailPage.tsx`, `src/components/KiloEditor.tsx`, `src/lib/orders.ts`; Legacy: `20260913034252_allow_unpaid_order_pickup.sql`.

## 3. Proses Pembayaran, Pelunasan, Koreksi & Penghapusan (`BP-PAY-01`)
- **Tujuan**: Mencatat penerimaan uang (DP/pelunasan) serta mekanisme koreksi/pembatalan yang transparan dan seimbang.
- **Aktor**: Karyawan & Owner (terima bayar); **khusus Owner** (koreksi pembayaran, batal bayar, hapus pesanan).
- **Proses**:
  1. Pelunasan/cicilan menambah baris `Payment`, memperbarui `paid`, menghitung ulang `PaymentStatus` (`unpaid`/`partial`/`paid`), dan mencatat `CashEntry` (`direction: 'in'`) sesuai metode bayar.
  2. Koreksi pembayaran oleh Owner mengubah nominal/metode/tanggal (menolak `sum(payments) > total` atau tanggal masa depan), memperbarui baris kas terkait, dan mencatat Audit.
  3. Hapus pesanan / batal pembayaran oleh Owner mewajibkan **alasan**, membalik baris kas terkait secara atomik (menghapus baris kas terkait — bukan baris minus — lalu menghitung ulang saldo), membatalkan hak insentif belum dibayar, menyimpan salinan ke **Sampah (`TrashPage`)**, dan mencatat **Audit Trail**.
- **Bukti Implementasi**: `src/components/PaymentHistory.tsx`, `src/data/admin.ts`, `src/data/trash.ts`; Legacy: `record_order_payment`, `owner_correct_order_payment`.

## 4. Proses Buku Kas, Pengeluaran & Tutup Kas (`BP-CSH-01`)
- **Tujuan**: Menyatukan seluruh arus kas masuk/keluar lintas metode (`Tunai`, `Transfer`, `QRIS`) dan memisahkan `Saldo Awal` dari pemasukan operasional.
- **Aktor**: Owner (penuh: kas manual, pengeluaran, tutup kas, koreksi); Karyawan (catat pengeluaran operasional sesuai izin).
- **Sumber Kas Otomatis**: Pembayaran pesanan laundry, pembayaran proyek B2B, transaksi POS (`IN`); pembelian stok, pengeluaran operasional, pembayaran gaji, pembayaran insentif, pencairan kasbon (`OUT`).
- **Tutup Kas Harian**: `LEGACY` tersedia di tabel `cash_closings`; `AS-IS` belum ada UI formal di `Idola-One` → masuk target `TO-BE` (`TASK-P0-08`).
- **Bukti Implementasi**: `src/pages/CashbookPage.tsx`, `src/components/ManualCashForm.tsx`, `src/lib/finance.ts`.

## 5. Proses Pelanggan, Poin Loyalitas & Sinkron Kontak (`BP-CUS-01`)
- **Tujuan**: Mengelola profil pelanggan, histori pesanan/piutang, poin loyalitas, dan sinkronisasi kontak.
- **Aktor**: Owner (penuh + Google Contacts sync); Karyawan (tambah/lihat pelanggan).
- **Proses**: Nomor telepon dinormalkan ke format `62...` (`normalizePhone`) untuk mencegah duplikasi. Sinkron Google Contacts menambahkan akhiran `" CS"` saat ekspor dan membuangnya saat impor (`src/lib/contact-sync.ts`).
- **Bukti Implementasi**: `src/pages/CustomersPage.tsx`, `CustomerDetailPage.tsx`, `src/lib/points.ts`, `src/lib/google-contacts.ts`.

## 6. Proses Shift, Absensi & Pengajuan Karyawan (`BP-HR-01`)
- **Tujuan**: Mengatur jadwal kerja, mencatat kehadiran selfie, serta memproses pengajuan (izin, kasbon, stok, lembur, lupa absen).
- **Aktor**: Karyawan (absen selfie, buat pengajuan, lihat jadwal); Owner (atur shift, review/setujui/tolak/bayar pengajuan, koreksi absensi beralasan).
- **Status Redesign**: Rancangan perbaikan absensi (1 record/shift, penyimpanan foto di VPS, retensi 90 hari, status izin/sakit/cuti) didokumentasikan di [18-roadmap/attendance-and-inventory-redesign.md](../18-roadmap/attendance-and-inventory-redesign.md).
- **Bukti Implementasi**: `src/pages/ShiftsPage.tsx`, `AttendancePage.tsx`, `MyAttendancePage.tsx`, `RequestsPage.tsx`, `RequestNewPage.tsx`, `MyRequestsPage.tsx`.

## 7. Proses Stok & Inventory (`BP-INV-01`)
- **Tujuan**: Mengontrol persediaan detergen, pewangi, plastik, kertas thermal, dan bahan operasional tanpa stok negatif.
- **Aktor**: Owner (master barang, beli stok, koreksi/opname, batal pembelian); Karyawan (catat pemakaian stok, ajukan pembelian).
- **Integrasi Keuangan**: Pembelian stok otomatis membuat `Expense` dan kas keluar; pembatalan pembelian membalik stok dan kas secara atomik.
- **Status Redesign**: Rancangan kategori, konversi satuan opsional, opname, dan pencatatan rusak/hilang ada di [18-roadmap/attendance-and-inventory-redesign.md](../18-roadmap/attendance-and-inventory-redesign.md).
- **Bukti Implementasi**: `src/pages/InventoryPage.tsx`; Legacy: `20261022170717_atomic_inventory_purchase_and_usage.sql`.

## 8. Proses Penggajian & Insentif (`BP-PAYR-01`)
- **Tujuan**: Membayar gaji mingguan karyawan dan insentif per pcs (sepatu/helm/tas) secara tercatat dan tidak terbayar ganda.
- **Aktor**: Owner.
- **Proses**: Pembayaran gaji per minggu atau pembayaran insentif pesanan (`status >= ready`) otomatis mencatat `Expense` dan kas keluar; pembatalan pembayaran oleh Owner membalik kas dan mengembalikan status hak insentif.
- **Bukti Implementasi**: `src/pages/PayrollPage.tsx`, `src/lib/payroll.ts`, `src/data/payroll.ts`.

## 9. Proses Proyek Laundry B2B (`BP-PRJ-01`)
- **Tujuan**: Mengelola pekerjaan borongan instansi berbasis target pcs, pencatatan batch harian (pcs & kg), serta pembayaran termin.
- **Aktor**: Owner.
- **Aturan**: Tarif per kg/pcs hanya dapat diubah sebelum ada batch atau pembayaran; hapus batch ditolak jika membuat total tagihan lebih kecil dari yang sudah dibayar; pembayaran masuk kas kategori `Pembayaran Proyek`.
- **Bukti Implementasi**: `src/pages/ProjectsPage.tsx`, `src/lib/projects.ts`, `src/data/projects.ts`.

## 10. Proses POS Minuman (`BP-POS-01`)
- **Tujuan**: Mengelola jualan harian unit usaha minuman secara terisolasi dari laundry.
- **Aktor**: Owner & Karyawan anggota usaha `beverage`.
- **Proses**: Buka hari jualan → transaksi keranjang kasir cepat → pilih metode bayar → tutup hari jualan & lihat ringkasan omzet.
- **Bukti Implementasi**: `src/pages/PosHomePage.tsx`, `PosCashierPage.tsx`, `PosProductsPage.tsx`, `src/lib/pos.ts`, `src/data/pos.ts`.
