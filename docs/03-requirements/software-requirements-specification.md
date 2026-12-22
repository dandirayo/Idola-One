---
title: Software Requirements Specification (SRS) — Idola One
document_id: DOC-REQ-001
version: 1.0.0
status: In Review
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./use-cases.md
  - ./requirements-traceability-matrix.md
  - ../02-product/product-requirements-document.md
  - ../09-security/security-architecture.md
---

# Software Requirements Specification (SRS) — Idola One

## 1. Functional Requirements (FR)

| FR ID | Modul | Deskripsi Kebutuhan Fungsional | Sumber / Status |
|---|---|---|---|
| `FR-AUTH-01` | Auth | Login username/email + password (`argon2`), sesi `HttpOnly` cookie, tolak akun nonaktif (`is_active=false`). | `TO-BE` (`PLANNED`) |
| `FR-AUTH-02` | Auth | Pemilihan unit usaha aktif otomatis dilewati jika pengguna hanya memiliki 1 akses usaha aktif. | `IMPLEMENTED` (`src/lib/access.ts`) |
| `FR-AUTH-03` | Auth | Penegakan RBAC berbasis `(role, shop_id, business_id)` di setiap endpoint API & kueri DB. | `TO-BE` (`PLANNED`) |
| `FR-ORD-01` | Orders | Buat pesanan kiloan (`kg`), satuan (`pcs`/`pasang`/`set`/`m`/`m²`), atau campuran; tambah cepat pelanggan & layanan custom + deteksi duplikat. | `IMPLEMENTED` (UI); `TO-BE` (API) |
| `FR-ORD-02` | Orders | Pembulatan otomatis ke atas kelipatan Rp1.000 dengan aritmatika integer (`BR-ORD-001`) + aturan minimum 3 kg (`DEC-001`). | `IMPLEMENTED` (`src/lib/orders.ts`) |
| `FR-ORD-03` | Orders | Ubah status pesanan mengikuti state machine (`received`→`processing`→`ready`→`picked_up` / `cancelled`) terpisah dari status bayar. | `IMPLEMENTED` (`nextStatuses`) |
| `FR-ORD-04` | Orders | Owner mengubah layanan kiloan pada pesanan `received`/`processing` dengan syarat total baru `>= paid`. | `IMPLEMENTED` (`KiloEditor.tsx`) |
| `FR-PAY-01` | Payments | Catat pembayaran DP/cicilan/lunas (`cash`/`transfer`/`qris`), cegah `paid > total`, cegah duplikat via `Idempotency-Key`. | `PARTIAL` (UI ada; Idempotency `TO-BE`) |
| `FR-PAY-02` | Payments | Koreksi pembayaran & hapus transaksi uang oleh Owner wajib alasan, membalik kas atomik, simpan Sampah & Audit immutable. | `IMPLEMENTED` (`admin.ts`, `trash.ts`) |
| `FR-CSH-01` | Cash | Buku kas terpadu (otomatis + kas manual + `Saldo Awal`), ringkasan per metode & periode, serta Tutup Kas Harian (`cash_closings`). | `PARTIAL` (tutup kas `TO-BE`) |
| `FR-PRT-01` | Printing | Menghasilkan layout & byte ESC/POS 58 mm (32 col) & 80 mm (48 col) untuk Nota, Label 2×2, Tanda Terima, dan Cetak Uji + kirim via jalur hybrid (RawBT / Thin Wrapper). | `GAP` (`TO-BE` P0) |
| `FR-CUS-01` | Customers | CRUD pelanggan, normalisasi WA `62...`, poin loyalitas, riwayat pesanan/piutang, dan sinkron Google Contacts opsional. | `IMPLEMENTED` (UI) |
| `FR-ATT-01` | Attendance | Redesign absensi: 1 record/shift, waktu server, selfie terkompresi di VPS, retensi foto 90 hari, lupa absen & koreksi owner. | `REDESIGN` (`TO-BE`) |
| `FR-INV-01` | Inventory | Redesign stok: kategori, satuan dasar/beli, mutasi `PURCHASE`/`USAGE`/`WASTE`/`OPNAME`/`REVERSAL`, lock `FOR UPDATE`, anti stok negatif. | `REDESIGN` (`TO-BE`) |
| `FR-HR-01` | HR/Payroll | Shift mingguan 24 jam, Pusat Pengajuan terstruktur, gaji mingguan & pembayaran insentif sepatu/helm/tas. | `IMPLEMENTED` (UI); `TO-BE` (API) |
| `FR-POS-01` | POS | Buka/tutup hari berjualan, kasir cepat, manajemen produk POS terisolasi per `business_id`. | `IMPLEMENTED` (UI); `TO-BE` (API) |
| `FR-PRJ-01` | Projects | Proyek B2B (target pcs, tarif `KG`/`PIECE`, batch harian, pembayaran termin). | `IMPLEMENTED` (UI); `TO-BE` (API) |
| `FR-RPT-01` | Reports | Laporan harian/mingguan/bulanan/custom, transaksi terbesar, laporan pembayaran karyawan ke WA owner, ekspor CSV & backup JSON/`pg_dump`. | `IMPLEMENTED` (UI); `TO-BE` (SQL) |

---

## 2. Non-Functional Requirements (NFR) — Target vs Terukur

| Kategori | Target Direkomendasikan (`PROPOSED` / `PLANNED`) | Kondisi Terukur Saat Ini (`AS-IS`) |
|---|---|---|
| **Performance** | Muat awal `< 2 dtk` di 4G; API p95 `< 300 ms`; simpan pesanan `< 1 dtk`. | `UNVERIFIED` di jaringan toko; build Vite `dist` ~640 KB JS (~180 KB gzip) — *diperoleh saat build VPS*. |
| **Availability** | Uptime VPS `>= 99%` pada jam operasional toko (07:00–21:00 WIB). | `https://idola-one.my.id` aktif di `dandi-vps`, belum ada SLA monitoring historis (`UNVERIFIED`). |
| **Reliability** | 0 transaksi/pembayaran ganda (`Idempotency-Key`), 0 selisih saldo kas (`ACID` PostgreSQL). | Keseimbangan kas lolos uji properti 300 langkah acak di Vitest (`admin.test.ts`, `trash.test.ts`). |
| **Scalability** | Mendukung 1–5 outlet/unit usaha, 20 karyawan konkuren, > 100.000 baris transaksi pada 1 VPS 2 vCPU / 4 GB RAM. | VPS `dandi-vps` saat ini memakai 881 MiB / 3.6 GiB RAM (2.7 GiB tersedia, 36 GiB disk bebas). |
| **Security** | HTTPS wajib (TLS 1.2/1.3), `argon2` hash, `HttpOnly`/`SameSite=Lax` cookie, RBAC server, zero secrets di repo. | HTTPS aktif via Caddy Let's Encrypt; Auth & RBAC server belum dibangun (`NOT READY`). |
| **Accessibility & Responsiveness** | 0 horizontal overflow di 375/768/1280 px, target sentuh minimal `36–48 px`, navigasi keyboard. | **Terukur**: 0 horizontal overflow di 87 foto (`audit/laporan-audit-1.md` & `laporan-audit-2.md`). |
| **Compatibility** | Chrome Android terbaru, Safari iOS terbaru, Chrome/Edge Desktop. | `UNVERIFIED` pada perangkat fisik iOS & kamera HP karyawan. |
| **Data Integrity & Recoverability** | `RPO <= 24 jam` (backup harian `pg_dump` + off-site), `RTO <= 2 jam`, 0 baris hilang saat migrasi. | Backup script VPS sudah teruji pada DB stack lain; untuk DB `Idola-One` berstatus `NOT RUN`. |
| **Observability** | Structured JSON logs (Fastify + Caddy), endpoint `/api/health`, alert disk `> 80%`. | Caddy journald aktif; backend API logging `PLANNED`. |

---

## 3. System Constraints
1. **Infrastruktur**: Seluruh komponen (Frontend, API, PostgreSQL, Storage) harus berjalan nyaman pada **1 VPS `dandi-vps` (2 vCPU, 4 GB RAM, 60 GB disk)** tanpa langganan layanan pihak ketiga.
2. **Hardware Toko**: Harus mendukung printer thermal **Bluetooth Classic** 58/80 mm yang sudah dimiliki outlet.
3. **Browser Limitation**: Web Bluetooth tidak mendukung Bluetooth Classic SPP; pengiriman raw ESC/POS memerlukan jalur hybrid (RawBT atau Thin Wrapper).
4. **Konektivitas**: Aplikasi harus menangani internet seluler toko yang sesekali putus secara aman tanpa duplikasi transaksi.
