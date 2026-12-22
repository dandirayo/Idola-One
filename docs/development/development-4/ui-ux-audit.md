# Development 4A — Complete UI/UX Audit Matrix

Audit seluruh modul aktual `Idola-One` (`a73a84e`) sebelum optimasi Development 4:

| Halaman / Area | Masalah Aktual | Dampak Pengguna | Severity | Rekomendasi Dev 4 | Status |
|---|---|---|---|---|---|
| **Routing & Startup (`router.tsx`)** | 36 halaman di-import eager dalam 1 chunk `694,58 kB` | Startup lebih lambat di HP Android & warning Vite > 500 kB | **High** | Route-based `React.lazy()` + `<Suspense fallback={<PageSkeleton />} />` | **FIXED** |
| **Design Tokens (`index.css`)** | `--color-muted: #8a8a96` hanya 3,43:1 di atas putih (gagal WCAG AA 4,5:1) | Teks label/keterangan sulit dibaca di luar ruangan / layar terang | **High** | Gelapkan `--color-muted` ke `#595966` (6,96:1 di putih, 6,45:1 di canvas) | **FIXED** |
| **App Shell (`AppShell.tsx`)** | Belum ada *Skip to main content*, tidak ada `Escape` tutup drawer HP, belum ada indikator offline | Aksesibilitas keyboard kurang & staf tidak tahu saat sinyal HP putus | **Medium** | Tambah skip link, `Escape` handler drawer, dan `OfflineBanner` | **FIXED** |
| **Pembayaran (`OrderDetailPage.tsx`)** | Belum ada kalkulator uang diterima/kembalian tunai (`DEC-009` approved) & tombol cepat `50%` | Kasir harus hitung kembalian tunai di luar aplikasi saat antrean ramai | **Medium** | Tambah quick amount `50%`/`Lunasi` + input opsional `Uang diterima` → tampil `Kembalian` tanpa ubah kas | **FIXED** |
| **StatCard (`ui.tsx`)** | Angka KPI tidak memakai `tabular-nums` | Angka nominal kurang sejajar secara visual saat dibandingkan | **Low** | Tambah `tabular-nums` pada nilai `StatCard` | **FIXED** |
| **PWA (`manifest.webmanifest`, `index.html`)** | `theme-color` tidak seragam (`#1f1f2e` vs `#1e1e2d`), manifest belum memuat `scope`/`categories`/`maskable` | Pengalaman instalasi PWA Android kurang optimal | **Low** | Selaraskan `#1e1e2d` & lengkapi metadata manifest | **FIXED** |
| **Transaksi (`OrderNewPage.tsx`), Dashboard, Absensi, Stok, Printer** | Sudah responsif & rapi (hasil Dev 1–3); tetap dilindungi tanpa perubahan business logic | Mempertahankan konsistensi operasional | **Protected** | Lindungi 100%, uji regresi & large-data perf | **PROTECTED** |
