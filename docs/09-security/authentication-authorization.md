---
title: Authentication, Authorization & RBAC Permission Matrix — Idola One
document_id: DOC-SEC-003
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./security-architecture.md
  - ../05-frontend/frontend-overview.md
  - ../08-api/endpoint-and-error-spec.md
---

# Authentication, Authorization & RBAC Matrix

## 1. Authentication Model (`AS-IS` vs `TO-BE`)
- **`AS-IS` (`src/lib/auth.tsx`)**: Mode pratinjau tanpa password. Pemilihan akun disimpan di `localStorage` (`idola.preview.session`). Bypass URL `?as=owner|em1...` terkunci ketat hanya saat `import.meta.env.DEV === true` (nonaktif pada build produksi). **Tidak boleh dipakai untuk data produksi.**
- **`TO-BE` (Phase B)**:
  - **Password Hashing**: `argon2id` (memory-hard), minimal panjang password 8 karakter untuk karyawan dan 12 karakter untuk Owner.
  - **Session Management**: Session token acak 256-bit (disimpan sebagai SHA-256 hash di tabel `sessions` PostgreSQL), dikirim melalui cookie `HttpOnly; Secure; SameSite=Lax`.
  - **Durasi Sesi**: Sesi panjang (mis. 30 hari sliding) pada perangkat toko agar kasir tidak berulang kali login, dengan kemampuan **Owner menonaktifkan akun (`is_active = false`) dan mencabut seluruh sesi aktif seketika**.
  - **Account Recovery**: Reset password karyawan dilakukan langsung oleh Owner dari menu `/employees` (tidak memerlukan SMTP eksternal berbayar); reset Owner via CLI terproteksi di server VPS.

---

## 2. Role-Based Access Control (RBAC) Permission Matrix

Sumber kebenaran UI saat ini: `src/lib/access.ts` (`Role = 'owner' | 'employee'`, `BusinessKind = 'laundry' | 'beverage'`). Peran `Admin` disatukan dengan `Owner` (`DEC-007`), dan tidak ada peran `Cashier` terpisah selain `Employee (Laundry)` dan `Employee (POS Minuman)`.

> **Catatan Penting**: Kolom *Penegakan Saat Ini* membedakan tegas antara **UI Only (`AS-IS`)** vs **Wajib Backend API (`TO-BE`)**.

| Module | Action | Owner (`laundry` & `beverage`) | Employee (`laundry`) | Employee (`beverage` / POS) | Enforcement Status |
|---|---|---|---|---|---|
| **Dashboard** | Lihat KPI & ringkasan usaha aktif | `Allowed` | `Allowed` (Beranda Karyawan) | `Allowed` (Ringkasan POS) | UI `IMPLEMENTED`; API `PLANNED` |
| **Orders** | Lihat daftar, buat, ubah status, terima bayar, cetak, WA | `Allowed` | `Allowed` | `Denied` | UI `IMPLEMENTED`; API `PLANNED` |
| **Orders** | Ubah layanan kiloan (`KiloEditor`), koreksi/batal bayar, hapus pesanan | `Allowed` | `Denied` | `Denied` | UI `IMPLEMENTED`; API `PLANNED` |
| **Customers** | Lihat, tambah cepat, edit pelanggan | `Allowed` | `Allowed` | `Denied` | UI `IMPLEMENTED`; API `PLANNED` |
| **Customers** | Nonaktifkan/hapus pelanggan & Google Contacts Sync | `Allowed` | `Denied` | `Denied` | UI `IMPLEMENTED`; API `PLANNED` |
| **Services** | Lihat katalog layanan & harga | `Allowed` | `Allowed` | `Denied` | UI `IMPLEMENTED`; API `PLANNED` |
| **Services** | Tambah/ubah/hapus layanan & kategori | `Allowed` | `Denied` | `Denied` | UI `IMPLEMENTED`; API `PLANNED` |
| **Inventory** | Catat pemakaian stok (`USAGE`) | `Allowed` | `Allowed` | `Denied` | UI `IMPLEMENTED`; API `PLANNED` |
| **Inventory** | Master barang, pembelian (`PURCHASE`), opname (`OPNAME`), batal beli | `Allowed` | `Denied` | `Denied` | UI `IMPLEMENTED`; API `PLANNED` |
| **Cashbook & Reports** | Buku kas, kas manual, tutup kas, laporan keuangan & ekspor CSV | `Allowed` | `Denied` | `Denied` | UI `IMPLEMENTED`; API `PLANNED` |
| **Reports** | Laporan Pembayaran harian karyawan (kirim WA Owner) | `Allowed` | `Allowed` | `Denied` | UI `IMPLEMENTED`; API `PLANNED` |
| **Requests** | Buat pengajuan & lihat `/requests/me` | `Denied` *(catatan `TD-03`: `/requests/new` perlu ditutup utk owner)* | `Allowed` | `Conditional` *(jika diberi akses HR)* | UI `PARTIAL`; API `PLANNED` |
| **Requests** | Review, setujui, tolak, cairkan pengajuan (`/requests/review`) | `Allowed` | `Denied` | `Denied` | UI `IMPLEMENTED`; API `PLANNED` |
| **Attendance & Shifts** | Absen selfie (`/attendance/me`) & lihat jadwal (`/shifts/me`) | `Denied` | `Allowed` | `Conditional` | UI `IMPLEMENTED`; API `PLANNED` |
| **Attendance & Shifts** | Atur shift, lihat semua absensi, koreksi absensi beralasan | `Allowed` | `Denied` | `Denied` | UI `IMPLEMENTED`; API `PLANNED` |
| **Employees, Payroll, Projects** | Kelola tim, akun login, gaji, insentif, proyek B2B | `Allowed` | `Denied` | `Denied` | UI `IMPLEMENTED`; API `PLANNED` |
| **Audit, Trash, Backup, Settings, Businesses** | Audit log, Sampah/Restore, Backup, Pengaturan Toko, Kelola Usaha | `Allowed` | `Denied` | `Denied` | UI `IMPLEMENTED`; API `PLANNED` |
| **POS Minuman** | Buka/tutup hari, kasir POS, kelola produk POS | `Allowed` | `Denied` | `Allowed` *(produk: read/conditional)* | UI `IMPLEMENTED`; API `PLANNED` |
