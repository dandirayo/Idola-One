# Development 1 — Critical Functional Parity, Regression Fix & Data Preservation

Folder ini menyimpan seluruh dokumentasi pelaksanaan, bukti pengujian, analisis dampak data, kompatibilitas historis, rencana rollback, dan laporan akhir **Development 1** untuk repository `dandirayo/Idola-One`.

## Daftar Dokumen Development 1

| Dokumen | Fungsi |
|---|---|
| [`baseline.md`](./baseline.md) | Snapshot baseline immutable sebelum perubahan kode apa pun (commit `b1b6984`) |
| [`implementation-plan.md`](./implementation-plan.md) | Rencana implementasi terperinci `DEV1-00` s.d. `DEV1-13` |
| [`progress-tracker.md`](./progress-tracker.md) | Pelacakan status dan checkpoint per task Development 1 |
| [`change-log.md`](./change-log.md) | Catatan lengkap setiap perubahan file, akar masalah, dan dampaknya |
| [`regression-tests.md`](./regression-tests.md) | Spesifikasi 40 skenario wajib `REG-001` s.d. `REG-040` |
| [`test-results.md`](./test-results.md) | Hasil aktual pengujian (dipisah: Unit/Integration, Static, E2E, Manual, Physical) |
| [`data-impact-assessment.md`](./data-impact-assessment.md) | Evaluasi dampak terhadap data existing, `localStorage`, dan kompatibilitas |
| [`compatibility-report.md`](./compatibility-report.md) | Laporan kompatibilitas data historis, versi v1/v2, dan modul terlindungi |
| [`rollback-plan.md`](./rollback-plan.md) | Prosedur rollback lokal tanpa merusak data atau dokumentasi Stage 3–9 |
| [`known-issues.md`](./known-issues.md) | Daftar masalah tersisa yang berada di luar scope Development 1 |
| [`pending-decisions.md`](./pending-decisions.md) | Daftar keputusan bisnis/teknis yang menunggu persetujuan Owner |
| [`final-report.md`](./final-report.md) | Laporan akhir resmi Development 1 (Bagian A–K) |

## Ruang Lingkup & Batasan

- **In Scope**: Stabilitas & paritas fungsi inti (`DEV1-00`–`DEV1-13`): akses role, pelanggan, layanan/harga, pesanan laundry, alur status, pembayaran & piutang, buku kas, kompatibilitas data historis, konsistensi laporan, regression suite 40 skenario, sinkronisasi dokumentasi.
- **Out of Scope**: Commit/push Git, deployment/VPS, perubahan schema/database/migrasi, backend API, redesign UI/UX, arsitektur printer Bluetooth (Development 2), redesign Absensi & Inventory (Development 3).
