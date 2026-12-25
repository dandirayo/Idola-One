# Idola One

Aplikasi web operasional dan kasir multi-usaha (**Idola Laundry + POS Minuman**) yang menggantikan aplikasi Android Flutter dan dashboard admin dari repositori lama `LaundryApp`, dengan target **100% self-hosted di VPS pribadi (`dandi-vps`) tanpa ketergantungan Supabase**.

## Dokumentasi Utama (Single Source of Truth)

Seluruh dokumentasi arsitektur, bisnis, keamanan, migrasi, printer Bluetooth ESC/POS, dan operasional terpusat di folder [`docs/`](docs/README.md):

- [Documentation Portal (`docs/README.md`)](docs/README.md)
- [Documentation Index (`docs/DOCUMENTATION_INDEX.md`)](docs/DOCUMENTATION_INDEX.md)
- [Changelog & Log Trace (`docs/16-governance/changelog.md`)](docs/16-governance/changelog.md)
- [Progress Tracker (`docs/PROGRESS_TRACKER.md`)](docs/PROGRESS_TRACKER.md)
- [Decision Log (`docs/DECISION_LOG.md`)](docs/DECISION_LOG.md)
- [Production Readiness (`docs/PRODUCTION_READINESS.md`)](docs/PRODUCTION_READINESS.md)
- [AI Agent Handoff (`docs/17-ai-context/ai-handoff.md`)](docs/17-ai-context/ai-handoff.md)
- [Server Phase D3 Audit Report](docs/development/development-7/server-phase-d3-audit-report.md) & [Daftar Belum Selesai (`not-yet.md`)](docs/development/development-7/not-yet.md)
- [Security Policy (`SECURITY.md`)](SECURITY.md) & [Agent Guidelines (`AGENTS.md`)](AGENTS.md)

## Menjalankan Secara Lokal

Membutuhkan Node.js 22+ (diuji pada Node.js v24):

```bash
npm install
npm run dev
```

Perintah verifikasi:

```bash
npm run lint && npm test && npm run build
node --test migration/test/d3-d7-readiness.test.mjs server/test/api.test.mjs
```

## Prinsip Inti

- **100% Self-Hosted**: PostgreSQL 16 + Node.js API + Private Filesystem Storage di `dandi-vps`, tanpa Supabase Cloud (`ADR-002`).
- **Exact Receipt Parity**: Format dan ukuran nota Bluetooth thermal ESC/POS identik dengan `LaundryApp` ([`docs/20-printing/`](docs/20-printing/golden-receipt-reference.md)).
- **Data Preservation**: Seluruh histori transaksi, pembayaran, kas, pelanggan, absensi, dan stok dipertahankan tanpa hitung ulang nominal historis.
