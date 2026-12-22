# Development 2H — Physical Printer Acceptance Test (Panduan UAT Fisik)

**Status Saat Ini**: **`IMPLEMENTED — PENDING PHYSICAL PRINTER VERIFICATION`**

Pengujian otomatis (`318/318` tests PASS) **belum cukup** untuk menyatakan `EXACT MATCH` secara fisik. Jalankan panduan ini pada perangkat HP Android dan printer Bluetooth yang sama dengan yang dipakai `LaundryApp`.

---

## 1. Persiapan Perangkat (1 Kali di HP Toko)

1. Gunakan **HP Android yang sama**, **printer thermal Bluetooth yang sama**, dan **gulungan kertas yang sama** (`80 mm` atau `58 mm`) seperti `LaundryApp`.
2. **Untuk printer Bluetooth Classic (SPP/RFCOMM — mayoritas printer thermal 58/80 mm)**:
   - Pasang aplikasi gratis **RawBT** dari Google Play Store.
   - Buka RawBT → **Settings** → pilih **Bluetooth** → pilih printer yang sudah dipasangkan di Pengaturan Bluetooth HP (sama dengan printer di `LaundryApp`), lalu pastikan lebar kertas di RawBT disetel sesuai (`80 mm` / `58 mm`).
3. Buka **Idola One** di Chrome Android → menu **Pengaturan (`Settings`)** → kartu **Printer Thermal & Nota**:
   - Pastikan **Jalur cetak** = `RawBT Thermal (Android Bluetooth Classic)` (atau `Web Bluetooth (Printer BLE GATT)` khusus bila printer Anda bertipe BLE GATT).
   - Pastikan **Format nota** = `Standar LaundryApp (Golden Reference)`.
   - Pastikan **Lebar kertas printer** di identitas toko sesuai (`80 mm` atau `58 mm`) lalu tekan **Simpan**.

---

## 2. Langkah Pengujian Berdampingan (Side-by-Side)

1. **Cetak Tes**:
   - Di `LaundryApp`: buka **Lainnya → Printer → Cetak Tes**.
   - Di `Idola One`: buka **Pengaturan → Printer Thermal & Nota → Cetak Uji → Cetak Cetak Uji**.
   - Bandingkan kedua struk berdampingan: pastikan garis `---` tidak patah ke baris baru.
2. **Nota Pelanggan (DP + Pembulatan + Catatan)**:
   - Buat 1 transaksi uji dengan data identik (nama pelanggan, layanan, berat desimal misal `3,7 kg` atau `9,6 kg`, DP, catatan) di `LaundryApp` dan di `Idola One`.
   - Cetak **Nota Pelanggan** dari keduanya, letakkan berdampingan di meja terang.
3. **Label Cucian**:
   - Cetak **Label Cucian** dari transaksi yang sama pada keduanya. Periksa apakah ukuran huruf **2×2 (`GS ! 17`)** pada `LABEL CUCIAN`, nama pelanggan, berat/jumlah, `BAYAR:`, dan `CATATAN:` identik dan sama terbacanya dari jarak 1 meter.
4. **Bukti Pengambilan**:
   - Cetak **Bukti / Tanda Terima Pengambilan** dari keduanya dan bandingkan baris demi baris.
5. **Uji Cetak Ulang & Kegagalan**:
   - Tekan tombol Cetak 2× cepat → pastikan hanya 1 struk keluar (lock `_busy` aktif).
   - Matikan printer, tekan Cetak → pastikan transaksi tetap ada di daftar pesanan dan kas tidak berubah. Nyalakan printer kembali lalu cetak ulang.
6. **Ulangi** langkah 1–4 bila toko memakai kedua ukuran kertas (`58 mm` dan `80 mm`).

---

## 3. Checklist Pengukuran Fisik (Diisi Owner Saat UAT)

| Komponen | `LaundryApp` | `Idola One` | Selisih | Status (`PASS`/`FAIL`/`NOT TESTED`) |
|---|---|---|---|---|
| Lebar kertas (mm) | | | | `NOT TESTED` |
| Lebar area cetak (mm) | | | | `NOT TESTED` |
| Panjang nota (mm) | | | | `NOT TESTED` |
| Margin kiri (mm) | | | | `NOT TESTED` |
| Margin kanan (mm) | | | | `NOT TESTED` |
| Margin atas (mm) | | | | `NOT TESTED` |
| Margin bawah (mm) | | | | `NOT TESTED` |
| Ukuran logo (mm) | | | | `NOT TESTED` |
| Ukuran header | | | | `NOT TESTED` |
| Ukuran teks normal | | | | `NOT TESTED` |
| Ukuran teks besar Label (2×2) | | | | `NOT TESTED` |
| Ketebalan teks (bold) | | | | `NOT TESTED` |
| Jarak antarbaris | | | | `NOT TESTED` |
| Jumlah karakter per baris | | | | `NOT TESTED` |
| Posisi nominal | | | | `NOT TESTED` |
| Posisi total | | | | `NOT TESTED` |
| Garis pemisah (`---`) | | | | `NOT TESTED` |
| Footer | | | | `NOT TESTED` |
| Paper feed akhir (3 baris) | | | | `NOT TESTED` |
| Barcode/QR (jika ada) | Tidak ada | Tidak ada | 0 | `NOT APPLICABLE` |
