# Development 3 — Pending Business Decisions (RESOLVED — APPROVED 2026-12-22)

> [!NOTE]
> Seluruh 10 keputusan bisnis (`DEC-301` s.d. `DEC-310`) telah **DISETUJUI OWNER** pada **2026-12-22** sesuai kolom Rekomendasi dan dicatat resmi di [`../../DECISION_LOG.md`](../../DECISION_LOG.md).

| No | ID | Keputusan Disetujui (2026-12-22) | Status |
|---|---|---|---|
| 1 | `DEC-301` | GPS wajib = **OFF (Tidak wajib)** | **APPROVED** |
| 2 | `DEC-302` | Foto selfie = **Tetap wajib** (`<= 150 KB`, retensi `90 hari` saat backend VPS aktif) | **APPROVED** |
| 3 | `DEC-303` | Toleransi keterlambatan = **`10 menit`** (informatif, tanpa potong gaji otomatis) | **APPROVED** |
| 4 | `DEC-304` | Shift lintas tengah malam = **Opsional aktif** (`overnight: true`), default tetap Pagi/Siang | **APPROVED** |
| 5 | `DEC-305` | Absensi offline = **Izinkan antrean lokal `Pending` + review Owner** saat backend dibangun | **APPROVED** |
| 6 | `DEC-306` | Approver koreksi & opname = **Khusus Owner** | **APPROVED** |
| 7 | `DEC-307` | Stok negatif = **Ditolak** | **APPROVED** |
| 8 | `DEC-308` | Automatic stock deduction = **OFF untuk Laundry** (Manual + Stock Opname berkala); BOM opsional khusus POS Minuman | **APPROVED** |
| 9 | `DEC-309` | Approval Stock Opname = **Owner langsung input/verifikasi** (+ Audit) | **APPROVED** |
| 10 | `DEC-310` | Transfer antar-outlet = **Ditunda (`DEFER`)** sampai ada cabang laundry kedua & backend PostgreSQL | **APPROVED** |
