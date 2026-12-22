# Development 1 — Mandatory Regression Test Specification (`REG-001` – `REG-040`)

Seluruh 40 skenario wajib Section 20 dipetakan di bawah ini menggunakan data sintetis terisolasi. Status membedakan secara jujur antara pengujian otomatis yang benar-benar dijalankan (`PASS`), pengujian statis/terbatas, dan skenario yang memang belum tersedia/diblokir infrastruktur (`BLOCKED` / `NOT APPLICABLE`).

| Test ID | Scenario | Kategori Uji | Implementasi / Referensi | Status Aktual | Catatan |
|---|---|---|---|---|---|
| `REG-001` | Login pengguna existing | Unit + Static | `src/data/dev1-regression.test.ts`, `src/lib/auth.tsx` | **PASS** (Client preview) | Auth preview + `accessibleBusinesses` terverifikasi; auth password server masuk Phase B (`REG-02`) |
| `REG-002` | Pembatasan akses berdasarkan role | Unit | `dev1-regression.test.ts`, `access.test.ts` | **PASS** | Termasuk perbaikan `TD-03`: Owner ditolak di `/requests/new`, Karyawan ditolak di `/requests/review`, `/cashbook`, `/settings` |
| `REG-003` | Pemilihan unit usaha | Unit | `dev1-regression.test.ts`, `access.test.ts` | **PASS** | Owner melihat semua usaha aktif; karyawan hanya keanggotaan aktif |
| `REG-004` | Mencari pelanggan lama | Unit | `dev1-regression.test.ts`, `search.test.ts` | **PASS** | Pencarian nama & nomor lintas format (`08...` / `+62...`) |
| `REG-005` | Menambah pelanggan baru | Unit | `dev1-regression.test.ts`, `store.test.ts` | **PASS** | Validasi nama/nomor, cegah duplikat lintas format, edit pertahankan ID, tolak hapus jika punya pesanan, tolak order baru bila nonaktif |
| `REG-006` | Order kiloan | Unit | `dev1-regression.test.ts`, `orders.test.ts` | **PASS** | Termasuk aturan `MIN_KG = 3` dan `skipMinKg = true` (sesuai implementasi existing; `DEC-001` masih pending) |
| `REG-007` | Order satuan | Unit | `dev1-regression.test.ts`, `orders.test.ts` | **PASS** | Satuan `pcs`/`pasang`/`set`, menolak qty desimal di store-level |
| `REG-008` | Order campuran | Unit | `dev1-regression.test.ts`, `orders.test.ts` | **PASS** | Gabungan `kg` + `pcs` dalam satu pesanan |
| `REG-009` | Berat desimal | Unit | `dev1-regression.test.ts`, `orders.test.ts` | **PASS** | `3,7 kg × Rp8.000 = Rp29.600 → Rp30.000`; menolak ketelitian di luar `0,1 kg` |
| `REG-010` | Pembulatan harga | Unit | `dev1-regression.test.ts`, `orders.test.ts` | **PASS** | Pembulatan ke atas kelipatan Rp1.000 (+ 20.000 uji acak di `orders.test.ts`) |
| `REG-011` | Diskon | N/A | — | **NOT APPLICABLE** | Fitur diskon tidak ada di `LaundryApp` maupun `Idola-One` (out of scope Dev 1) |
| `REG-012` | Multiple item | Unit | `dev1-regression.test.ts`, `orders.test.ts` | **PASS** | Multi layanan & multi satuan dalam satu pesanan |
| `REG-013` | Pembayaran DP | Unit (Mandatory) | `dev1-regression.test.ts` | **PASS** | Invoice Rp100.000, DP Rp30.000 → Sisa Rp70.000, kas masuk Rp30.000, status `partial` |
| `REG-014` | Pelunasan | Unit (Mandatory) | `dev1-regression.test.ts` | **PASS** | Pelunasan Rp70.000 → Sisa Rp0, tambahan kas Rp70.000, total penerimaan **Rp100.000 (bukan Rp130.000)** |
| `REG-015` | Pembayaran langsung lunas | Unit | `dev1-regression.test.ts`, `orders-store.test.ts` | **PASS** | `paid === total`, status `paid`, 1 baris kas masuk |
| `REG-016` | Pembayaran dengan kembalian | Unit (Guard) / N/A | `dev1-regression.test.ts` | **PASS (Overpay guard) / NOT APPLICABLE (Change calc)** | `addPayment` menolak nominal > sisa sehingga kembalian tidak mungkin tercatat sebagai pendapatan; kalkulator kembalian menunggu `DEC-009` |
| `REG-017` | Pencegahan duplicate submission | Unit + Static UI | `dev1-regression.test.ts`, `OrderNewPage.tsx`, `OrderDetailPage.tsx` | **PASS (Client-side)** | `idempotencyKey` pada `createOrder` & `addPayment` + `submitting` guard di UI; idempotensi multi-perangkat butuh backend (`Idempotency-Key`) |
| `REG-018` | Retry setelah koneksi terputus | Unit (Simulated) | `dev1-regression.test.ts` | **PASS (In-memory) / BLOCKED (Network/Server)** | Simulasi retry kunci sama mengembalikan transaksi pertama tanpa menggandakan kas; retry lintas jaringan butuh backend API |
| `REG-019` | Perubahan status laundry | Unit | `dev1-regression.test.ts`, `finance-domains.test.ts` | **PASS** | `received → processing → ready → picked_up`, tolak transisi ilegal, status pengerjaan terpisah dari status pembayaran |
| `REG-020` | Pembatalan transaksi | Unit | `dev1-regression.test.ts`, `admin.test.ts` | **PASS** | Pesanan `cancelled` menolak `addPayment` baru; `deleteOrder` membalik kas & mencatat audit; kebijakan refund DP via `setOrderStatus` dicatat di `DEC-012` |
| `REG-021` | Perhitungan piutang | Unit | `dev1-regression.test.ts`, `dashboard.test.ts`, `reports.test.ts` | **PASS** | Piutang mengecualikan `cancelled` dan tidak pernah negatif |
| `REG-022` | Konsistensi buku kas | Unit + Property | `dev1-regression.test.ts`, `admin.test.ts`, `trash.test.ts` | **PASS** | `Saldo Akhir = Saldo Awal + Masuk - Keluar`; 300 langkah uji properti acak lulus 100% |
| `REG-023` | Perubahan harga master | Unit | `dev1-regression.test.ts`, `store.test.ts` | **PASS** | `updateService` tidak mengubah harga/total nota lama |
| `REG-024` | Membuka transaksi historis | Unit | `dev1-regression.test.ts`, `store.test.ts` | **PASS** | Pelanggan & layanan yang dinonaktifkan tetap mempertahankan pesanan historis utuh |
| `REG-025` | Data lama dengan NULL | Unit | `dev1-regression.test.ts`, `persist.test.ts` | **PASS** | Migrasi `version === 1 → 2` dan normalisasi field opsional `null`/hilang tanpa mengubah ID atau nominal |
| `REG-026` | Pelaporan lintas bulan | Unit (Mandatory) | `dev1-regression.test.ts` | **PASS** | Order 30 Nov Rp100.000, DP 30 Nov Rp30.000, Pelunasan 1 Des Rp70.000 terpisah akurat antara nilai order vs penerimaan kas/payment per bulan |
| `REG-027` | Filter tanggal | Unit | `dev1-regression.test.ts`, `reports.test.ts`, `finance.test.ts` | **PASS** | Filter tanggal tidak memutasi data sumber |
| `REG-028` | Pemisahan data antar-usaha | Unit | `dev1-regression.test.ts`, `domains.test.ts` | **PASS** | Laundry vs POS Minuman terpisah di rute dan koleksi data (`businessId`) |
| `REG-029` | Refresh browser | Unit (Hydration) | `dev1-regression.test.ts`, `persist.test.ts` | **PASS** | `serializeState → hydrateState` round-trip mempertahankan order, pembayaran, dan kas persis |
| `REG-030` | Session expired | N/A / Blocked | `src/lib/auth.tsx` | **BLOCKED** | Belum ada backend session TTL/cookie (`HttpOnly`); dijadwalkan di Phase B (`TASK-P0-02`) |
| `REG-031` | Cetak ulang tanpa transaksi baru | Unit | `dev1-regression.test.ts`, `receipt.test.ts` | **PASS** | `buildDocument` murni read-only; 0 mutasi pada `orders` maupun `cash` |
| `REG-032` | Printer gagal setelah transaksi tersimpan | Unit + Physical | `dev1-regression.test.ts` | **PASS (Store atomicity) / NOT RUN (Physical printer)** | Transaksi tersimpan sebelum dialog cetak dibuka; uji fisik printer Bluetooth di Development 2 |
| `REG-033` | Dua pengguna memperbarui pesanan yang sama | Concurrency | — | **BLOCKED** | Arsitektur saat ini single-browser `localStorage`; row locking (`SELECT ... FOR UPDATE`) butuh backend PostgreSQL Phase B |
| `REG-034` | Kegagalan penyimpanan pembayaran | Unit | `dev1-regression.test.ts` | **PASS** | Input `NaN`, `Infinity`, desimal, 0, negatif, overpay, atau order `cancelled` ditolak atomik tanpa mengubah `paid` atau `cash` |
| `REG-035` | Kegagalan pencatatan kas | Unit | `dev1-regression.test.ts`, `finance-domains.test.ts` | **PASS** | Pengeluaran/kas manual invalid (`Saldo Awal`, deskripsi kosong, nominal `<= 0`) ditolak atomik |
| `REG-036` | Kompatibilitas template nota | Unit | `dev1-regression.test.ts`, `receipt.test.ts` | **PASS (Template) / NOT RUN (Physical)** | `buildDocument` 58mm & 80mm untuk `receipt`, `label`, `pickup` tetap utuh dan kompatibel |
| `REG-037` | Navigasi utama tetap tersedia | Unit | `dev1-regression.test.ts`, `access.test.ts` | **PASS** | `navFor` & `bottomNavFor` Owner & Karyawan lengkap dan konsisten |
| `REG-038` | Fungsi absensi existing tidak berubah | Unit | `dev1-regression.test.ts`, `domains.test.ts` | **PASS** | `checkIn`, `checkOut`, validasi selfie, dan `forgot_attendance` berjalan utuh |
| `REG-039` | Fungsi inventory existing tidak berubah | Unit | `dev1-regression.test.ts`, `inventory.test.ts` | **PASS** | `buyStock`, `consumeStock`, `adjustStock`, dan notifikasi stok menipis berjalan utuh |
| `REG-040` | Konsistensi dashboard dan laporan | Unit | `dev1-regression.test.ts`, `dashboard.test.ts`, `reports.test.ts` | **PASS** | `ordersToday`, `weeklyOrderCounts`, dan `unpaidTotal` kini selaras dengan `orderReport` (mengecualikan `cancelled`) |
