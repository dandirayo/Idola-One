# Read-Only Audit Query Register — Server Phase D3

Direktori ini berisi **17 script SQL audit 100% READ-ONLY** yang disesuaikan dengan skema aktual **35 tabel** pada repositori `LaundryApp/supabase/migrations/` (PostgreSQL 17.6 / kompatibel PostgreSQL 16+).

> **Kepatuhan Keamanan Wajib**:
> - Setiap file dibungkus `BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY; ... ROLLBACK;`
> - Setiap file membatasi eksekusi dengan `SET LOCAL statement_timeout = '15s';` dan `SET LOCAL lock_timeout = '2s';`
> - **ZERO PII**: tidak ada query yang mengambil nama pelanggan, nomor HP, alamat, email, password hash, token, isi foto, atau lokasi GPS.
> - **Anti-Double-Counting**: seluruh rekonsiliasi finansial mengagregasi `order_items` dan `payments` di level `order_id` via CTE sebelum `LEFT JOIN` ke `orders`.
> - **Tidak ada credential yang di-hardcode** di dalam script.

## Daftar Query (`D3-Q01` – `D3-Q17`)

| Query ID | File | Fungsi | Tabel Utama | Agregasi | Risiko Beban | Status Pengujian |
|---|---|---|---|---|---|---|
| `D3-Q01` | `01_database_inventory.sql` | Identitas DB, versi PG, timezone, encoding, ukuran DB, ekstensi | `pg_catalog`, `information_schema` | Metadata | Sangat Rendah | Static Safety PASS / Live Pending |
| `D3-Q02` | `02_schema_inventory.sql` | Daftar tabel, jumlah kolom, PK/FK/Unique/Check, index, trigger, RLS | `pg_catalog`, `information_schema` | Metadata | Sangat Rendah | Static Safety PASS / Live Pending |
| `D3-Q03` | `03_table_size_summary.sql` | Ukuran data, index, total size & estimasi baris per tabel | `pg_class`, `pg_namespace` | Metadata | Sangat Rendah | Static Safety PASS / Live Pending |
| `D3-Q04` | `04_business_outlet_summary.sql` | Jumlah outlet (`shops`), multi-usaha (`businesses`), konfigurasi & daily ops | `shops`, `businesses`, `shop_settings`, `business_daily_operations` | Agregat | Sangat Rendah | Static Safety PASS / Live Pending |
| `D3-Q05` | `05_employee_summary.sql` | Ringkasan `profiles`, `employees`, role, shift, pengajuan & payroll (tanpa credential) | `profiles`, `employees`, `business_members`, `weekly_shifts`, `employee_requests`, `payroll_payments` | Agregat | Sangat Rendah | Static Safety PASS / Live Pending |
| `D3-Q06` | `06_customer_summary.sql` | Total pelanggan, aktif/non-transaksi, piutang, poin & pelanggan B2B | `customers`, `orders`, `customer_point_*`, `laundry_projects` | CTE per `customer_id` | Rendah | Static Safety PASS / Live Pending |
| `D3-Q07` | `07_transaction_summary.sql` | Rekap transaksi per status & periode bulanan WIB, detail item, POS & B2B | `orders`, `order_items`, `pos_sales`, `pos_sale_items`, `laundry_project_batches` | Group By WIB | Rendah | Static Safety PASS / Live Pending |
| `D3-Q08` | `08_payment_summary.sql` | Pembayaran diterima per metode & bulan WIB (terpisah Laundry, B2B, POS) | `payments`, `laundry_project_payments`, `pos_sales` | Group By WIB | Rendah | Static Safety PASS / Live Pending |
| `D3-Q09` | `09_receivable_summary.sql` | Aging piutang & perbandingan `orders.paid_amount` vs `SUM(payments.amount)` | `orders`, `payments` | CTE per `order_id` | Rendah | Static Safety PASS / Live Pending |
| `D3-Q10` | `10_cash_ledger_summary.sql` | Perbandingan `cashbook_entries` vs `cash_transactions`, `expenses`, `cash_closings` | `cashbook_entries`, `cash_transactions`, `expenses`, `cash_closings` | Agregat | Rendah | Static Safety PASS / Live Pending |
| `D3-Q11` | `11_financial_reconciliation.sql` | Pemeriksaan anomali finansial `FIN-001` s.d. `FIN-007` tanpa fan-out join | `orders`, `order_items`, `payments`, `cashbook_entries`, `cash_transactions` | CTE per `order_id` | Rendah | Static Safety PASS / Live Pending |
| `D3-Q12` | `12_duplicate_data_check.sql` | Deteksi potensi duplikat (`DUP-001` s.d. `DUP-006`) dalam bentuk agregat | `customers`, `orders`, `pos_sales`, `employees`, `cashbook_entries`, `attendance_records` | Group By Having > 1 | Rendah | Static Safety PASS / Live Pending |
| `D3-Q13` | `13_referential_integrity_check.sql` | Cek orphan FK (`REF-001`–`REF-009`) & kelengkapan field (`CMP-001`–`CMP-003`) | 11 tabel inti operasional | Left Join Null | Rendah | Static Safety PASS / Live Pending |
| `D3-Q14` | `14_attendance_summary.sql` | Rekap absensi 2-baris (`CHECK_IN`/`CHECK_OUT`), sesi terbuka, telat, foto kosong, izin | `attendance_records`, `employee_requests` | CTE harian WIB | Rendah | Static Safety PASS / Live Pending |
| `D3-Q15` | `15_inventory_reconciliation.sql` | Master stok per satuan kompatibel, stok negatif, & cek selisih ledger per barang | `inventory_items`, `inventory_movements` | CTE per `item_id`, group by `unit` | Rendah | Static Safety PASS / Live Pending |
| `D3-Q16` | `16_storage_metadata_summary.sql` | Metadata bucket privat (`storage.objects`) & cross-check `photo_path` (tanpa unduh file) | `storage.buckets`, `storage.objects`, `attendance_records` | Metadata Agregat | Sangat Rendah | Static Safety PASS / Live Pending |
| `D3-Q17` | `17_migration_readiness_summary.sql` | Ringkasan exact row count & rentang tanggal historis lintas 30 tabel inti & arsip | 30 tabel `public.*` | Exact Count + Min/Max | Rendah | Static Safety PASS / Live Pending |

## Cara Menjalankan (Hanya Setelah Akses Read-Only Dikonfigurasi)

Jalankan di luar jam puncak operasional toko menggunakan role khusus **read-only**:

```bash
for f in migration/sql/d3/*.sql; do
  echo "=== Running $f ==="
  psql "$READONLY_DATABASE_URL" -v ON_ERROR_STOP=1 -f "$f"
done
```

> **Catatan Konsistensi Snapshot**: Setiap file dijalankan dalam transaksi `REPEATABLE READ READ ONLY` tersendiri sehingga konsisten di dalam satu file. Apabila transaksi operasional baru masuk di antara eksekusi file yang berbeda, catat timestamp `audit_snapshot_wib` dari `D3-Q01` sebagai referensi cutoff.
