# Development 1 — Pending Owner Decisions (RESOLVED — APPROVED 2026-12-22)

> [!NOTE]
> Seluruh keputusan bisnis di bawah ini telah **DISETUJUI OWNER** pada **2026-12-22** sesuai rekomendasi dan dicatat resmi di [`../../DECISION_LOG.md`](../../DECISION_LOG.md).

| Decision ID | Topik | Keputusan Disetujui (2026-12-22) | Status |
|---|---|---|---|
| `DEC-001` | **Aturan Minimum 3 kg Kiloan** | Opsi B: Pertahankan `MIN_KG = 3` default + toggle `skipMinKg` | **APPROVED** |
| `DEC-002` | **Strategi Printer Bluetooth** | Tahap 1 RawBT Thermal (`rawbt:base64,...`) → Tahap 2 Thin Wrapper bila perlu | **APPROVED** |
| `DEC-005` | **Kebijakan Absensi & Retensi Foto** | Toleransi `10 menit`, retensi foto `90 hari` saat backend VPS aktif, tanpa potong gaji otomatis | **APPROVED** |
| `DEC-009` | **Kalkulator Uang Kembalian Tunai** | Label `Siap Diambil` + kalkulator kembalian tunai opsional di UI (tanpa ubah akuntansi) + tanpa diskon v1 | **APPROVED** |
| `DEC-012` | **Kebijakan Pembatalan Pesanan Ber-DP** | Pertahankan peringatan konfirmasi UI; pembalikan kas penuh tetap lewat `cancelPayment` / `deleteOrder` (Owner + Audit) | **APPROVED** |
