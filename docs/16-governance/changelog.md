---
title: Changelog & Log Trace — Idola One
document_id: DOC-GOV-004
version: 1.1.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-25
last_verified_commit: d30d80b
classification: Public
related_documents:
  - ../PROGRESS_TRACKER.md
  - ../17-ai-context/current-progress.md
  - ../17-ai-context/ai-handoff.md
---

# Changelog & Log Trace — Idola One

Riwayat perubahan aktual dan jejak rilis berdasarkan `git log` repository `dandirayo/Idola-One` yang terdeploy di `https://idola-one.my.id`.

## [2026-12-25] — Operational Streamlining, Employee Simplicity, WhatsApp & Thrifting Projects (Live di `dandi-vps`)
- **`d30d80b`** — **Proyek Thrifting / Borongan (`ProjectsPage`, `projects.ts`)**: Dukungan jumlah karung, berat awal (kg), tarif per kg (default Rp3.500), jumlah trip & potongan biaya Lalamove (`Tagihan Bersih = Tagihan Kotor − Potongan Lalamove`), serta tampilan super simpel **Lapor Proyek** untuk Karyawan (cukup isi nama, karung, dan berapa kali Lalamove → notifikasi otomatis ke Owner).
- **`9fe97b0`** — **Kontrol Penuh Absensi Owner (`AttendancePage`, `attendance.ts`)**: Owner dapat menambah absensi manual langsung (`+ Tambah Absensi`) dan mengedit seluruh kolom absensi (karyawan, tanggal, jam masuk/pulang, menit terlambat, sumber selfie/manual, tanda masuk hari libur +Rp20.000, catatan, hapus foto) dengan jejak otomatis di Audit.
- **`f30d92a` / `1422050`** — **Pengeluaran Freelance (`RequestNewPage`, `CashbookPage`)**: Preset cepat **Freelance** untuk Karyawan & Owner beserta kolom opsional **berapa kg** dan **berapa item** sebagai acuan kerja.
- **`0fe80b5`** — **Kabari via WhatsApp Upgrade (`orders.ts`, `reports.ts`, `OrderDetailPage`, `CustomerDetailPage`, `PaymentReportPage`)**: Pesan WhatsApp kini otomatis menyertakan **rincian harga item** & **catatan (notes)** pesanan untuk semua user, plus pemilih aplikasi **WA Business (default)** vs **WA Biasa** (`intent://` Android + fallback `wa.me`).
- **`6496ec8`** — **Pengingat Jatuh Tempo & Izin Notifikasi Browser (`reminders.ts`, `NotificationPromptBanner`, `AppShell`, `NotificationsPage`)**: Pengingat otomatis untuk Karyawan & Owner saat pesanan aktif mencapai hari jatuh tempo (Reguler hari ke-3, Express hari ke-2, Kilat hari ke-1) + banner penawaran izin **Allow Notifications** saat website dibuka.
- **`bfe11b7`** — **Pengeluaran Karyawan (`RequestNewPage`, `requests.ts`)**: Kolom opsional **Quantity** (acuan beli saja, tidak dikalikan ke total) dan tombol multi-select **ukuran plastik (`30, 35, 40, 45, 50, 55`)**.
- **`e312dfc`** — **Penyederhanaan Tampilan Karyawan (`EmployeeHomePage`, `access.ts`, `MyRequestsPage`, `RequestNewPage`)**: Menu karyawan dipangkas menjadi 6 menu inti, Beranda fokus 4 tombol besar 2×2 (Pesanan Baru, Catat Pengeluaran, Ajukan Lembur, Jadwal & Libur), dan form pengeluaran/lembur disederhanakan jadi 2–3 langkah.
- **`5849da7`** — **Hitung-hitungan Akhir Owner & Alur Utama (`PayrollPage`, `payroll.ts`, `DashboardPage`, `CashbookPage`)**: Perhitungan otomatis gaji bersih mingguan per karyawan (`Gaji Pokok + Lembur Rp20rb/× + Masuk Hari Libur Rp20rb/× − Kasbon`) + preset cepat pengeluaran (Gas LPG, Plastik, Deterjen, Listrik, Bensin) + strip aksi cepat Owner.
- **`9f384a7` / `593bfc1`** — **Jadwal, Libur 1×/Minggu, Bonus +Rp20rb & WA Owner (`MyShiftsPage`, `store.ts`)**: Nomor WA laporan Owner ditetapkan ke `081220003075`; pengajuan Lembur, Tukar Shift, Izin, Lupa Absen, dan pilih jatah libur dipusatkan di Jadwal dengan bonus otomatis Rp20.000 + notifikasi Owner.
- **`75a6311` / `1302961` / `fa7fbba` / `250ccd4`** — **Kamera Cross-Browser, Performa HP & Reset-to-Zero (`SelfieCapture`, `AppShell`, `OrderNewPage`, `SettingsPage`)**: Perbaikan kamera absensi (Chrome/Edge/Firefox/Android bawaan + fallback file capture), viewport HP terkunci agar navbar bawah tidak ikut bergeser saat scroll, total Pesanan Baru menempel di bawah, animasi lebih ringan, dan opsi Reset ke 0 untuk uji fitur.
- **`bd6540d` / `377dd1f` / `8345bc0`** — **Contact Phase A–C (Bulk Contact Import & Customer Management)**: 7-step Import Wizard (Google CSV, VCF 2.1–4.0, XLSX/CSV, Copy-Paste, Contact Picker API, Manual Bulk), normalisasi E.164 `+62`, 7-class duplicate detection, Export (CSV/Google/XLSX/VCF), dan Riwayat Import idempotent.
- **`740e854`** — **Input Sanitization Audit (`input-sanitize.ts`)**: Validasi ketat 41 field (telepon hanya angka/`+`, harga hanya bilangan bulat, berat desimal, nama/satuan huruf; password & catatan tetap bebas).
- **`3a1354b` / `96d70fc` / `fb6fe3b`** — **Server Phase D3 Audit Prep & 35-Table SQL Adapter**: 17 script SQL read-only (`migration/sql/d3/01..17`), dukungan 35 tabel `LaundryApp` di `sql-adapter.mjs`, `not-yet.md`, serta root `README.md`, `SECURITY.md`, dan `AGENTS.md`.

## [Unreleased — Documentation Consolidation] — 2026-12-22
- **Docs**: Menyelesaikan audit menyeluruh Stage 1, Stage 2, Stage 2B (perbandingan lintas repo dengan `LaundryApp` `75bbb45`), serta konsolidasi penuh dokumentasi Single Source of Truth di `docs/` (Stage 3–9), termasuk Golden Receipt Reference, Redesign Blueprint Absensi & Inventory, Security Docs, Master Development Plan, dan AI Context.
- **Infra (`dandi-vps`, di luar repo)**: Domain resmi `https://idola-one.my.id` aktif dengan Caddy Auto-HTTPS, fokus khusus `Idola-One`, dan cron auto-pull 5 menit.

## Riwayat Commit Kode Aktual (Terverifikasi `git log`)
- **`b1b6984`** — Tambah cepat layanan dengan harga sendiri dan deteksi duplikat di Pesanan Baru.
- **`21bf297`** — Perbaiki filter kategori Pusat Pengajuan di HP (satu baris geser).
- **`e035ac0`** — Manajemen kategori layanan: tambah, ubah nama, hapus, dan pindahkan layanan.
- **`8785bd5`** — Rincian layanan (subkategori/ukuran/bahan/estimasi), transaksi terbesar di laporan keuangan, label catatan owner.
- **`5eb61c2`** — Rapikan tampilan HP: kartu pesanan, filter geser, jarak 16 px.
- **`1e4d268` / `d924ee9`** — Form pengajuan terstruktur (termasuk Lupa Absen), Biaya Operasional, dan perbaikan alamat Pages.
- **`ce8d087`** — Paritas aplikasi Android, top bar baru, dan keputusan PRD tanpa Supabase.
- **`7fe15bb`** — Katalog layanan asli: 161 layanan aktif, satuan `pasang`/`set`/`m`/`m²`, dikelompokkan per kategori.
- **`15f3529`** — Tampilan HP: skala sentuh, bilah navigasi bawah, layar karyawan besar.
