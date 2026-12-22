---
title: Financial Model & TCO — Idola One
document_id: DOC-BUS-006
version: 1.0.0
status: In Review
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./business-model-canvas.md
  - ./business-rules.md
  - ../10-infrastructure/infrastructure-overview.md
---

# Financial Model & Total Cost of Ownership — Idola One

> **Kebijakan Akurasi**: Dokumen ini **tidak mengarang nominal finansial usaha**. Seluruh formula disajikan terstruktur berdasarkan definisi modul keuangan aktual (`src/lib/finance.ts`, `src/lib/reports.ts`), beserta daftar data nyata yang perlu diisi oleh Owner secara privat.

---

## 1. Formula Keuangan Operasional Usaha

| Metrik | Formula Resmi (Selaras `src/lib/finance.ts` & `reports.ts`) | Sumber Data di Sistem |
|---|---|---|
| **Gross Revenue (Pendapatan Periode)** | `SUM(payments.amount) + SUM(laundry_project_payments.amount) + SUM(pos_sales.total)` *(tidak termasuk kategori `Saldo Awal`)* | `cash_transactions` (`direction = IN`, `category != 'Saldo Awal'`) |
| **Piutang (Accounts Receivable)** | `SUM(MAX(0, orders.total - orders.paid))` untuk pesanan non-`cancelled` + sisa tagihan proyek aktif | `orders`, `laundry_projects` |
| **COGS (Biaya Bahan Habis Pakai)** | `SUM(expenses.amount)` untuk kategori pembelian bahan cuci & kemasan (`inventory_movements` tipe `PURCHASE`) | `expenses` + `inventory_movements` |
| **Operational Expenses (OPEX)** | `SUM(expenses.amount)` kategori non-bahan (gaji mingguan, insentif, listrik, air, sewa, perlengkapan, kasbon dicairkan) | `expenses` + `payroll_payments` |
| **Gross Profit** | `Gross Revenue - COGS` | Laporan Laba Kotor (Owner) |
| **Net Profit (Laba Bersih)** | `Gross Revenue - COGS - OPEX` | `ReportsPage.tsx` |
| **Operating Cash Flow** | `Total Kas Masuk Operasional - Total Kas Keluar Operasional` | `summarize(entries)` (`src/lib/finance.ts`) |
| **Cash Balance (Saldo Kas)** | `Saldo Awal + SUM(All Cash IN) - SUM(All Cash OUT)` (per metode: `Tunai`, `Transfer`, `QRIS`) | `balance(entries)` (`src/lib/finance.ts`) |
| **Average Transaction Value (ATV)** | `Total Nominal Pesanan Non-Batal ÷ Jumlah Pesanan Non-Batal` | `ReportsPage.tsx` |
| **Estimasi Biaya Bahan per Kg** | `Total COGS Bahan Cuci Periode ÷ Total Kg Laundry Diproses Periode` *(estimasi agregat, bukan potong otomatis per nota)* | Redesign Inventory (`TO-BE`) |
| **Break Even Point (BEP)** | `Biaya Tetap Bulanan (Sewa + Gaji Tetap + Infra) ÷ Margin Kontribusi Rata-rata per Kg/Transaksi` | Evaluasi Owner |

---

## 2. Total Cost of Ownership (TCO) Infrastruktur Aplikasi (`Self-Hosted`)

Sesuai keputusan `CONF-02` (tanpa langganan Supabase/SaaS eksternal):

| Komponen Biaya IT | Model Biaya | Asumsi & Catatan | Status |
|---|---|---|---|
| **VPS `dandi-vps`** (2 vCPU, 4 GB RAM, 60 GB SSD, Helipod) | Sewa bulanan/tahunan VPS tunggal | `[NEEDS OWNER INPUT: nominal sewa aktual di pembukuan privat]` — menampung frontend, API, PostgreSQL, dan storage sekaligus | `OWNER CONFIRMED` |
| **Domain `idola-one.my.id`** | Perpanjangan tahunan `.my.id` | 1 domain utama + SSL Let's Encrypt **Rp 0 (gratis, auto-renew Caddy)** | `OWNER CONFIRMED` |
| **Database & Auth** | **Rp 0** | Self-hosted PostgreSQL 16 + Fastify Auth (`argon2`) | `PLANNED` |
| **Storage & Backup Lokal** | **Rp 0** | Disk 60 GB bawaan VPS (36 GB+ kosong) | `IMPLEMENTED` |
| **Off-Site Backup** | **Rp 0** (Google Drive / storage lokal owner) atau sesuai kuota | Rekomendasi `rclone` terenkripsi harian | `PROPOSED` |
| **Software Print Bridge** | **Rp 0** (RawBT Free atau Thin Android Wrapper internal) | Tidak ada biaya lisensi bulanan | `PROPOSED` |
| **Biaya Pemeliharaan** | Internal (waktu Owner/Developer) | Patch OS otomatis (`unattended-upgrades`) + cek rutin mingguan | `IMPLEMENTED` |

---

## 3. Daftar Data Keuangan yang Perlu Dilengkapi Owner (Privat — Jangan Commit ke Repo Publik)
1. Biaya tetap bulanan outlet (sewa, listrik, air, internet, total gaji pokok mingguan × 4).
2. Biaya sewa tahunan/bulanan VPS `dandi-vps` & domain `idola-one.my.id`.
3. Target omzet bulanan dan target margin bersih untuk pemantauan KPI di Dashboard Owner.
