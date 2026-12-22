---
title: Business Model Canvas — Idola One
document_id: DOC-BUS-002
version: 1.0.0
status: In Review
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./business-overview.md
  - ./financial-model.md
  - ./business-requirements.md
---

# Business Model Canvas — Idola One

Dokumen ini memisahkan secara tegas tiga perspektif agar tidak terjadi pencampuran asumsi: **(1) Model Bisnis Usaha Operasional (Idola Laundry & POS Minuman)**, **(2) Model Aplikasi Internal Idola One (`AS-IS` / `OWNER CONFIRMED`)**, dan **(3) Potensi Komersialisasi Masa Depan (`PROPOSED` — belum diputuskan)**.

---

## 1. Business Model Canvas — Usaha Operasional (Idola Laundry & Booth Minuman)

| Komponen BMC | Detail Operasional (`DOCUMENTED` / `IMPLEMENTED` pada katalog & alur) |
|---|---|
| **1. Customer Segments** | Pelanggan rumah tangga & individu sekitar outlet (kiloan & satuan: pakaian, bed cover, sepatu, helm, tas, karpet), pelanggan instansi/hotel/B2B (proyek borongan), serta konsumen walk-in booth minuman. |
| **2. Value Propositions** | Layanan laundry lengkap (161+ jenis layanan reguler/express/kilat), transparansi berat & harga dengan nota tercetak + notifikasi WhatsApp, sistem poin loyalitas pelanggan, dan pelayanan cepat. |
| **3. Channels** | Outlet fisik (walk-in kasir), WhatsApp (konfirmasi nota & pesan "siap diambil"), serta proyek B2B langsung. |
| **4. Customer Relationships** | Transaksi berulang berbasis nomor WhatsApp, riwayat pesanan tersimpan, pengingat pengambilan/piutang, dan program poin pelanggan (`src/lib/points.ts`). |
| **5. Revenue Streams** | Pendapatan jasa laundry kiloan (min. 3 kg), jasa laundry satuan (`pcs`/`pasang`/`set`/`m`/`m²`), pembayaran termin proyek B2B (`laundry_project_payments`), dan penjualan tunai/QRIS POS minuman (`pos_sales`). |
| **6. Key Resources** | Peralatan mesin cuci/pengering/setrika, bahan habis pakai (detergen, pewangi, plastik, kertas thermal), karyawan toko, printer thermal Bluetooth, dan aplikasi operasional Idola One. |
| **7. Key Activities** | Penerimaan & penimbangan cucian, pencucian–pengeringan–penyetrikaan–packing, serah terima & penagihan piutang, pembelian & kontrol stok bahan, manajemen shift & penggajian karyawan. |
| **8. Key Partnerships** | Supplier detergen/parfum/kemasan, penyedia layanan QRIS/bank transfer, penyedia VPS & domain (`Helipod` / `idola-one.my.id`). |
| **9. Cost Structure** | Biaya bahan habis pakai (COGS), gaji mingguan karyawan, insentif item khusus (sepatu/helm/tas), listrik/air/sewa ruko, serta biaya operasional VPS & domain. |

---

## 2. Business Model — Aplikasi Idola One (`OWNER CONFIRMED`: Internal Tool, Bukan SaaS)

> **Penegasan Penting**: Berdasarkan keputusan pemilik (`CONF-02`), aplikasi **Idola One saat ini adalah sistem internal milik sendiri** — **BUKAN produk berlangganan (SaaS)** dan **TIDAK menggunakan langganan cloud eksternal** seperti Supabase.

| Komponen | Model Aplikasi Internal (`AS-IS` / `TO-BE` v1) |
|---|---|
| **Pengguna Utama** | Owner (`dandirayo`) dan karyawan internal Idola Laundry & unit usaha terkait. |
| **Sumber Nilai** | Efisiensi operasional, akurasi kas & piutang, eliminasi kerja ganda 2 codebase, kontrol penuh atas data & server sendiri. |
| **Biaya Aplikasi** | Hanya biaya sewa 1 VPS (`dandi-vps`) + 1 domain (`idola-one.my.id`) + waktu pengembangan/pemeliharaan. Tidak ada biaya per-user atau biaya lisensi SaaS. |
| **Kepemilikan Data** | 100% dimiliki oleh Owner di PostgreSQL & disk storage pada VPS sendiri. |

---

## 3. Potensi Pengembangan Produk Komersial (`PROPOSED` — Di Luar Scope v1)

Apabila di masa depan Owner memutuskan menawarkan Idola One ke pemilik laundry lain (`[NEEDS OWNER CONFIRMATION]`):
- **Prasyarat Arsitektur**: Skema `shops` dan `businesses` yang sudah multi-tenant secara natural mendukung banyak outlet/toko, namun akan memerlukan isolasi tenant ketat, onboarding mandiri, billing, serta SLA dukungan.
- **Status Saat Ini**: **`NOT PLANNED` untuk v1**. Fokus penuh saat ini adalah mematangkan operasional internal Idola Laundry.
