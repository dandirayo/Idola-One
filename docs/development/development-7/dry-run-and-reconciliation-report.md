# Development 7C — Laporan Dry Run Migrasi, Rekonsiliasi & Recovery Drill

Dilaksanakan pada **2026-12-22** pada lingkungan lokal terisolasi menggunakan [`migration/cli.mjs`](../../../migration/cli.mjs) + [`migration/lib/engine.mjs`](../../../migration/lib/engine.mjs) dan automated suite [`src/data/dev7-migration-rehearsal.test.ts`](../../../src/data/dev7-migration-rehearsal.test.ts) (data sintetis, **0 akses produksi**).

---

## 1. Hasil Dry Run & Apply Test — Dataset Medium (5.000 Transaksi)

| Entity | Source Fixture | Migrated (`APPLY_TEST`) | Failed | Conflict | Difference | Status |
|---|---|---|---|---|---|---|
| `businesses` | 3 | 3 | 0 | 0 | 0 | **MATCH** |
| `employees` | 50 | 50 | 0 | 0 | 0 | **MATCH** |
| `customers` | 1.000 | 1.000 | 0 | 0 | 0 | **MATCH** |
| `services` | 2 | 2 | 0 | 0 | 0 | **MATCH** |
| `inventory` | 2 | 2 | 0 | 0 | 0 | **MATCH** |
| `orders` | 5.000 | 5.000 | 0 | 0 | 0 | **MATCH** |
| `payments` (relasi order) | 4.000 | 4.000 | 0 | 0 | 0 | **MATCH** |
| `cash` | 4.001 | 4.001 | 0 | 0 | 0 | **MATCH** |
| `attendance` | 1.000 | 1.000 | 0 | 0 | 0 | **MATCH** |
| `movements` | 5.000 | 5.000 | 0 | 0 | 0 | **MATCH** |
| `attachments` (JPEG SHA-256) | 100 | 100 | 0 | 0 | 0 | **MATCH** |

---

## 2. Rekonsiliasi Keuangan (P0 — Toleransi Rp0)

| Komponen | Source | Target | Difference | Status |
|---|---|---|---|---|
| **Total transaksi** (aktif) | Rp164.390.000 | Rp164.390.000 | **Rp0** | **PASS** |
| **Total pembayaran** | Rp86.194.000 | Rp86.194.000 | **Rp0** | **PASS** |
| **Total piutang** | Rp78.196.000 | Rp78.196.000 | **Rp0** | **PASS** |
| **Kas masuk** | Rp86.194.000 | Rp86.194.000 | **Rp0** | **PASS** |
| **Kas keluar** | Rp500.000 | Rp500.000 | **Rp0** | **PASS** |
| **Saldo akhir kas** | Rp85.694.000 | Rp85.694.000 | **Rp0** | **PASS** |
| **Per-Transaction Mismatches** | 0 dari 5.000 | 0 dari 5.000 | **0** | **PASS** |
| **Total Saldo Stok** | 37.500 | 37.500 | **0** | **PASS** |

---

## 3. Hasil Recovery Drill, Idempotency & Safety Guards (Sections 18, 19, 23, 31)

1. **`DRY_RUN` Read-Only (5.000 order)**: `79 ms` (`extract: 46 ms`, `transform: 12 ms`), `persisted: false`, 0 error.
2. **Simulasi Crash Pertengahan Batch (`--fail-after-batch 5`)**: Berhenti aman setelah `1.055` record tersimpan di `checkpoint.json` (`111 ms`), sumber 100% utuh.
3. **Resume dari Checkpoint**: Melewati `1.055` record lama, memuat sisa `15.003` record (`total 16.058`), menyalin & memverifikasi SHA-256 `100/100` attachment (`37 ms`), rekonsiliasi `16 ms`, total **`1.678 ms`**, **0 selisih**.
4. **Idempotent Re-Run**: **`insertedCount: 0`**, **`skippedDuplicateCount: 16.058`**, **0 duplikasi**.
5. **Target Conflict Guard**: Jika ID sama memiliki isi berbeda di target, engine menolak overwrite diam-diam dan melaporkan `CONF-TARGET-*`.
6. **Production Environment Guard**: `APPLICATION_ENV=production` dan path sistem (`/var/lib/idola-one`, `/opt/idola-one`) **BLOCKED (exit code 3)**.
7. **Post-Migration App & Golden Receipt**: State hasil migrasi berhasil dihidrasi oleh `Idola-One`, Golden ESC/POS Receipt terbentuk valid tanpa mengubah kas/stok, dan transaksi baru menghasilkan nomor invoice unik.

---

## 4. Estimasi Durasi & Maintenance Window (Section 31)

- **Durasi Simulasi Lokal (16.058 record + 100 file)**: `extract 37 ms` + `transform 11 ms` + `load 1.564 ms` + `storage 37 ms` + `reconcile 16 ms` = **`~1,7 detik`**.
- **Estimasi Realistis Maintenance Window Produksi (dengan jaringan Supabase → VPS, `pg_dump`, verifikasi restore, & smoke test)**: **`60–90 menit`** (usulan **Minggu 22:00–23:30 WIB**).
- *Catatan*: Waktu simulasi lokal **bukan** jaminan waktu migrasi produksi — sangat dipengaruhi jumlah foto selfie di Supabase Storage & kecepatan unduh jaringan; durasi final akan diukur ulang di tahap **7F (Production Rehearsal)** setelah disetujui.
