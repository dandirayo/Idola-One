# Development 1 — Data Impact Assessment

**Target**: `ZERO DATA LOSS TARGET`, `BACKWARD COMPATIBILITY FIRST`, tidak ada perubahan schema/database produksi.

---

## 1. Evaluasi Dampak per Lapisan Penyimpanan

| Lapisan Data | Terdampak di Dev 1? | Risiko Kehilangan Data | Detail Evaluasi |
|---|---|---|---|
| **Database Produksi (`LaundryApp` Supabase)** | **TIDAK** | **Nihil** | Tidak dihubungi, tidak ada migration, tidak ada perubahan schema atau record |
| **VPS (`dandi-vps`) & File Storage** | **TIDAK** | **Nihil** | Tidak ada deploy, tidak ada perubahan konfigurasi server atau file produksi |
| **Browser `localStorage` (`idola-one:data:v1`)** | **YA — Membaik (Non-Destruktif)** | **Nihil** | Key & `STORAGE_VERSION = 2` tidak berubah. `hydrateState` kini justru **melindungi data `version === 1`** agar tidak terhapus kembali ke `seed`, dan menormalisasi field opsional `null`/hilang tanpa mengubah ID atau nominal finansial |
| **Browser `localStorage` (`idola-one:auto-print`)** | **TIDAK** | **Nihil** | Preferensi cetak otomatis tetap utuh |
| **Browser `localStorage` sesi preview (`auth.tsx`)** | **TIDAK** | **Nihil** | Identitas pengguna existing tetap dapat digunakan tanpa registrasi ulang |
| **In-Memory Idempotency Maps (`store.ts`)** | **YA — Baru (Ephemeral)** | **Nihil** | Hanya menyimpan pemetaan kunci idempotensi sementara di RAM (maks 500 entri) untuk mencegah klik ganda; tidak menulis field baru ke JSON `Order`/`Payment` |

---

## 2. Evaluasi Dampak terhadap Entitas Bisnis Wajib Dipertahankan

- **Pelanggan**: ID lama tidak berubah; pelanggan dengan pesanan tetap tidak bisa dihapus permanen (`deleteCustomer` guard); pelanggan nonaktif tidak bisa dipakai untuk pesanan baru, tetapi seluruh riwayat pesanan dan pembayarannya tetap dapat dibuka.
- **Layanan & Harga**: Snapshot `OrderItem.price` dan `Order.total` pada pesanan lama tidak pernah dihitung ulang ketika harga master diubah.
- **Pesanan & Nomor Nota**: Format `IDL-YYYYMMDD-NNNN` tidak berubah; pesanan yang gagal validasi tidak meninggalkan record parsial.
- **Pembayaran & Piutang**: `addPayment` kini menolak `NaN`, desimal, dan pesanan `cancelled` secara atomik sehingga tidak ada risiko korupsi `order.paid` atau `state.cash`.
- **Buku Kas & Audit Trail**: Seluruh mutasi kas tetap satu sumber kebenaran di `state.cash`; tidak ada auto-cleanup atau modifikasi terhadap record historis.
- **Modul Terlindungi (Printing, Absensi, Inventory, POS, Proyek, Payroll, Pengajuan, Poin, Sampah)**: Kontrak data dan fungsi existing 100% tidak berubah dan seluruh test existing-nya lulus (`280/280`).

---

## 3. Kebutuhan Perubahan Database (Section 21)

**Tidak ada perubahan database yang dieksekusi di Development 1.**
Kebutuhan arsitektur database PostgreSQL 16 (Phase B — `TASK-P0-01` & `TASK-P0-03`) termasuk tabel `idempotency_keys`, row locking `SELECT ... FOR UPDATE`, dan `cash_closings` tetap tercatat sebagai proposal terpisah pada `docs/07-database/` dan `docs/MASTER_DEVELOPMENT_PLAN.md` yang menunggu persetujuan Owner.
