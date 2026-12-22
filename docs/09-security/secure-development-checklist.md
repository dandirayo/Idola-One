---
title: Secure Development Guidelines & Security Review Checklist — Idola One
document_id: DOC-SEC-008
version: 1.0.0
status: In Review
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./security-architecture.md
  - ../16-governance/coding-and-doc-standards.md
---

# Secure Development Guidelines & Security Review Checklist

## 1. Pedoman Secure Coding
1. **TypeScript Strict**: Pertahankan `"strict": true`, hindari `any` pada boundary input API.
2. **Validasi Server Wajib**: Jangan pernah percaya total harga, role, `shop_id`, atau `paid` yang dikirim dari browser — hitung dan verifikasi ulang di server/DB.
3. **Parameterized SQL Only**: Selalu gunakan parameter binding (`$1, $2` / Kysely) — dilarang string interpolation SQL.
4. **Sanitasi Output & ESC/POS**: Jangan gunakan `dangerouslySetInnerHTML`; bersihkan karakter kontrol non-ASCII sebelum mengirim teks ke printer ESC/POS.
5. **Pengelolaan Dependency**: Kunci versi di `package-lock.json`; jalankan `npm audit --omit=dev` setiap bulan atau sebelum rilis besar; prioritaskan patch kerentanan High/Critical.

## 2. Security Review Checklist (Wajib Sebelum Merge PR / Rilis Produksi)
- [ ] Tidak ada secret, password, token, atau data pelanggan asli pada `git diff`.
- [ ] Seluruh endpoint baru memverifikasi sesi (`requireAuth`), status aktif (`is_active`), peran (`role`), dan kepemilikan `shop_id` / `business_id`.
- [ ] Mutasi uang/stok berjalan dalam 1 transaksi SQL atomik (`BEGIN...COMMIT`), menggunakan `Idempotency-Key` (order/payment) atau `FOR UPDATE` (stok).
- [ ] Aksi koreksi/hapus Owner mewajibkan alasan dan menulis baris `audit_logs`.
- [ ] Upload file memvalidasi MIME + ukuran maksimum dan disimpan di luar webroot publik.
- [ ] Error response tidak membocorkan stack trace, kueri SQL, atau path internal server.
- [ ] `npm run lint`, `npm test`, dan `npm run build` lulus tanpa error.
