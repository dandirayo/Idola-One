---
title: AI Context — Business Knowledge & Glossary — Idola One
document_id: DOC-AI-004
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ../01-business/business-rules.md
  - ../01-business/business-process.md
---

# Business Knowledge & Glossary (AI Reference)

Rujuk katalog lengkap di [01-business/business-rules.md](../01-business/business-rules.md). Ringkasan aturan inti yang wajib diingat AI sebelum menulis kode:
- **Pembulatan (`BR-ORD-001`)**: Hitung dalam sepersepuluh Rupiah integer (`toTenths`), lalu bulatkan **ke atas** ke kelipatan `Rp1.000`.
- **Minimum 3 kg (`BR-ORD-002` / `DEC-001`)**: Menunggu konfirmasi Owner antara tolak `< 3 kg` (`LaundryApp`) vs tambah baris `Minimal 3 kg` (`Idola-One`).
- **Status Terpisah (`BR-ORD-005`)**: Status fisik (`received`→`processing`→`ready`→`picked_up`/`cancelled`) terpisah dari status bayar (`unpaid`/`partial`/`paid`). Barang boleh diambil belum lunas.
- **Kas & Saldo Awal (`BR-CSH-001`)**: Kategori `"Saldo Awal"` masuk saldo, tetapi **bukan** pemasukan operasional.
- **Pembalikan Kas (`BR-ADM-001`)**: Hapus/batal transaksi menghapus baris kas terkait + wajib alasan + catat Audit + simpan ke Sampah (bukan baris minus).
- **Insentif (`BR-PAYR-001`)**: Hanya item bertanda `incentive: true` (sepatu/helm/tas), dibayar Owner setelah pesanan `ready`.

## Glosarium Singkat
- **DP (Down Payment)**: Pembayaran sebagian di awal (`partial`).
- **Piutang**: Sisa tagihan pelanggan (`max(0, total - paid)`).
- **KiloEditor**: Fitur khusus Owner mengubah layanan kiloan pada pesanan `received`/`processing`.
- **CS Suffix**: Akhiran `" CS"` pada nama kontak yang diekspor ke Google Contacts.
- **Golden Receipt**: Acuan format cetak monospace 58/80 mm (`20-printing/golden-receipt-reference.md`).
