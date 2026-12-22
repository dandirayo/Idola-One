# Development 3 — Baseline & Safety Checkpoint (Immutable)

> [!IMPORTANT]
> Snapshot ini direkam **sebelum** perubahan source code Development 3 dilakukan. Seluruh hasil Development 1 dan Development 2 dipertahankan utuh.

---

## 1. Verifikasi Kondisi Pasca Development 1 & Development 2

| Item | Status Aktual |
|---|---|
| **Primary Repository** | `dandirayo/Idola-One` (`main`, HEAD `b1b6984910c8067994116bdabe4915c65ee4ab10`) |
| **Legacy Reference (Read-Only)** | `dandirayo/LaundryApp` (`main`, HEAD `75bbb45e996e316649ca4781ec311f1768251cdb`, `0` perubahan) |
| **Development 1 Status** | **COMPLETE & VERIFIED (Local)** — 0 regresi, semua guard inti aktif |
| **Development 2 Status** | **`IMPLEMENTED — PENDING PHYSICAL PRINTER VERIFICATION`** — status dipertahankan jujur; seluruh 21 tes ESC/POS & failure simulation lulus |
| **Branching Decision (Section 5)** | Tetap di `main` tanpa `git stash`/`reset`/`checkout` agar pekerjaan Stage 3–9, Dev 1, dan Dev 2 yang belum di-commit tidak hilang |
| **Vitest Suite Baseline** | **31/31 test files PASS, 318/318 tests PASS** |
| **Oxlint (`src/`) Baseline** | **0 errors, 0 warnings** (122 file) |
| **Vite Build Baseline** | **PASS** (1,81s, JS `668,28 kB`; 1 existing chunk warning > 500 kB) |
| **TypeScript (`tsc -b`)** | **BLOCKED** di Termux Android ARM64 (`@typescript/typescript-android-arm64` tidak tersedia) |
| **Database / VPS / Production** | Tidak tersentuh; 0 risiko kehilangan data |

---

## 2. Inventaris Modul Absensi & Stok Sebelum Development 3

### A. Modul Absensi Existing (`Idola-One`)
- `src/lib/shifts.ts`: Jadwal mingguan (`Senin = 0..6`), `LATE_TOLERANCE_MIN = 10`, `shiftPresets` (`libur`, `pagi`, `siang`), `validateSlot` (hanya hari sama), `lateMinutes`.
- `src/data/attendance.ts`: `setShift`, `todayAttendance`, `checkIn`, `checkOut`, `MAX_PHOTO_CHARS = 400_000`.
- `src/data/store.ts`: `AttendanceRecord`, `ShiftRow`, `completeRequest('forgot_attendance')`.
- `src/data/admin.ts`: `deleteAttendance` (dengan alasan + Trash + Audit).
- `src/pages/MyAttendancePage.tsx`, `src/pages/AttendancePage.tsx`, `src/pages/ShiftsPage.tsx`, `src/pages/MyShiftsPage.tsx`.

### B. Modul Stok Existing (`Idola-One`)
- `src/data/store.ts`: `InventoryItem` (`id`, `name`, `unit`, `stock`, `min`), `StockMovement` (`id`, `itemId`, `type: 'IN'|'OUT'|'ADJ'`, `qty`, `note`, `at`), `buyStock`, `consumeStock`, `adjustStock`.
- `src/data/admin.ts`: `addInventoryItem`, `updateInventoryItem`, `deleteInventoryItem` (diblokir bila ada mutasi), `inventoryUsage`.
- `src/pages/InventoryPage.tsx`.

### C. Relasi & Risiko Regresi yang Wajib Dilindungi
- `buyStock` terhubung ke `state.expenses` (`category: 'Stok'`) dan `state.cash` (`expenseCash`) — **tidak boleh menghasilkan kas keluar ganda atau mematahkan `admin.test.ts` / `inventory.test.ts`**.
- `consumeStock` terhubung ke `state.notifications` (saat melewati batas `min`) — **harus tetap terpicu tepat sekali saat melintasi batas minimum**.
- `AttendanceRecord` & `ShiftRow` diuji oleh `shifts.test.ts`, `domains.test.ts`, `requests.test.ts`, `admin.test.ts`, `dev1-regression.test.ts` — **seluruh kontrak existing wajib dipertahankan 100%**.
- Modul transaksi laundry, pembayaran, kas, dan printer (`escpos.ts`, `printer.ts`, `PrintDialog.tsx`, `receipt.ts`) **tidak boleh tersentuh atau terpengaruh**.
