# Development 1 — Rollback Plan

## Prinsip Rollback Aman

1. **Jangan pernah menjalankan `git reset --hard`, `git clean -fd`, atau `git checkout -- docs/`** karena folder `docs/` memuat hasil konsolidasi dokumentasi Stage 3–9 yang belum di-commit.
2. Rollback perubahan kode Development 1 hanya menargetkan file `src/` yang dimodifikasi di Development 1.
3. Karena Development 1 **tidak mengubah database, schema, migration, server VPS, atau key `localStorage`**, rollback source code bersifat 100% reversibel tanpa kehilangan data operasional.

## Daftar File `src/` yang Terdampak Development 1

- `src/lib/access.ts`
- `src/lib/dashboard.ts`
- `src/data/persist.ts`
- `src/data/store.ts`
- `src/pages/OrderNewPage.tsx`
- `src/pages/OrderDetailPage.tsx`
- `src/data/dev1-regression.test.ts` (file tes baru)

## Prosedur Rollback Lokal (Jika Diperlukan Owner)

1. **Rollback parsial satu file** (contoh `src/data/store.ts`):
   ```bash
   git checkout HEAD -- src/data/store.ts
   ```
2. **Rollback seluruh perubahan kode Development 1** (tanpa menyentuh `docs/`):
   ```bash
   git checkout HEAD -- src/lib/access.ts src/lib/dashboard.ts src/data/persist.ts src/data/store.ts src/pages/OrderNewPage.tsx src/pages/OrderDetailPage.tsx
   rm -f src/data/dev1-regression.test.ts
   ```
3. **Verifikasi pasca-rollback**:
   - Cek `git status --short` memastikan `docs/` tetap utuh dan tidak ada perubahan tak terduga di `src/`.
   - Jalankan ulang `vitest run`, `oxlint src`, dan `vite build`.

## Dampak Data saat Rollback

- **Data `localStorage` (`idola-one:data:v1`)**: Tetap terbaca karena format JSON `STORAGE_VERSION = 2` dan seluruh struktur entitas tidak diubah.
- **Database Produksi / VPS**: Tidak tersentuh oleh Development 1.
