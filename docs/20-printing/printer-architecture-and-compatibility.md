---
title: Bluetooth Thermal Printer Architecture & Compatibility — Idola One
document_id: DOC-PRT-001
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./receipt-specification.md
  - ./golden-receipt-reference.md
  - ./printing-testing-and-troubleshooting.md
  - ../DECISION_LOG.md
---

# Bluetooth Thermal Printer Architecture & Compatibility

> **OWNER-CONFIRMED OPERATIONAL BASELINE**: Perilaku cetak Bluetooth thermal pada `LaundryApp` (`75bbb45`, `bluetooth_receipt_printer.dart`) adalah acuan operasional utama. Kualitas hasil cetak `Idola-One` **tidak boleh turun** dari baseline tersebut.

---

## 1. Perbandingan Aktual (`LEGACY` vs `AS-IS`)

| Aspek | `LEGACY` (`LaundryApp` `75bbb45`) | `AS-IS` (`Idola-One` `b1b6984`) | Status |
|---|---|---|---|
| **Mekanisme Cetak** | Native Android `print_bluetooth_thermal: ^1.2.4` via **Bluetooth Classic (SPP/RFCOMM)** | **Dev 2 Implemented**: ESC/POS engine (`src/lib/escpos.ts`) + 4 transport (`rawbt`, `web-bluetooth`, `native-bridge`, `browser`) di `src/lib/printer.ts` | **IMPLEMENTED — PENDING PHYSICAL UAT** |
| **Pairing & Reconnect** | Simpan `thermal_printer_address` & `thermal_printer_name` di `SharedPreferences` → **auto-reconnect otomatis** | Disimpan di `idola-one:printer:v1` (non-destruktif); RawBT menjaga koneksi BT Classic di Android | **IMPLEMENTED — PENDING PHYSICAL UAT** |
| **Anti-Double Print** | Lock `_busy` (`_exclusive()`) + disconnect & pesan peringatan bila gagal kirim | `PrintJobManager` mutex lock + cooldown dedup + status `uncertain` (no auto-retry on partial) | **PARITY (Mock Tested)** |
| **Format Data** | Raw **ESC/POS bytes** (`Font A`, `32`/`48` col, `GS ! 17` 2×2, `GS v 0` raster logo) | Raw **ESC/POS bytes** identik byte-for-byte di `src/lib/escpos.ts` (+ feature flag rollback `'legacy-web'`) | **MATCH (Golden Master) — PENDING PHYSICAL UAT** |
| **Lebar Kertas** | `80 mm` (default, 48 col) & `58 mm` (32 col) | `80 mm` (48 col) & `58 mm` (32 col) | **PARITY** |
| **Pengujian Fisik** | Terbukti dipakai operasional harian | **Belum pernah diuji pada printer fisik** (`UNVERIFIED`) | **BLOCKER** |

---

## 2. Keterbatasan Teknis Browser (Fakta Standar Web)
- **Web Bluetooth API** di Chrome Android **hanya mendukung Bluetooth Low Energy (BLE / GATT)** dan **TIDAK mendukung Bluetooth Classic (RFCOMM/SPP)** yang digunakan mayoritas printer thermal 58/80 mm di Indonesia (dan yang dipakai `pairedBluetooths` di `LaundryApp`).
- **Web Serial API** hanya mendukung USB/Bluetooth Serial pada browser Desktop (Chrome/Edge PC), **bukan** browser HP Android.
- **Kesimpulan Jujur**: Website murni di Chrome Android **tidak dapat** menandingi pengalaman auto-reconnect 1-klik Bluetooth Classic milik `LaundryApp` tanpa komponen pendamping (*bridge* / *wrapper*).

---

## 3. Matriks Evaluasi Solusi Cetak (`TO-BE` — Phase C)

| Method | Compatibility (BT Classic) | Reliability | Installation | Maintenance | Offline Support | Cost | Recommendation |
|---|---|---|---|---|---|---|---|
| Direct Browser `window.print()` | Rendah (butuh driver Android) | Rendah–Sedang (margin sering meleset) | Nol | Rendah | Ya (PDF) | Rp 0 | Hanya cadangan PDF / desktop |
| Web Bluetooth API | **Tidak kompatibel** (BLE only) | Rendah | Nol | Sedang | Ya | Rp 0 | **Ditolak** |
| **Opsi 1 — RawBT Bridge (`rawbt:base64,...`)** | **Tinggi** (BT Classic, USB, LAN) | **Tinggi** (kirim persis byte ESC/POS `LaundryApp`, auto-reconnect di RawBT) | Install 1 app RawBT di HP toko | Sangat Rendah | Ya | Rp 0 | **Rekomendasi Tahap 1 (Tercepat)** |
| **Opsi 2 — Thin Android Wrapper (Capacitor/WebView + Plugin BT)** | **Sangat Tinggi** (identik `LaundryApp`) | **Sangat Tinggi** (1 ikon aplikasi, auto-reconnect, lock `_busy`) | Install 1 APK wrapper tipis sekali saja | Rendah (UI tetap 100% update via `https://idola-one.my.id`) | Parsial | Rp 0 | **Rekomendasi Jangka Panjang Terbaik** |
| Local Print Bridge (Mini PC/STB di toko) | Tinggi | Tinggi | Butuh hardware PC/STB di toko | Sedang | Ya (LAN) | Biaya hardware | Hanya jika toko sudah punya PC kasir tetap |

---

## 4. Arsitektur Cetak Hybrid Aktual (Diimplementasikan di Development 2)
1. **Satu Engine ESC/POS di Web (`src/lib/escpos.ts` — `IMPLEMENTED`)**: Porting presisi byte-for-byte `receiptBytes`, `styledReceiptBytes` (`GS ! 17` 2×2), `receiptBytesWithLogo` (`GS v 0`), `standardReceiptLines`, `laundryLabelLines`, `thermalTestPrintLines`, dan `sanitizeAsciiBytes` (`32..126`) dari `LaundryApp` (`75bbb45`) + 14 Golden Master unit tests (`src/lib/escpos.test.ts`).
2. **Abstraksi Adapter Transport (`src/lib/printer.ts` — `IMPLEMENTED`)**:
   - Mode `rawbt`: Encode payload ESC/POS ke Base64 dan kirim via `rawbt:base64,<payload>` untuk printer Bluetooth Classic Android tanpa perlu build APK baru.
   - Mode `web-bluetooth`: Mendukung printer BLE GATT secara langsung di Chrome HTTPS (dengan peringatan jelas bahwa BT Classic SPP harus memakai RawBT).
   - Mode `native-bridge`: Kontrak aman `window.IdolaPrinterBridge` siap pakai bila Owner menyetujui wrapper Android tipis.
   - Mode `browser`: Fallback dialog cetak browser / Simpan sebagai PDF + feature flag `receiptFormat: 'laundryapp' | 'legacy-web'`.
3. **Pemisahan Transaksi vs Cetak**: Terverifikasi otomatis oleh `src/data/dev2-printer-regression.test.ts` (0 mutasi pada `orders`, `payments`, `cash`, `inventory`, `customers`).
4. **Verifikasi Fisik (`NOT RUN`)**: Lihat panduan UAT berdampingan di [`../development/development-2/physical-printer-uat.md`](../development/development-2/physical-printer-uat.md).
