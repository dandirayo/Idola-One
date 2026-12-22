---
title: Test Cases Catalog & UAT Checklist — Idola One
document_id: DOC-TST-002
version: 1.0.0
status: In Review
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./testing-strategy-and-plan.md
  - ../PRODUCTION_READINESS.md
  - ../01-business/business-rules.md
---

# Test Cases Catalog & UAT Checklist

> **Kebijakan Status**: Seluruh pengujian runtime penuh (`TO-BE` backend/perangkat fisik) bertanda **`NOT RUN`** sampai benar-benar dijalankan dan diverifikasi.

## 1. Katalog Test Cases Kritis

| Test ID | Module | Scenario | Preconditions | Steps | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|---|---|
| `TC-01` | Order | Happy path kiloan `3,7 kg × Rp8.000` + DP `Rp20.000` | Login Karyawan Laundry | Input pesanan + DP Tunai → Simpan | Total `Rp30.000` (+Rp400), sisa `Rp10.000`, status `DP`, kas masuk `+Rp20.000` | — | `NOT RUN` *(unit test ada)* |
| `TC-02` | Order | Input invalid (qty `0`, `paid > total`, pelanggan kosong) | Di `/orders/new` | Coba submit nilai tidak valid | Ditolak dengan pesan jelas; tidak ada baris tersimpan | — | `NOT RUN` |
| `TC-03` | Order | Duplicate submission (tombol Simpan diklik 2× cepat / jaringan putus) | Backend aktif (`TO-BE`) | Kirim 2 request `Idempotency-Key` sama | Hanya 1 pesanan & 1 kas tercatat; response kedua mengembalikan hasil pertama | — | `NOT RUN` |
| `TC-04` | Order | Refresh browser di tengah input / setelah simpan | Di `/orders/new` & `/orders/:id` | Refresh halaman | Pesanan tersimpan tetap muncul dari DB; tidak terduplikasi | — | `NOT RUN` |
| `TC-05` | Payment | Pembayaran sebagian (DP) lalu pelunasan beda metode (Tunai + QRIS) | Pesanan DP `Rp20.000` dari `Rp50.000` | Catat pelunasan `Rp30.000` via QRIS | Total kas = `Rp20.000` Tunai + `Rp30.000` QRIS (`Rp50.000`, tidak ganda); status `Lunas` | — | `NOT RUN` |
| `TC-06` | Payment | Koreksi pembayaran & pembatalan/hapus pesanan yang sudah DP | Login Owner | Hapus pesanan DP dengan alasan wajib → cek `/cashbook`, `/audit`, `/trash` → Pulihkan | Kas berkurang tepat sebesar DP, tercatat di Audit & Sampah; saat dipulihkan saldo kembali persis | — | `NOT RUN` *(300-step unit test ada)* |
| `TC-07` | Pricing | Perubahan harga master layanan setelah pesanan dibuat | Pesanan lama ada | Ubah harga layanan di `/services` → buka pesanan lama | Total & harga item pesanan lama **tidak berubah** | — | `NOT RUN` |
| `TC-08` | Auth/RBAC | Session expired & akses ilegal lintas peran/usaha | Login Karyawan / POS | Coba akses `GET /api/v1/cashbook` & `DELETE /api/v1/orders/:id` | Server menolak dengan `401` / `403`; data tidak bocor | — | `NOT RUN` |
| `TC-09` | Inventory | 2 karyawan memakai stok terakhir secara bersamaan | Stok detergen = `1` | Kirim 2 request `USAGE qty=1` paralel | Hanya 1 sukses (`stock=0`), request kedua ditolak `400 INSUFFICIENT_STOCK` (`FOR UPDATE`) | — | `NOT RUN` |
| `TC-10` | Attendance | Absen selfie di HP fisik & tolak double check-in | HP Android toko | Ambil selfie → Absen Masuk → coba Absen Masuk lagi | Foto tersimpan di `/srv/storage/idola-one` (`<= 300 KB`); percobaan kedua ditolak | — | `NOT RUN` |
| `TC-11` | Printing | Cetak Nota + Label 2×2 + Cetak Ulang ke printer fisik | Printer BT toko aktif | Cetak Nota, Cetak Label, lalu Cetak Ulang 2× | Output identik Golden Receipt; cetak ulang tidak buat transaksi baru | — | `NOT RUN` |
| `TC-12` | Backup | Restore backup harian ke DB uji & rekonsiliasi | Backup `.sql.gz` tersedia | Restore ke `idola_restore_test` & jalankan kueri cek | 0 selisih jumlah baris & saldo kas | — | `NOT RUN` |

## 2. User Acceptance Testing (UAT) Checklist Sebelum Cutover
- [ ] Owner berhasil menjalankan seluruh alur harian dari laptop dan HP (`https://idola-one.my.id`).
- [ ] Minimal 1 Karyawan Laundry menyelesaikan 10 transaksi nyata paralel tanpa salah hitung & tanpa gagal cetak Bluetooth.
- [ ] Kasir POS Minuman menyelesaikan buka hari, 5 transaksi, dan tutup hari tanpa melihat menu laundry.
- [ ] Rekonsiliasi harian selama ≥ 7 hari berturut-turut menunjukkan **selisih Rp 0** antara aplikasi web dan catatan kas fisik.
