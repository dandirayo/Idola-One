---
title: Decision Log (Confirmed & Approved Owner Decisions) — Idola One
document_id: DOC-DEC-001
version: 2.0.0
status: Owner Approved
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./README.md
  - ./MASTER_DEVELOPMENT_PLAN.md
  - ./04-architecture/decisions/README.md
  - ./development/development-1/pending-decisions.md
  - ./development/development-3/pending-decisions.md
---

# Decision Log — Idola One

Pusat pencatatan seluruh keputusan arsitektur, bisnis, keamanan, dan operasional Idola One. Seluruh histori keputusan dipertahankan secara kronologis tanpa penghapusan.

---

## 1. Keputusan Awal yang Dikonfirmasi Owner (`OWNER CONFIRMED`)

| ID | Tanggal | Topik | Keputusan Final | Dampak |
|---|---|---|---|---|
| `CONF-01` | 2026-11-16 | Penyatuan Aplikasi | Satu aplikasi web responsif (`Idola-One`) untuk seluruh peran (Owner, Karyawan Laundry, Kasir POS), menggantikan APK Flutter dan `admin_dashboard_web`. | Arsitektur single codebase (`ADR-001`). |
| `CONF-02` | 2026-11-16 / 2026-12-22 | Self-Hosted Tanpa Langganan Eksternal | Tidak menggunakan Supabase Cloud atau layanan SaaS berbayar; seluruh sistem dijalankan mandiri di VPS pribadi **`dandi-vps`** (`2 vCPU, 4 GB RAM, 60 GB disk`). | Backend & PostgreSQL di-host sendiri (`ADR-002`). |
| `CONF-03` | 2026-12-22 | Domain Produksi | Domain resmi **`idola-one.my.id`** dikhususkan untuk **Idola One** (`https://idola-one.my.id`, Caddy Auto-HTTPS); project lain dinonaktifkan sementara di VPS agar fokus penuh pada Idola One. | Infrastruktur & CORS/OAuth origins. |
| `CONF-04` | 2026-12-22 | Baseline Operasional | Perilaku operasional **`LaundryApp`** (terutama printer Bluetooth ESC/POS, ukuran/format nota, alur penerimaan/pengerjaan/pembayaran) ditetapkan sebagai **OWNER-CONFIRMED OPERATIONAL BASELINE**. | Target paritas & Golden Receipt Reference. |
| `CONF-05` | 2026-12-22 | Pengecualian Redesign | Modul **Absensi Karyawan** dan **Stock & Inventory Management** diperbolehkan untuk dirancang ulang dan disempurnakan, tidak wajib menyalin implementasi lama. | Blueprint di `18-roadmap/attendance-and-inventory-redesign.md`. |
| `CONF-06` | 2026-12-22 | Prioritas Dokumentasi | Dokumentasi harus selesai dan matang terlebih dahulu (Stage 3–9, hanya di dalam `docs/`) sebelum masuk ke tahap implementasi kode. | Scope kontrol ketat `DOCUMENTATION ONLY`. |

---

## 2. Keputusan yang Disetujui Owner pada 2026-12-22 (`OWNER APPROVED` — Sesuai Rekomendasi)

Seluruh item di bawah ini resmi disetujui Owner pada **2026-12-22** mengikuti rekomendasi teknis & operasional yang diajukan:

| ID | Prioritas | Kategori | Keputusan Final yang Disetujui | Status |
|---|---|---|---|---|
| `DEC-001` | **P0** | Business Rule (`BL-03`) | **Minimum 3 kg Kiloan (Opsi B)**: Pertahankan `MIN_KG = 3` default dengan toggle `skipMinKg` agar berat asli tetap tercatat transparan di nota. | **APPROVED** |
| `DEC-002` | **P0** | Printing (`H.4`) | **Strategi Printer Bluetooth**: Tahap 1 pakai **RawBT Thermal** (`rawbt:base64,...`) untuk printer Bluetooth Classic toko + uji fisik; Tahap 2 **Thin Android Wrapper** (via `IdolaPrinterBridge`) bila butuh 1 ikon native. | **APPROVED** |
| `DEC-003` | **P0** | Security / Governance | **Visibilitas Repo GitHub**: Ubah repo `dandirayo/Idola-One` ke **Private** sebelum masuk fase backend/migrasi data nyata. | **APPROVED** |
| `DEC-004` | **P0** | Security Docs | **Referensi Keamanan**: Gunakan `LaundryApp/Knowledge Core/deployment/` + dokumentasi `docs/09-security/` sebagai SSOT resmi. | **APPROVED** |
| `DEC-005` | **P1** | Attendance Redesign | **Parameter Absensi**: Toleransi terlambat **`10 menit`**, retensi foto selfie **`90 hari`** (metadata kehadiran permanen, hapus foto lama saat backend VPS aktif), tampilan telat bersifat informatif (**tanpa potong gaji otomatis**). | **APPROVED** |
| `DEC-006` | **P1** | Inventory Redesign | **Parameter Inventory**: Stock Opname berkala (bulanan/sesuai kebutuhan Owner) + field supplier opsional pada pembelian stok. | **APPROVED** |
| `DEC-007` | **P1** | Admin CRUD | **4 Aturan Hapus/Batal Owner**: Setujui keempat aturan aktual `admin.ts` & `trash.ts` (hapus pesanan lunas/diambil wajib alasan + Audit, insentif sudah dibayar tetap, tidak ada peran Super Admin terpisah, Sampah + Audit cukup tanpa undo cepat). | **APPROVED** |
| `DEC-008` | **P1** | Migration & Backup | **Migrasi & Off-Site Backup**: Dry-run ekspor Supabase setelah Backend Phase B lulus uji otomatis; off-site backup terenkripsi ke Google Drive (`rclone`). | **APPROVED** |
| `DEC-009` | **P2** | Product / UX | **Label & Kembalian**: Pertahankan label **`Siap Diambil`** + sediakan kalkulator uang kembalian tunai opsional di UI (tanpa mengubah nominal kas/akuntansi) + tanpa fitur diskon di v1. | **APPROVED** |
| `DEC-010` | **P2** | Root Files | **Pembaruan Root Docs**: Disetujui untuk memperbarui `README.md` root (menunjuk `docs/README.md`) serta menambahkan `SECURITY.md` dan `AGENTS.md` di root saat eksekusi tahap berikutnya. | **APPROVED** |
| `DEC-012` | **P1** | Order Cancellation | **Pembatalan Pesanan Ber-DP**: Pertahankan transparansi peringatan konfirmasi UI saat status diubah ke `cancelled`, sementara pembalikan kas penuh tetap melalui mekanisme Owner beraudit (`cancelPayment` / `deleteOrder`). | **APPROVED** |
| `DEC-301` | **P1** | Attendance (Dev 3) | **GPS Wajib**: **OFF (Tidak wajib)** — menghindari error GPS di dalam ruangan. | **APPROVED** |
| `DEC-302` | **P1** | Attendance (Dev 3) | **Foto Selfie**: **Tetap wajib** (`<= 150 KB` kompresi + retensi 90 hari saat backend VPS siap). | **APPROVED** |
| `DEC-303` | **P1** | Attendance (Dev 3) | **Toleransi Keterlambatan**: **Pertahankan `10 menit`** (`LATE_TOLERANCE_MIN = 10`). | **APPROVED** |
| `DEC-304` | **P2** | Attendance (Dev 3) | **Shift Lintas Tengah Malam**: **Dukungan opsional aktif** (`overnight: true`), default tetap Pagi (`08:00–16:00`) & Siang (`13:00–21:00`). | **APPROVED** |
| `DEC-305` | **P1** | Attendance (Dev 3) | **Absensi Offline**: **Izinkan antrean lokal `Pending` + review Owner** ketika backend tersedia. | **APPROVED** |
| `DEC-306` | **P1** | Governance (Dev 3) | **Approver Koreksi & Opname**: **Khusus Owner** (sesuai RBAC aktual `owner` vs `employee`). | **APPROVED** |
| `DEC-307` | **P1** | Inventory (Dev 3) | **Stok Negatif**: **Ditolak** (menjaga akurasi saldo; input Beli Stok/Opname terlebih dahulu bila fisik tersedia). | **APPROVED** |
| `DEC-308` | **P1** | Inventory (Dev 3) | **Automatic Stock Deduction**: **OFF untuk Laundry** (gunakan Manual `Pakai Stok` + Stock Opname berkala); BOM/resep opsional hanya untuk POS Minuman. | **APPROVED** |
| `DEC-309` | **P2** | Inventory (Dev 3) | **Approval Stock Opname**: **Owner langsung input & verifikasi** (1 langkah cepat + Audit). | **APPROVED** |
| `DEC-310` | **P2** | Inventory (Dev 3) | **Transfer Antar-Outlet**: **Ditunda (`DEFER`)** sampai ada cabang laundry kedua & backend PostgreSQL. | **APPROVED** |

---

## 3. Item Operasional yang Masih Membutuhkan Aksi Non-Keputusan

- **Uji Fisik Printer Bluetooth (Dev 2)**: Menunggu Owner menjalankan cetak berdampingan pada HP & printer fisik toko sesuai [`development/development-2/physical-printer-uat.md`](./development/development-2/physical-printer-uat.md).
- **Verifikasi `tsc -b` di Linux/CI**: Menunggu eksekusi di runner Linux x86_64 / GitHub Actions.
- **Persetujuan Git Commit / Push / Deploy & Mulai Tahap Berikutnya**: Menunggu instruksi eksplisit Owner.
