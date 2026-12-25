---
title: Contact Phase D — Google Contacts OAuth & People API Integration Plan
document_id: DOC-CONTACT-002
version: 1.0.0
status: Planned (Pending Owner Approval — Not Activated)
owner: dandirayo
created_at: 2026-12-25
last_updated: 2026-12-25
classification: Internal
---

# Contact Phase D — Google Contacts Integration Plan (Technical Design)

Dokumen desain teknis untuk mengaktifkan sinkronisasi Google Contacts pada **Contact Phase D** setelah Contact Phase A–C disetujui. **Belum ada koneksi OAuth nyata yang diaktifkan pada Phase A–C.**

---

## 1. Prinsip & Batasan Keamanan

1. **Idola One sebagai Source of Truth**: Database Idola One selalu menjadi sumber utama data pelanggan bisnis.
2. **Zero Destructive Deletion**: Menghapus kontak di Google **tidak pernah** menghapus pelanggan di Idola One.
3. **Zero Financial Leakage**: Histori transaksi, pembayaran, piutang, dan saldo kas **tidak pernah** dikirim ke Google Contacts.
4. **Least Privilege & Label Filter**: Default dimulai dengan scope read-only (`https://www.googleapis.com/auth/contacts.readonly`) dan filter berdasarkan label kontak bisnis (mis. `"Idola One"` / akhiran `" CS"`), agar kontak pribadi Owner tidak ikut terimpor.
5. **Write Permission Eksplisit**: Scope tulis (`https://www.googleapis.com/auth/contacts`) hanya diaktifkan setelah persetujuan eksplisit Owner.

---

## 2. Arsitektur OAuth 2.0 & People API (Server-Side)

| Komponen | Desain Target |
|---|---|
| **Auth Flow** | OAuth 2.0 Authorization Code Flow + PKCE melalui backend `idola-one-api` (bukan token panjang di `localStorage`) |
| **Token Storage** | `refresh_token` dienkripsi AES-256-GCM di server menggunakan master key dari `/opt/idola-one/config/.env` (tidak pernah di Git/log) |
| **External Reference** | Tabel `customer_external_refs (customer_id, provider='google', resource_name, etag, last_synced_at)` |
| **Incremental Sync** | Menggunakan `syncToken` dari Google People API `people.connections.list`; bila terjadi `410 GONE` (expired sync token), otomatis fallback ke full list + rekonsiliasi tanpa duplikasi |
| **ETag Conflict Handling** | Membandingkan `etag` sebelum update; bila konflik, catat status `CONFLICT` untuk review manual Owner (tidak menimpa diam-diam) |
| **Rate Limit & Retry** | Exponential backoff untuk HTTP `429`/`5xx`, batch maksimal 200 kontak per `batchCreateContacts` |
| **Disconnect & Revoke** | Endpoint `POST /api/integrations/google/disconnect` memanggil Google OAuth revoke endpoint + menghapus token terenkripsi dari DB |

---

## 3. Mode Sinkronisasi yang Direncanakan

1. **`IMPORT_ONLY` (Default Awal)**: Mengimpor kontak berlabel bisnis dari Google menuju Idola One melalui mesin normalisasi & duplicate detection yang sama dengan Phase C.
2. **`EXPORT_ONLY`**: Mendorong pelanggan baru/terpilih dari Idola One ke Google Contacts (memerlukan persetujuan scope tulis).
3. **`TWO_WAY_SYNC`**: Sinkronisasi dua arah terjadwal & manual dengan aturan non-destruktif (tanpa delete) dan audit log `contact_sync_runs`.

---

## 4. Prasyarat Sebelum Memulai Phase D

- [ ] Verifikasi dokumentasi resmi terbaru Google People API & OAuth Consent Screen.
- [ ] Pembuatan Google Cloud Project & OAuth Client ID resmi milik Owner.
- [ ] Persetujuan eksplisit Owner atas mode sinkronisasi awal (`IMPORT_ONLY` vs `TWO_WAY_SYNC`).
