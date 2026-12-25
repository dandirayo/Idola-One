# AGENTS.md — Panduan Wajib AI Coding Agent (`Idola-One`)

Sebelum mengubah kode, dokumen, atau menjalankan perintah apa pun di repositori ini, **WAJIB** membaca:

1. [`docs/17-ai-context/ai-handoff.md`](docs/17-ai-context/ai-handoff.md)
2. [`docs/DECISION_LOG.md`](docs/DECISION_LOG.md)
3. [`docs/PROGRESS_TRACKER.md`](docs/PROGRESS_TRACKER.md)
4. [`docs/development/development-7/not-yet.md`](docs/development/development-7/not-yet.md)

## Batasan Kritis (Tidak Boleh Dilanggar)

- **Single Unified Web App (`ADR-001`)**: Jangan memisahkan web kasir dan web admin ke repo/branch berbeda.
- **Zero Supabase Dependency (`ADR-002`)**: Jangan memperkenalkan kembali Supabase Cloud atau SaaS berbayar di `Idola-One`.
- **Financial Precision (`BR-ORD-001`, `BR-ORD-005`)**: Jangan gunakan floating point untuk uang; jangan hitung ulang nominal transaksi historis saat migrasi; jangan campurkan status pengerjaan laundry dengan status pembayaran.
- **Exact Receipt Parity**: Pertahankan byte-level ESC/POS parity dengan `LaundryApp` (`docs/20-printing/`).
- **Production Safety**: Dilarang menjalankan mutasi database produksi, backup produksi, restore, migrasi, cutover, deployment, `git push`, atau menonaktifkan `LaundryApp`/Supabase tanpa persetujuan eksplisit Owner.
- **Zero Secret / Zero PII**: Jangan pernah menuliskan credential, token, connection string, atau data pribadi pelanggan/karyawan ke repositori atau laporan umum.

## Perintah Verifikasi

```bash
# Backend & Migration Tooling (berjalan di Termux ARM64 & Linux x86_64)
node --test migration/test/d3-d7-readiness.test.mjs server/test/api.test.mjs

# Frontend penuh (pada environment dengan node_modules terpasang / CI Linux x86_64)
npm run lint && npm test && npm run build
```
