# Development 1 — Baseline Feature Snapshot (Immutable)

> [!IMPORTANT]
> Dokumen ini adalah **snapshot baseline awal Development 1** yang direkam **sebelum perubahan source code apa pun** dilakukan pada `src/`. Sesuai ketentuan Section 7.4 Master Development Prompt, dokumen ini bersifat **immutable** dan **tidak ditimpa** oleh hasil akhir Development 1.

---

## 1. Identitas Baseline & Git Safety Check

| Item | Nilai Aktual |
|---|---|
| **Primary Repository** | `dandirayo/Idola-One` (`/data/data/com.termux/files/home/github/Idola-One`) |
| **Legacy Reference (Read-Only)** | `dandirayo/LaundryApp` (`/data/data/com.termux/files/home/github/LaundryApp`, commit `75bbb45`, clean working tree) |
| **Current Branch** | `main` |
| **Baseline HEAD Commit** | `b1b6984910c8067994116bdabe4915c65ee4ab10` |
| **Baseline Recorded Date** | 2026-12-22 |
| **Working Tree State Sebelum Dev 1** | 38 entri uncommitted/untracked — **100% berada di dalam `docs/`** (hasil konsolidasi dokumentasi Stage 3–9 yang belum di-commit sesuai aturan larangan commit otomatis) |
| **Branching Decision (Section 7.1)** | Tetap di `main` tanpa `git stash`/`reset`/`checkout` paksa agar perubahan dokumentasi Stage 3–9 yang belum di-commit tidak hilang atau tertimpa |

---

## 2. Environment & Safety Check

| Pemeriksaan | Hasil |
|---|---|
| **Database Connection** | Tidak ada koneksi DB backend/produksi (aplikasi masih frontend SPA dengan in-memory store + `localStorage` key `idola-one:data:v1`, `STORAGE_VERSION = 2`) |
| **`.env` / Secret Files** | Tidak ada file `.env*` di repository |
| **Lifecycle Scripts (`package.json`)** | Hanya `dev`, `build` (`tsc -b && vite build`), `preview`, `lint` (`oxlint`), `test` (`vitest run`). **Nihil** `postinstall`, migration, seed otomatis, atau deploy otomatis |
| **Production / VPS Access** | **Tidak dihubungi** sama sekali selama Development 1 |
| **External Notifications / Printer** | **Tidak dijalankan** (hanya uji terisolasi berbasis data sintetis) |
| **Runtime Environment** | Termux Android ARM64 (`node v26.15.0`, `npm 12.2.3`). Karena `~/github` berada di shared storage `/storage/emulated/0` (FUSE, tidak mendukung symlink `node_modules/.bin`), eksekusi `npm ci --ignore-scripts`, `vitest`, `oxlint`, dan `vite build` dijalankan di direktori scratch terisolasi pada native ext4 (`<appDataDir>/brain/.../scratch/idola-verify`) menggunakan salinan persis `package.json`, `package-lock.json`, `tsconfig*.json`, `vite.config.ts`, `index.html`, `public/`, dan `src/` |

---

## 3. Baseline Build, Lint, Type-Check & Test Status

| Check | Command (Isolated Native ext4) | Status Baseline | Hasil Aktual |
|---|---|---|---|
| **Unit & Store Tests** | `node ./node_modules/vitest/vitest.mjs run` | **PASS** | **28 test files passed (28/28), 280 tests passed (280/280)** dalam 7,53s |
| **Lint (`oxlint`)** | `node ./node_modules/oxlint/bin/oxlint src` | **PASS** | **0 warnings, 0 errors** pada 117 file (96 rules, 26ms) |
| **Production Bundle (`vite build`)** | `node ./node_modules/vite/bin/vite.js build` | **PASS (with 1 existing warning)** | `dist/index.html` 0,90 kB, `dist/assets/index-*.css` 41,67 kB, `dist/assets/index-*.js` 640,23 kB (gzip 179,61 kB); 1 existing Vite warning chunk > 500 kB |
| **TypeScript (`tsc -b`)** | `node ./node_modules/typescript/bin/tsc -b` | **BLOCKED (Platform Limitation)** | `typescript@7.0.2` (native `tsgo`) melempar `Unable to resolve @typescript/typescript-android-arm64` di Termux Android ARM64; tidak ada paket biner android-arm64 dari upstream npm |

---

## 4. Modul Existing & Kontrak Data yang Dilindungi

### 4.1 Modul Inti (In-Scope Development 1)

| Modul | File Utama | Kontrak & Perilaku Existing yang Wajib Dipertahankan |
|---|---|---|
| **Auth & Access** | `src/lib/auth.tsx`, `src/lib/access.ts` | 2 role (`owner`, `employee`), multi-business (`laundry`, `beverage`), session persistence via `localStorage`, tidak memperluas hak akses |
| **Customer Management** | `src/data/store.ts`, `src/data/admin.ts`, `src/pages/CustomersPage.tsx`, `src/pages/CustomerDetailPage.tsx` | Normalisasi nomor HP (`normalizePhone`), cegah duplikat lintas format (`+62`/`08`), soft-delete (`setCustomerActive`), guard hapus jika punya pesanan/proyek (`customerUsage`), snapshot `customerName`/`customerPhone` di order |
| **Service & Pricing** | `src/data/store.ts`, `src/data/seed-services.ts`, `src/lib/orders.ts` | Katalog layanan asli, pembulatan ke atas kelipatan Rp1.000 (`orderTotal`), `MIN_KG = 3` (kecuali `skipMinKg = true`), snapshot harga ke `OrderItem.price` agar ubah harga master tidak mengubah nota historis |
| **Laundry Order Management** | `src/data/store.ts`, `src/lib/orders.ts`, `src/pages/OrderNewPage.tsx`, `src/pages/OrderDetailPage.tsx` | Format nomor nota `IDL-YYYYMMDD-NNNN` (tanggal lokal, unik monotonic), campuran kiloan & satuan, `updateOrderKiloLines` (Owner), `updateOrderInfo` (Owner), `deleteOrder` (Owner + alasan + trash + balik kas) |
| **Laundry Workflow & Status** | `src/lib/orders.ts`, `src/data/store.ts` | 5 status (`received` → `processing` → `ready` → `picked_up`, serta `cancelled` dari `received`/`processing`), transisi terkontrol (`nextStatuses`), status bayar terpisah (`unpaid`/`partial`/`paid`), insentif dicatat saat `ready` |
| **Payment & Receivables** | `src/data/store.ts`, `src/data/admin.ts`, `src/lib/orders.ts` | DP saat buat pesanan, cicilan/pelunasan via `addPayment`, `correctPayment` (Owner + audit), `cancelPayment` (Owner + alasan + balik kas), metode `cash`/`transfer`/`qris` |
| **Cash Management** | `src/data/store.ts`, `src/lib/finance.ts`, `src/pages/CashbookPage.tsx` | Satu sumber kebenaran `state.cash`, `OPENING_CATEGORY = 'Saldo Awal'` dipisah dari pendapatan (`summarize`), `balance(cash)` menghitung saldo akhir sepanjang waktu, kas manual & pengeluaran otomatis tercatat ke `state.cash` dan audit |
| **Persistence & Backup** | `src/data/persist.ts`, `src/data/backup.ts`, `src/data/trash.ts` | Key `idola-one:data:v1`, `STORAGE_VERSION = 2`, backup/restore JSON, Trash/Undo aman, ekspor CSV tahan formula injection |
| **Dashboard & Reporting** | `src/lib/dashboard.ts`, `src/lib/reports.ts`, `src/pages/DashboardPage.tsx`, `src/pages/ReportsPage.tsx` | `computeKpis`, `weeklyOrderCounts`, `weekOverWeekChange`, `orderReport`, `cashReport`, `paymentReport`, pemisahan tanggal order vs tanggal bayar |

### 4.2 Protected Functionality (DO NOT BREAK — Out of Scope Redesign)

- **Printing (`src/lib/receipt.ts`, `src/components/PrintDialog.tsx`)**: Format nota 58mm/80mm, Nota Pelanggan, Label, Tanda Terima Pengambilan, auto-print toggle `idola-one:auto-print`, cetak ulang tanpa mutasi kas. (Redesign/Bluetooth di **Development 2**.)
- **Absensi & Inventory (`src/data/attendance.ts`, `src/data/store.ts` stock ops)**: Tetap berjalan utuh tanpa redesign. (Redesign di **Development 3**.)
- **Modul Lain**: POS Minuman (`src/data/pos.ts`), Proyek B2B (`src/data/projects.ts`), Payroll & Insentif (`src/data/payroll.ts`), Pengajuan & Approval (`src/data/store.ts`), Google Contacts Sync (`src/lib/contact-sync.ts`, `src/lib/google-contacts.ts`), Poin Pelanggan (`src/lib/points.ts`), Notifikasi, Sampah (`src/data/trash.ts`).

---

## 5. Existing Known Issues & Verified Baseline Defects (Target Development 1)

Masalah berikut **sudah ada di baseline commit `b1b6984`** (terverifikasi dari pembacaan source code sebelum perubahan apa pun):

1. **`DEV1-01` / `TD-03` (`src/lib/access.ts:40,51`)**: `canOpen('/requests/new', 'owner', 'laundry')` mengembalikan `true` karena prefix `'/requests'` diizinkan untuk `owner:laundry` sementara `'/requests/new'` belum masuk daftar `employeeOnly`.
2. **`DEV1-04` / `DEV1-02` (`src/data/store.ts:700-752`)**: `createOrder()` tidak menolak pelanggan nonaktif (`!customer.active`), tidak memvalidasi `qty`/`price`/satuan per item di level store, tidak memvalidasi `initialPayment.amount` harus bilangan bulat (integer), dan belum memiliki proteksi `idempotencyKey` untuk mencegah duplikasi order akibat klik ganda/retry.
3. **`DEV1-04` (`src/pages/OrderNewPage.tsx:213-228`)**: Form `submit()` pesanan baru belum memiliki guard anti-double-submit (`submitting` state/ref + `idempotencyKey`).
4. **`DEV1-06` (`src/data/store.ts:981-995`) — CRITICAL**: `addPayment(id, amount, method)` tidak menolak `order.status === 'cancelled'` (memungkinkan input pembayaran & kas masuk ke pesanan batal) dan tidak memvalidasi `Number.isFinite(amount) && Number.isInteger(amount)` sehingga nilai `NaN` lolos pengecekan `<= 0` dan `> remaining` lalu merusak `order.paid` serta saldo kas menjadi `NaN`. `correctPayment` juga belum menolak nilai rupiah desimal.
5. **`DEV1-06` (`src/pages/OrderDetailPage.tsx:85-106`)**: `submitPayment` belum memiliki guard anti-double-submit, dan `changeStatus` belum menangkap/menampilkan error `setOrderStatus` maupun memberi peringatan khusus saat membatalkan pesanan yang sudah memiliki pembayaran.
6. **`DEV1-08` (`src/data/persist.ts:16-34`)**: `hydrateState` menolak `version === 1` sehingga data historis versi 1 dibuang ke `seed`, dan belum melakukan normalisasi defensif non-destruktif terhadap record historis dengan field opsional `null`/`undefined` (`payments`, `items`, `note`, `skipMinKg`, `active`, `category`).
7. **`DEV1-09` (`src/lib/dashboard.ts:27,56`)**: `ordersToday` dan `weeklyOrderCounts` di Dashboard ikut menghitung pesanan `cancelled`, tidak konsisten dengan `orderReport` (`src/lib/reports.ts:60`) yang mengecualikan pesanan `cancelled`.

---

## 6. Verification Limitations (Baseline)

1. **`tsc -b` tidak dapat dijalankan di Termux Android ARM64** karena `typescript@7.0.2` memerlukan biner native `@typescript/typescript-android-arm64` yang tidak tersedia. Validasi kompilasi dilakukan lewat `vitest run` + `oxlint src` + `vite build` (Rolldown/Vite 8) + inspeksi statis ketat.
2. **Belum ada backend/database produksi** di repository ini (seluruh data masih client-side `localStorage`). Pengujian konkurensi multi-pengguna server (`REG-033`), session expiry server (`REG-030`), dan transaksi DB atomic belum dapat dijalankan di Development 1 dan dicatat jujur sebagai `BLOCKED` / `NOT APPLICABLE`.
3. **Tidak ada browser E2E headless atau printer Bluetooth fisik** yang dijalankan di Termux; verifikasi UI/cetak dicatat terpisah sebagai *Unit/Integration Test* vs *Static Inspection* vs *Physical Device Test (NOT RUN)*.
