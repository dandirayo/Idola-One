---
title: Regression Register — Idola One vs LaundryApp
document_id: DOC-REG-001
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./FEATURE_PARITY_MATRIX.md
  - ./MASTER_DEVELOPMENT_PLAN.md
  - ./20-printing/printer-architecture-and-compatibility.md
---

# Regression Register — Idola One

Daftar penurunan fungsi atau kualitas operasional yang ditemukan saat membandingkan **`Idola-One` (`b1b6984`)** terhadap baseline operasional **`LaundryApp` (`75bbb45`)**. Seluruh regresi berprioritas **`P0`** adalah **Release Blocker**.

| Reg ID | Module | Ringkasan Regression | Bukti `LaundryApp` (`75bbb45`) | Bukti `Idola-One` (`b1b6984`) | Dampak Operasional | Rencana Mitigasi | Priority | Status |
|---|---|---|---|---|---|---|---|---|
| `REG-01` | Printing | Hilangnya koneksi langsung Bluetooth Classic ESC/POS, auto-reconnect MAC address, raster logo `GS v 0`, & lock `_busy` | `bluetooth_receipt_printer.dart` (`print_bluetooth_thermal`) | Dev 2: `src/lib/escpos.ts` + `src/lib/printer.ts` (RawBT BT Classic, Web BT BLE, Native Bridge, lock `_busy`) | **Kritis**: perlu uji fisik 1-klik di HP & printer toko | Selesai di kode lokal (Dev 2); lanjutkan UAT fisik (`physical-printer-uat.md`) | **P0** | `IMPLEMENTED — PENDING PHYSICAL UAT` |
| `REG-02` | Security & Auth | Hilangnya login berpassword, akun karyawan nyata, dan penegakan otorisasi di server/database | Supabase Auth + `profiles.is_active` + RLS `shop_id` | `src/lib/auth.tsx` (preview tanpa password) & `access.ts` (UI guard saja) | **Kritis**: aplikasi belum aman untuk data produksi | `TASK-P0-02`: Fastify Auth (`argon2id` + `HttpOnly` cookie) + RBAC API | **P0** | `OPEN` |
| `REG-03` | Persistence & Sync | Data terisolasi per browser (`localStorage`), hilang jika cache dibersihkan, dan tidak sinkron antar HP karyawan–Owner | PostgreSQL bersama + 32 fungsi/trigger SQL + Realtime | `src/data/persist.ts` (`idola-one:data:v1`) | **Kritis**: tidak dapat digunakan multi-perangkat di toko | `TASK-P0-01` & `TASK-P0-03`: PostgreSQL 16 + Fastify API di `dandi-vps` | **P0** | `OPEN` |
| `REG-04` | File Storage | Foto selfie absensi disimpan sebagai base64 di `localStorage` (batas 400k char → kuota browser cepat penuh) | `attendance_repository.dart:72` (bucket `attendance-photos`) | `src/data/attendance.ts:6` (`MAX_PHOTO_CHARS = 400_000`) | **Tinggi**: gagal simpan absensi setelah beberapa hari & tidak bisa dilihat Owner dari perangkat lain | `TASK-P1-01`: kompresi `<= 150 KB` + simpan di `/srv/storage/idola-one/attendance/` | **P0** | `OPEN` |
| `REG-05` | Notifications & Offline | Tidak ada Push Notification (pengganti FCM), Realtime antar-perangkat, maupun offline cache terstruktur | `firebase_messaging`, Supabase Realtime, Drift SQLite | In-memory client only; `NO_SERVICE_WORKER` | **Sedang**: Owner tidak mendapat notifikasi instan saat ada pengajuan/piutang | `TASK-P2-01`: SSE (`LISTEN/NOTIFY`) + PWA Service Worker + Web Push (VAPID) | **P2** | `OPEN` |
| `REG-06` | Receipt Layout | Skala huruf besar pada **Label Cucian** mengecil dari `2×2` (`cols/2`) menjadi `1.5×` (`floor(cols/1.5)`) | `bluetooth_receipt_printer.dart:168` (`GS ! 17`, `columns ~/ 2`) | Dev 2: `src/lib/escpos.ts` (`GS ! 17`, `cols/2`: 16/24 col) + preview `2em` | **Sedang–Tinggi**: label harus terbaca dari jarak 1 meter | Selesai di kode lokal (Dev 2, 14 Golden Master tests PASS); verifikasi pada printer fisik | **P1** | `IMPLEMENTED — PENDING PHYSICAL UAT` |
