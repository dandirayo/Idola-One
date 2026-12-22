---
title: AI Context — Critical Constraints — Idola One
document_id: DOC-AI-007
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./ai-handoff.md
  - ../DECISION_LOG.md
  - ../PRODUCTION_READINESS.md
---

# Critical Constraints (DO NOT VIOLATE)

1. **Zero Data Loss**: Data produksi lama di Supabase `LaundryApp` adalah sumber kebenaran historis sampai migrasi + rekonsiliasi 0 selisih selesai. Dilarang menghapus/mengubah data produksi tanpa persetujuan eksplisit Owner.
2. **Zero External Paid Subscriptions**: Jangan menambahkan Supabase Cloud, Firebase, Redis Cloud, atau SaaS berbayar. Semua berjalan self-hosted di `dandi-vps` (2 vCPU, 4 GB RAM, 60 GB SSD).
3. **Printing Baseline Non-Negotiable**: Format nota 58/80 mm, logo raster, Label Cucian 2×2 (`GS ! 17`), sanitasi ESC/POS, dan cetak ulang aman (tidak buat transaksi baru) wajib dipertahankan.
4. **Financial Invariants**:
   - Total uang selalu integer (bebas galat floating-point), pembulatan ke atas kelipatan `Rp1.000`.
   - `SUM(kas) === SUM(semua pembayaran aktif) - SUM(semua pengeluaran aktif)` (kecuali `Saldo Awal` yang hanya masuk saldo, bukan omzet).
   - Perubahan harga master tidak boleh mengubah nota lama.
   - Audit Trail bersifat immutable (append-only).
5. **Security Boundaries**: Jangan gunakan mode preview (`auth.tsx`) untuk data produksi nyata; jangan meniru `CORS: *` atau fallback invite code hardcoded `'IDOLA2026'` dari `LaundryApp`.
6. **Hal yang Wajib Persetujuan Owner**: Ekspor/migrasi data produksi, perubahan aturan bisnis (`DEC-001`..`DEC-009`), perubahan status dokumen menjadi `Approved`, penghentian APK lama, serta `git push` / deployment produksi.
