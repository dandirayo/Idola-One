# Development 7D–7I — Rencana & Runbook VPS, Staging, Cutover & Rollback

> **STATUS: BELUM DIIZINKAN UNTUK DIEKSEKUSI (RENCANA & RUNBOOK REFERENSI SAJA)**.
> Seluruh tahapan di bawah ini hanya boleh dijalankan bertahap setelah persetujuan eksplisit Owner pada setiap Approval Gate.

---

## 1. Development 7D — VPS Read-Only Inspection & Provisioning (Approval Gate 2)

- **Inspeksi Read-Only Dulu** (0 perubahan): cek OS (`lsb_release -a`), CPU/RAM/Disk (`nproc && free -h && df -h`), service & port aktif (`ss -tulpn`), Caddy, Docker, PostgreSQL, serta website lain di `dandi-vps`.
- **Provisioning Terisolasi** (setelah hasil inspeksi disetujui):
  - Direktori: `/opt/idola-one/{app,config,deployment}`, `/var/lib/idola-one/{database,storage}`, `/var/log/idola-one/{application,backup}`, `/var/backups/idola-one/{database,storage,manifests}`.
  - Deploy Backend Fastify + `postgres:16-alpine` (network internal `idola_one_internal`, tidak ekspos port 5432) + role separation (`infra/postgres/init-roles.sql.template`) + per-project Caddy vhost (`infra/Caddyfile.idola-one.template`).

---

## 2. Development 7E — Staging Deployment & Real Device UAT (Approval Gate 3)

- Subdomain staging terpisah (misal `staging.idola-one.my.id`) dengan database & storage staging kosong + akun testing sintetis.
- Jalankan 20 skenario Real Device UAT (HP Android, Tablet, Laptop, Installed PWA, dan **Printer Bluetooth fisik toko**) menggunakan checklist [`../development-6/uat-checklists-and-signoff.md`](../development-6/uat-checklists-and-signoff.md).

---

## 3. Development 7F & 7G — Production Backup, Rehearsal & Final Migration (Approval Gate 4 & 5)

1. **7F (Rehearsal)**: Inventory agregat data Supabase (tanpa menampilkan PII), buat backup penuh terenkripsi, **uji restore backup ke target terisolasi** (jika gagal → `NO-GO`), lalu jalankan rehearsal migrasi penuh & ukur waktu aktual.
2. **7G (Final Migration — Strategi Pilihan A: Maintenance Window)**:
   - Pastikan seluruh transaksi offline di perangkat Android `LaundryApp` sudah tersinkronisasi.
   - Hentikan sementara penulisan baru di jendela maintenance (`Minggu 22:00–23:30 WIB`).
   - Buat backup final Supabase → jalankan migrasi → jalankan rekonsiliasi penuh (0 selisih transaksi, pembayaran, piutang, kas, stok, absensi, attachment).
   - **Berhenti di Approval Gate 5** dan tunggu persetujuan `APPROVE DEVELOPMENT 7H`.

---

## 4. Development 7H — Production Cutover & 2-Mode Rollback Strategy (Approval Gate 6)

- **Cutover**: Aktifkan release `Idola-One` di `https://idola-one.my.id`, jalankan smoke test non-destruktif (login, histori, laporan, printer, storage), lalu pantau transaksi operasional pertama oleh kasir berwenang.
- **Rollback Mode A (Sebelum Sistem Baru Menerima Transaksi)**: Pertahankan Supabase/`LaundryApp` sebagai sumber aktif, kembalikan routing/release, pastikan 0 data hilang.
- **Rollback Mode B (Setelah Sistem Baru Menerima Transaksi)**: **JANGAN** langsung kembali ke DB lama yang menimpa transaksi baru! Hentikan penulisan sementara → buat snapshot DB baru → identifikasi seluruh transaksi/pembayaran/kas/stok pasca-cutover → evaluasi perbaikan maju (roll-forward) vs reverse migration teruji → tunggu persetujuan Owner.

---

## 5. Development 7I — Post-Go-Live Monitoring (30 Hari) & Legacy Retention

- **Monitoring Bertahap**: `0–1 jam` (error kritis/login/transaksi), `1–6 jam` (API/DB/printer/storage), `6–24 jam` (rekonsiliasi & backup harian pertama), `Hari 2–7` (stabilitas lintas hari & resource VPS), `Hari 8–14` (laporan, restore drill, pengalaman staf), `Hari 15–30` (evaluasi akhir).
- **Retensi Sistem Lama (`LaundryApp` & Supabase)**: Dipertahankan minimal **30 hari** sebagai fallback terkendali & arsip audit. Penghentian/penghapusan hanya boleh dilakukan setelah seluruh syarat Section 51 terpenuhi **dan** ada instruksi eksplisit terpisah dari Owner.
