---
title: Business Logic, Validation & Error Handling — Idola One
document_id: DOC-BE-002
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./backend-overview.md
  - ../01-business/business-rules.md
  - ../08-api/endpoint-and-error-spec.md
---

# Business Logic, Validation & Error Handling

## 1. Peta Logika Bisnis Aktual (`src/lib/*` & `src/data/*` — `IMPLEMENTED`)
Seluruh rumus bisnis inti sudah ditulis sebagai *pure functions* yang teruji oleh **28 suite Vitest** sehingga dapat dipakai ulang (*shared logic*) antara frontend dan backend Fastify TypeScript pada Phase B:

| File Sumber | Tanggung Jawab Logika | Test Terkait |
|---|---|---|
| `src/lib/orders.ts` | Aritmatika `toTenths`, `lineAmount`, `subtotal`, `orderTotal` (bulat atas Rp1.000), `MIN_KG = 3`, `nextStatuses`, `normalizePhone`, `serviceSpeed`, `readyPickupMessage` | `orders.test.ts` |
| `src/lib/finance.ts` | Rentang periode (`today`/`yesterday`/`week` Senin–Minggu/`month`), `OPENING_CATEGORY`, `summarize` (kecualikan Saldo Awal), `balance` | `finance.test.ts` |
| `src/lib/payroll.ts` | Validasi insentif (`isValidIncentive`), agregasi gaji mingguan & hak insentif | `payroll.test.ts` |
| `src/lib/points.ts` | Kalkulasi saldo & riwayat poin pelanggan | `points.test.ts` |
| `src/lib/pos.ts` | Keranjang kasir minuman, subtotal & ringkasan harian POS | `pos.test.ts` |
| `src/lib/projects.ts` | Progres pcs/kg proyek B2B & kalkulasi tagihan berbasis `KG`/`PIECE` | `projects.test.ts` |
| `src/lib/shifts.ts` | Validasi slot shift 24 jam, `lateMinutes`, `weekdayIndex` (Senin = 0) | `shifts.test.ts` |
| `src/lib/requests.ts` | Tipe pengajuan (`isMoneyRequest`), label, status workflow | `requests.test.ts` |
| `src/lib/receipt.ts` | Pemecahan baris `wrap`, `padLine`, generator Nota, Label, Tanda Terima, Cetak Uji | `receipt.test.ts` |
| `src/lib/access.ts` | Filter `accessibleBusinesses`, `canOpen(path, role, kind)`, menu `navFor` | `access.test.ts` |
| `src/data/admin.ts` & `trash.ts` | Koreksi pembayaran, hapus beralasan, pembalikan kas, `applyWithTrash`, validasi restore | `admin.test.ts`, `trash.test.ts`, `correction.test.ts` |

## 2. Strategi Validasi Berlapis (`AS-IS` & `TO-BE`)
1. **Validasi Input (`Zod` di Backend `TO-BE` + guard TS di Frontend)**:
   - Berat/qty `> 0`; satuan non-desimal (`pcs`/`pasang`/`set`) wajib integer; nominal uang integer `>= 0`; nomor WA minimal 9 digit; `paid <= total`; tanggal pembayaran/koreksi `<= now()`; foto selfie wajib `image/jpeg` atau `image/webp` dengan batas ukuran ketat (`<= 300 KB` setelah kompresi di `TO-BE`).
2. **Validasi Transaksi & Concurrency (`TO-BE` di PostgreSQL)**:
   - Seluruh operasi mutasi uang/stok berjalan dalam transaksi `BEGIN ... COMMIT`.
   - Mutasi stok memakai `SELECT ... FOR UPDATE` (mengikuti pola `LaundryApp` `20261022170717`) sehingga 2 karyawan tidak bisa membuat stok negatif bersamaan.
   - Endpoint buat pesanan & catat pembayaran mewajibkan header `Idempotency-Key` (UUID dari frontend) untuk mencegah transaksi/pembayaran ganda saat koneksi putus.

## 3. Penanganan Error Terstandar (`TO-BE`)
- Backend mengembalikan format JSON seragam (`code`, `message` berbahasa Indonesia yang ramah kasir, `details?`, `requestId`) dan **tidak pernah** membocorkan stack trace SQL atau nama tabel internal ke client produksi.
- Pesan error jaringan saat menyimpan transaksi **dilarang** dianggap berhasil — UI wajib mengarahkan kasir memeriksa daftar pesanan sebelum menekan simpan ulang.
