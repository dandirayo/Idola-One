---
title: Full Feature Parity Matrix (LaundryApp vs Idola One)
document_id: DOC-FPM-001
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./REGRESSION_REGISTER.md
  - ./MASTER_DEVELOPMENT_PLAN.md
  - ./19-legacy-comparison/repository-comparison.md
---

# Full Feature Parity Matrix (`LaundryApp` `75bbb45` vs `Idola-One` `b1b6984`)

Matriks paritas operasional tingkat kode (input, validasi, kalkulasi, interaksi DB, output, otorisasi, & hasil operasional).

| ID | Module | Feature | `LaundryApp` (`75bbb45`) | `Idola-One` (`b1b6984`) | Status | Business Impact | Recommendation | Priority |
|---|---|---|---|---|---|---|---|---|
| `FP-01` | Auth & User | Login berpassword & sesi aman | Supabase Auth + `flutter_secure_storage` + cek `profiles.is_active` | Preview tanpa password (`src/lib/auth.tsx`) | **MISSING** | Kritis | Implementasi `TASK-P0-02` (`argon2id` + `HttpOnly` cookie) | **P0** |
| `FP-02` | Auth & User | Pembuatan akun login karyawan | Edge Functions `create-employee-user` & `join-employee-user` | Hanya master data karyawan (`EmployeesPage.tsx`) | **MISSING** | Tinggi | Endpoint Owner-only di API (buang fallback `'IDOLA2026'`) | **P0** |
| `FP-03` | Auth & User | Multi-usaha & RBAC | `businesses`, `business_members`, RLS PostgreSQL | UI guard `src/lib/access.ts` + `BusinessManagePage.tsx` | **PARTIAL** | Kritis | Pertahankan UI, tegakkan RBAC di API & DB (`TASK-P0-02`) | **P0** |
| `FP-04` | Dashboard | Beranda Owner & Karyawan | KPI, omzet, piutang, realtime channel | KPI 2-kolom mobile, `BarChart`, `MiniCalendar`, `ProgressRing` | **NEW BETTER** *(UI)* / **PARTIAL** *(DB)* | Tinggi | Sambungkan UI `Idola-One` ke SQL aggregate server | **P1** |
| `FP-05` | Customer | CRUD, Histori, Poin | `customers`, `customer_point_balances`, `customer_point_events` | `CustomersPage`, `CustomerDetailPage`, `src/lib/points.ts` | **PARITY** *(logic)* | Sedang | Sambungkan ke PostgreSQL & migrasi 1.091 pelanggan | **P1** |
| `FP-06` | Customer | Sinkron Kontak | Native `flutter_contacts` langsung ke HP | Google People API di browser (`google-contacts.ts`, `contact-sync.ts`) | **DIFFERENT** | Sedang | Pertahankan People API + tambah origin `https://idola-one.my.id` | **P2** |
| `FP-07` | Order | Buat Pesanan & Aturan Min 3 kg | RPC `create_laundry_order`, tolak `< 3 kg` di UI kecuali override | `OrderNewPage.tsx` + tambah cepat layanan + deteksi duplikat + baris `Minimal 3 kg` | **DIFFERENT** | Kritis | Konfirmasi Owner `DEC-001` sebelum backend dibangun | **P0** |
| `FP-08` | Order | Pembulatan Rp1.000 & Snapshot Harga | `round_order_total` + `order_items` snapshot | `orderTotal` (`toTenths` integer) + `OrderItem` snapshot | **PARITY** | Kritis | Pertahankan identik di server SQL | **P0** |
| `FP-09` | Order | Ubah Layanan Kiloan Aktif | RPC `update_order_kilo_services` (`20261007121227`) | `KiloEditor.tsx` (status `received`/`processing`, total `>= paid`) | **PARITY** | Tinggi | Sambungkan ke transaksi SQL server | **P1** |
| `FP-10` | Order & Admin | Hapus Beralasan, Pembalikan Kas & Sampah | `deleted_at` terbatas, tanpa halaman Sampah/Restore | `TrashPage.tsx` + `admin.ts` + `trash.ts` (uji 300 langkah) | **NEW BETTER** | Tinggi | Pertahankan & bawa ke transaksi PostgreSQL (`TASK-P0-03`) | **P0** |
| `FP-11` | Status | Alur Status & Ambil Belum Lunas | `received`→`processing`→`ready` ("Selesai")→`picked_up`/`cancelled` | `received`→`processing`→`ready` ("Siap Diambil")→`picked_up`/`cancelled` | **DIFFERENT** *(label)* | Rendah | Konfirmasi label `DEC-009` | **P2** |
| `FP-12` | Payment | DP, Pelunasan, Koreksi Pembayaran | RPC `record_order_payment`, `owner_correct_order_payment` | `PaymentHistory.tsx`, `admin.ts` (alasan wajib + audit) | **PARITY** *(logic)* / **PARTIAL** *(DB)* | Kritis | Pindahkan ke transaksi SQL + `Idempotency-Key` | **P0** |
| `FP-13` | Cash | Buku Kas, Kas Manual, Saldo Awal & Tutup Kas | `cash_transactions`, `cashbook_entries`, `cash_closings` | `CashbookPage.tsx`, `ManualCashForm.tsx`, tanpa `cash_closings` | **PARTIAL** | Kritis | Tambah Tutup Kas Harian (`cash_closings`) di `TASK-P0-03` | **P0** |
| `FP-14` | Service | Katalog 161+ Layanan & Kategori | `services`, `service_categories` (statis) | Manajemen kategori dinamis + rincian ukuran/bahan/estimasi (`e035ac0`, `8785bd5`) | **NEW BETTER** | Sedang | Pertahankan fitur `Idola-One` | **P1** |
| `FP-15` | **Printing** | **Cetak Bluetooth Thermal 58/80 mm ESC/POS** | **`print_bluetooth_thermal`, auto-reconnect, logo `GS v 0`, Label 2×2 `GS ! 17`, `_busy` lock** | **`window.print()` CSS (`1.5em` label), tanpa Bluetooth/ESC/POS** | **REGRESSION / MISSING** | **Kritis (Blocker)** | Implementasi `TASK-P0-04` (`escpos.ts` + RawBT/Wrapper + uji fisik) | **P0** |
| `FP-16` | Attendance | Absensi Selfie & Shift | 2 baris/hari + bucket `attendance-photos`, limit 300 | 1 baris/hari + Lupa Absen terstruktur, tapi foto di `localStorage` | **REDESIGN** | Tinggi | Eksekusi `TASK-P1-01` (storage VPS + retensi 90 hari) | **P1** |
| `FP-17` | Inventory | Stok Bahan & Pembelian | RPC atomik `FOR UPDATE` + auto kas | Master + mutasi + batal beli balik kas, tanpa kategori/opname | **REDESIGN** | Tinggi | Eksekusi `TASK-P1-02` (kategori, opname, waste, `FOR UPDATE`) | **P1** |
| `FP-18` | Payroll | Gaji Mingguan & Insentif Sepatu/Helm/Tas | `payroll_payments` + `order_item_incentives` | `PayrollPage.tsx` + `OrderIncentives.tsx` + batal balik kas | **PARITY** | Tinggi | Sambungkan ke PostgreSQL + info rekap absensi | **P1** |
| `FP-19` | Requests | Pusat Pengajuan Karyawan | `employee_requests` + trigger kas & notif | Form terstruktur per jenis + Lupa Absen + filter mobile (`21bf297`) | **NEW BETTER** | Sedang | Pertahankan UX `Idola-One` di atas API | **P1** |
| `FP-20` | B2B Projects | Proyek Laundry Besar | `laundry_projects`, `batches`, `payments` | `ProjectsPage.tsx` + validasi tarif/batch + hapus atomik | **PARITY** | Sedang | Sambungkan ke tabel SQL | **P2** |
| `FP-21` | POS | POS Minuman Multi-Usaha | `pos_products`, `pos_sales`, `business_daily_operations` | `PosHomePage`, `PosCashierPage`, `PosProductsPage` | **PARITY** *(UI)* | Sedang | Sambungkan ke tabel `pos_*` | **P1** |
| `FP-22` | Notifications | Notifikasi In-App, Realtime & Push | Trigger DB + Supabase Realtime + FCM | In-app client-only (`notifications.ts`) | **PARTIAL** | Sedang | Tambahkan SSE + Web Push VAPID (`TASK-P2-01`) | **P2** |
| `FP-23` | Backup & Audit | Audit Log & Backup/Restore UI | `audit_logs` DB (read-only), tanpa Backup UI | `AuditPage.tsx` + `BackupPage.tsx` (JSON & CSV) | **NEW FEATURE / NEW BETTER** | Tinggi | Gabungkan UI dengan `pg_dump` + off-site backup (`TASK-P0-05`) | **P1** |
