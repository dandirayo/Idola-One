---
title: Business Process, User Journey, State & Data Flow Diagrams — Idola One
document_id: DOC-DIA-002
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ../01-business/business-process.md
  - ../01-business/business-rules.md
  - ../02-product/user-personas-and-journeys.md
---

# Business Process, User Journey, State & Data Flow Diagrams

## 1. Laundry Order Status State Diagram (`AS-IS` & `LEGACY` — `IMPLEMENTED`)
- **Tujuan**: Menunjukkan transisi status pengerjaan yang sah, terpisah mutlak dari status pembayaran (`BR-ORD-005`).
- **Referensi**: `src/lib/orders.ts` (`nextStatuses`), `LaundryApp` (`20260913034252_allow_unpaid_order_pickup.sql`).

```mermaid
stateDiagram-v2
    [*] --> received : Pesanan dibuat
    received --> processing : Mulai dikerjakan
    received --> cancelled : Dibatalkan
    processing --> ready : Selesai dikerjakan (Hak insentif aktif)
    processing --> cancelled : Dibatalkan
    ready --> picked_up : Diambil pelanggan (Boleh walau belum lunas)
    picked_up --> [*]
    cancelled --> [*]
```

*Catatan (`DEC-009`): Status `ready` berlabel `"Siap Diambil"` di `Idola-One` dan `"Selesai"` di `LaundryApp`.*

---

## 2. Business Process Flow — Penerimaan, Pembayaran & Cetak (`TO-BE`)
- **Tujuan**: Memisahkan penyimpanan transaksi di DB dari aksi cetak agar printer bermasalah tidak pernah menimbulkan pesanan ganda.

```mermaid
flowchart TD
    Start["Pelanggan serahkan cucian"] --> Cust["Pilih / Tambah Cepat Pelanggan"]
    Cust --> Items["Pilih Layanan Kiloan / Satuan / Custom"]
    Items --> Calc["Hitung Estimasi (Min 3 kg + Bulat Atas Rp1.000)"]
    Calc --> Pay["Pilih Bayar: Belum / DP / Lunas + Metode"]
    Pay --> Submit["POST /api/v1/orders (Idempotency-Key)"]
    Submit --> Saved{"Tersimpan di PostgreSQL?"}
    Saved -- "Tidak / Putus" --> Warn["Tampilkan Error + Minta Cek Daftar Pesanan"]
    Saved -- "Ya (Nomor Nota & Total Final)" --> PrintMenu["Pilihan Cetak (Terpisah dari Simpan)"]
    PrintMenu --> PrintNota["Cetak Nota Pelanggan (ESC/POS)"]
    PrintMenu --> PrintLabel["Cetak Label Cucian 2x2 (ESC/POS)"]
    PrintMenu --> SkipPrint["Lanjut ke Detail Pesanan"]
```

---

## 3. Data Flow Diagram — Arus Uang ke Buku Kas (`IMPLEMENTED` / `TO-BE`)
- **Tujuan**: Memastikan satu buku kas (`cash_transactions`) menjadi sumber kebenaran saldo dan tidak ada penghitungan ganda.

```mermaid
flowchart LR
    PayOrder["Pembayaran Pesanan (DP / Pelunasan)"] -->|"IN"| Cash[("cash_transactions")]
    PayProj["Pembayaran Proyek B2B"] -->|"IN"| Cash
    PosSale["Penjualan POS Minuman"] -->|"IN (terpisah business_id)"| Cash
    ManualIn["Kas Manual / Saldo Awal"] -->|"IN (Saldo Awal != Omzet)"| Cash

    InvBuy["Pembelian Stok Bahan"] --> Exp["expenses"]
    Payroll["Bayar Gaji & Insentif"] --> Exp
    ReqCash["Pencairan Pengajuan Kasbon"] --> Exp
    OpExp["Pengeluaran Operasional"] --> Exp
    Exp -->|"OUT"| Cash

    OwnerDel["Hapus / Batal Beralasan (Owner)"] -->|"Hapus baris kas terkait + Audit + Sampah"| Cash
    Cash --> Reports["Dashboard KPI, Laporan & Tutup Kas"]
```

---

## 4. User Journey — Login hingga Shell Kerja (`TO-BE`)

```mermaid
flowchart TD
    Open["Buka https://idola-one.my.id"] --> Check{"Sesi Cookie Valid?"}
    Check -- Tidak --> Login["Halaman Login (/sign-in)"]
    Login --> Auth{"Kredensial benar & is_active=true?"}
    Auth -- Tidak --> Login
    Auth -- Ya --> Biz{"Jumlah Usaha Aktif?"}
    Check -- Ya --> Biz
    Biz -- "1 Usaha" --> Shell{"Jenis Usaha & Peran"}
    Biz -- "> 1 Usaha" --> Select["Pilih Usaha (/businesses)"] --> Shell
    Shell -- "Owner + Laundry" --> S1["Shell Owner Laundry (18 menu)"]
    Shell -- "Employee + Laundry" --> S2["Shell Karyawan Laundry (10 menu)"]
    Shell -- "Owner / Employee + Beverage" --> S3["Shell POS Minuman (3 menu)"]
```
