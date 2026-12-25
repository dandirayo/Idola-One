---
title: Contact Management & Bulk Import (Contact Phase A–C) — Idola One
document_id: DOC-CONTACT-001
version: 1.0.0
status: Implemented (Phase A–C Local Verified)
owner: dandirayo
created_at: 2026-12-25
last_updated: 2026-12-25
classification: Internal
related_documents:
  - ./GOOGLE_CONTACTS_INTEGRATION_PLAN.md
  - ../PROGRESS_TRACKER.md
  - ../17-ai-context/ai-handoff.md
---

# Bulk Contact Import & Customer Management (Contact Phase A–C)

Dokumentasi terpusat untuk sistem **Import Kontak Massal, Normalisasi Nomor Telepon, Deteksi Duplikat, Export Kontak, dan Riwayat Import** pada **Idola One**.

---

## 1. Hasil Audit Sistem Eksisting (Phase A)

- **Frontend (`src/`)**: React 19 + TypeScript strict + Vite 8 + Tailwind 4 + `react-router` v8. Halaman pelanggan berada di `src/pages/CustomersPage.tsx` dan `src/pages/CustomerDetailPage.tsx`.
- **Store & Persistence (`src/data/store.ts`)**: `Customer` menggunakan `{ id, name, phone, active }`. Seluruh penambahan field (`normalizedPhone`, `whatsapp`, `email`, `address`, `note`, `category`, `altPhones`, `createdAt`, `updatedAt`) dan `contactImportBatches` diterapkan **100% additive & backward-compatible**.
- **Backend (`server/src/app.mjs` & `server/sql/`)**: State tersinkronisasi per `business_id` pada `state_snapshots` JSONB dengan `Idempotency-Key` dan `audit_logs`. Ditambahkan skema additive `server/sql/002_contact_import_tables.sql` (`CREATE TABLE IF NOT EXISTS`) tanpa menyentuh tabel existing dan tanpa eksekusi otomatis di production.
- **RBAC (`src/lib/access.ts`)**: Owner memiliki akses penuh (`Tambah`, `Import Kontak`, `Export Kontak`, `Kelola Duplikat`, `Riwayat Import`). Karyawan/Kasir tetap bisa menambah pelanggan satu per satu, tetapi tidak memiliki akses bulk import/export secara default.
- **Zero New Dependencies**: Seluruh parser CSV, VCF (2.1/3.0/4.0), dan OOXML `.xlsx` (termasuk proteksi ZIP-bomb 25 MB & zero formula execution) dibangun murni dengan TypeScript tanpa paket pihak ketiga.

---

## 2. Arsitektur Modul (`src/lib/contacts/`)

| Modul | Tanggung Jawab |
|---|---|
| `normalize.ts` | Normalisasi E.164 (`+62812...` untuk ID), pelestarian nomor internasional non-ID (`+60`, `+65`, `+1`), deteksi scientific notation, formula Excel, dan nomor kehilangan angka 0 di depan |
| `csv.ts` | Parser RFC 4180 (UTF-8 BOM, `,`/`;`/`\t`, multiline, quoted), auto-mapper Google Contacts & template Indonesia, parser Copy & Paste, proteksi CSV formula injection |
| `vcf.ts` | Parser vCard 2.1 / 3.0 / 4.0 (line folding, `QUOTED-PRINTABLE`, multi-contact, multi-TEL, mengabaikan `PHOTO`/binary/URL) + exporter vCard 3.0 |
| `xlsx.ts` | Pure-TS OOXML `.xlsx` reader (multi-sheet, sharedStrings, inlineStr, ZIP-bomb guard 25 MB, formula warning tanpa eksekusi) & writer (`inlineStr` agar angka 0 depan nomor HP utuh) |
| `duplicate.ts` | Klasifikasi 7 status (`NEW`, `EXACT_MATCH`, `PHONE_MATCH`, `POSSIBLE_DUPLICATE`, `CONFLICT`, `INVALID`, `INCOMPLETE`), indeks O(N) untuk ribuan kontak, tanpa destructive auto-merge |
| `export.ts` | Export CSV, Google Contacts CSV, XLSX, VCF, template download, dan laporan validasi (tanpa data keuangan/pembayaran/piutang) |
| `picker.ts` | Feature detection Contact Picker API (`navigator.contacts`), HTTPS guard, graceful fallback |

---

## 3. Alur 7 Langkah Import Wizard (`/customers/import`)

1. **Pilih Metode**: Google CSV, VCF/vCard, Excel (`.xlsx`/`.csv`), Copy & Paste, Manual Bulk Table, atau Pilih dari Kontak HP (jika browser mendukung).
2. **Upload / Input**: Drag/browse file (maks 5 MB, lokal di perangkat), tombol Download Template Excel & CSV, atau input teks/tabel.
3. **Column Mapping**: Pemetaan kolom otomatis + koreksi manual + pemilihan sheet untuk multi-sheet Excel.
4. **Validation & Preview**: Ringkasan jumlah, filter 7 klasifikasi, pencarian, pagination (25 baris/halaman), inline edit, pemilihan aksi per baris (`Impor`, `Lewati`, `Lengkapi Field Kosong`, `Perbarui Field Opsional`, `Buat Terpisah`), unduh laporan validasi.
5. **Confirmation**: Ringkasan final + pernyataan *"Proses import tidak mengubah transaksi pelanggan"* + checkbox persetujuan wajib.
6. **Processing**: Eksekusi idempotent (`idempotencyKey` mencegah duplikasi akibat klik ganda/retry).
7. **Result**: Status aktual (`COMPLETED` / `PARTIAL` / `FAILED`), batch ID, durasi, tautan ke daftar pelanggan & riwayat import.

---

## 4. Keamanan, Privasi & Rollback

- **Zero External Parsing**: File kontak diproses lokal di browser, tidak pernah diunggah ke layanan pihak ketiga.
- **Formula & Binary Guard**: Formula spreadsheet tidak dijalankan, export CSV menetralkan awalan `=`, `+`, `-`, `@`, dan properti biner VCF (`PHOTO`, `BASE64`) dilewati.
- **Audit Log Zero PII**: Log hanya mencatat jumlah agregat (`+N baru, M diperbarui, K dilewati`), bukan nama/nomor/email pelanggan.
- **Rollback**: Karena seluruh perubahan bersifat additive (`002_contact_import_tables.sql` & field opsional), rollback kode tidak merusak data pelanggan maupun transaksi existing. Fitur *Undo Import* penuh didokumentasikan untuk tahap lanjutan setelah verifikasi relasi transaksi server-side.
