# Development 6 — Panduan UAT Manual & Template Sign-Off Owner

> **PENTING**: Seluruh kolom "Hasil Saya", "Status", dan "Owner Approval" di bawah ini **sengaja dikosongkan** untuk diisi langsung oleh Owner setelah pengujian manual di perangkat nyata.

---

## 1. Owner UAT Checklist (Section 51)

| No. | Aktivitas | Langkah Singkat | Expected Result | Hasil Saya | Status |
|---|---|---|---|---|---|
| 1 | Login sebagai Owner | Buka `idola-one.my.id`, pilih akun Owner (`Dandi`) | Masuk ke pemilihan usaha lalu Dashboard | | |
| 2 | Memilih usaha | Pilih usaha Laundry | Data sesuai usaha Laundry | | |
| 3 | Melihat pendapatan & piutang | Cek kartu KPI di Beranda | Nominal sesuai transaksi & piutang | | |
| 4 | Melihat Buku Kas | Buka menu `Buku Kas` | Saldo kas = saldo awal + masuk − keluar | | |
| 5 | Membuka Laporan | Buka `Laporan`, ubah filter tanggal | Data & periode sesuai | | |
| 6 | Melihat Absensi & Stok | Buka `Absensi` & `Stok` | Riwayat hadir & saldo stok akurat | | |
| 7 | Melakukan Approval | Buka `Pengajuan`, setujui 1 pengajuan sintetis | Status berubah & tercatat di `Audit` | | |
| 8 | Ganti ke POS Minuman | Pilih usaha Minuman | Menu berubah ke `POS`, data tidak tercampur | | |
| 9 | Backup JSON | Buka `Backup`, unduh backup | File `idola-one-backup-*.json` terunduh | | |
| 10 | Logout | Buka `Profil` → `Keluar` | Sesi berakhir aman tanpa hapus data bisnis | | |

---

## 2. Cashier UAT Checklist (Section 52 — Uji di HP Android)

1. Login sebagai kasir/karyawan (`Rina`) → pilih usaha Laundry.
2. Buka `Pelanggan` → tambah pelanggan uji sintetis (`Pelanggan Uji UAT`).
3. Buka `Pesanan` → tombol `+ Pesanan Baru` → pilih kiloan (`2 kg`, cek min 3 kg aktif) + 1 layanan satuan.
4. Periksa total (pembulatan Rp500) → simpan dengan pembayaran **Tunai** → isi kolom `Uang diterima` di detail pesanan untuk cek hitung **Kembalian**.
5. Tekan `Cetak Nota` → uji cetak via RawBT (dan uji saat printer dimatikan: transaksi harus tetap tersimpan).
6. Buat pesanan ke-2 dengan **DP**, lalu lakukan **Pelunasan** pada detail pesanan → cek sisa tagihan jadi `Rp0` (`Lunas`).
7. Ubah status `Diterima` → `Diproses` → `Siap Diambil` → `Diambil`, lalu tekan `Cetak Ulang` → pastikan kas/pembayaran tidak bertambah ganda.
8. Logout.

---

## 3. Employee UAT Checklist (Section 53)

1. Login sebagai karyawan (`Rina`).
2. Buka `Absensi` → lakukan `Absen Masuk` dengan selfie uji → pastikan tombol berubah ke `Absen Pulang`.
3. Buka `Jadwal Saya`, `Pesanan`, dan `Stok` → catat 1 pemakaian bahan uji.
4. Pastikan menu khusus Owner (`Buku Kas`, `Audit`, `Backup`, `Gaji`) **tidak bisa dibuka**.
5. Buka `Pengajuan Saya` → buat 1 pengajuan izin uji.
6. Kembali ke `Absensi` → `Absen Pulang` → cek riwayat kehadiran tampil lengkap → Logout.

---

## 4. Physical Printer Side-by-Side UAT Checklist (Section 19)

Gunakan printer Bluetooth yang sama, kertas yang sama (58 mm / 80 mm), dan input transaksi sintetis identik antara `LaundryApp` dan `Idola One` (lihat detail di [`../development-2/physical-printer-uat.md`](../development-2/physical-printer-uat.md)):

| Komponen | LaundryApp | Idola One | Hasil Perbandingan | Status |
|---|---|---|---|---|
| Koneksi Bluetooth & Reconnect | | | | `PENDING PHYSICAL PRINTER UAT` |
| Ukuran Kertas & Lebar Area Cetak | | | | `PENDING PHYSICAL PRINTER UAT` |
| Panjang Nota, Margin & Paper Feed | | | | `PENDING PHYSICAL PRINTER UAT` |
| Ukuran Logo, Font & Ketebalan (Bold) | | | | `PENDING PHYSICAL PRINTER UAT` |
| Jarak Antarbaris, Alignment & Garis Pemisah | | | | `PENDING PHYSICAL PRINTER UAT` |
| Format Tanggal, Posisi Nominal, Total & Footer | | | | `PENDING PHYSICAL PRINTER UAT` |
| Label Laundry & Cetak Ulang | | | | `PENDING PHYSICAL PRINTER UAT` |

---

## 5. User Acceptance Sign-Off Template (Section 54)

| Area | Automated Test | Manual UAT | Owner Approval | Final Status |
|---|---|---|---|---|
| Authentication & Authorization | **PASS (Contract)** | Pending | *(Belum diisi)* | `AUTOMATED VALIDATION COMPLETED — PENDING OWNER UAT` |
| Core Transaction, Payment & Finance | **PASS** | Pending | *(Belum diisi)* | `AUTOMATED VALIDATION COMPLETED — PENDING OWNER UAT` |
| Bluetooth Printer & Exact Receipt | **PASS (Code/ESC-POS)** | Pending Physical | *(Belum diisi)* | `PENDING PHYSICAL PRINTER UAT` |
| Attendance & Inventory | **PASS** | Pending | *(Belum diisi)* | `AUTOMATED VALIDATION COMPLETED — PENDING OWNER UAT` |
| Mobile Experience & PWA | **PASS (Build/Static)** | Pending Device | *(Belum diisi)* | `PENDING DEVICE UAT` |
| Multi-Business/Outlet & Security | **PASS** | Pending | *(Belum diisi)* | `AUTOMATED VALIDATION COMPLETED — PENDING OWNER UAT` |
| Backup, Restore & Self-Hosted VPS | **PASS (Local Drill)** | Pending Staging VPS | *(Belum diisi)* | `PENDING INFRASTRUCTURE VERIFICATION` |
