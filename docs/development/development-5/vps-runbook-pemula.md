# Panduan Operasional VPS Ramah Pemula — Idola One

Panduan ini ditulis khusus agar Owner dapat memantau, merawat, mencadangkan, dan memulihkan VPS sendiri secara aman tanpa merusak data bisnis maupun project lain di VPS yang sama.

> **PERINGATAN**: Dokumen ini adalah **panduan referensi**, bukan izin menjalankan perubahan pada VPS aktif tanpa persetujuan. Seluruh nilai `<DOMAIN>`, `<VPS_IP>`, `<USER>`, dan `<BACKUP_ID>` adalah placeholder.

## Label Keselamatan Prosedur
- **`[READ-ONLY]`**: Aman dijalankan, hanya membaca status/log.
- **`[LOCAL TESTING]`**: Hanya dijalankan di laptop/lingkungan uji terisolasi.
- **`[SERVER CONFIGURATION]`**: Mengubah konfigurasi server.
- **`[REQUIRES APPROVAL]`**: Wajib persetujuan & jendela kerja jelas.
- **`[HIGH-RISK OPERATION]`**: Berisiko tinggi terhadap ketersediaan/data — wajib backup dulu.

---

## A. Pemeriksaan Rutin (Aman — `[READ-ONLY]`)

### 1. Memeriksa Resource Server (CPU, RAM, Disk) `[READ-ONLY]`
- **Tujuan**: Memastikan VPS tidak kehabisan RAM atau disk.
- **Perintah**:
  ```bash
  uptime && free -h && df -h
  ```
- **Penjelasan**: `uptime` menampilkan beban CPU, `free -h` sisa RAM, `df -h` sisa kapasitas disk.
- **Expected Output**: Penggunaan disk `< 75%` dan RAM tersedia masih cukup (`available > 500M`).
- **Kapan berhenti**: Jika disk `> 90%`, langsung ke Prosedur #14 (Mengatasi Storage Penuh).

### 2. Melihat Status Service `[READ-ONLY]`
- **Perintah**:
  ```bash
  systemctl status caddy --no-pager
  docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
  ```
- **Cara memastikan berhasil**: Caddy `active (running)` dan container `idola-one-web` berstatus `Up ... (healthy)`.

### 3. Melihat Application Log `[READ-ONLY]`
- **Perintah**:
  ```bash
  docker logs --tail 100 idola-one-web
  sudo tail -n 50 /var/log/idola-one/caddy-access.log
  ```

### 4. Memeriksa Kesehatan Database `[READ-ONLY]`
- **Perintah**:
  ```bash
  docker exec idola-one-db pg_isready -U idola_monitor -d idola_one
  ```
- **Expected Output**: `accepting connections`.

---

## B. Persiapan VPS Baru & Instalasi Awal (`[SERVER CONFIGURATION]` / `[REQUIRES APPROVAL]`)

### 5. Persiapan VPS Baru (Ubuntu 24.04 LTS) `[SERVER CONFIGURATION]`
- **Direktori**: `/opt/idola-one/`, `/var/lib/idola-one/`, `/var/log/idola-one/`, `/var/backups/idola-one/`.
- **Langkah**: Update OS (`sudo apt update && sudo apt upgrade -y`), pastikan UFW hanya membuka port `22`, `80`, `443` (`sudo ufw allow 22,80,443/tcp && sudo ufw enable`), buat direktori terpisah dengan permission ketat (`chmod 700 /var/backups/idola-one`).
- **Risiko**: Salah aturan firewall dapat memutus SSH — selalu izinkan port `22` **sebelum** mengaktifkan UFW.

### 6. Persiapan Runtime, Database & Storage `[SERVER CONFIGURATION]`
- Pasang Docker Engine + Docker Compose v2 dan Caddy.
- Salin `.env.example` ke `/opt/idola-one/config/.env`, isi password acak (`openssl rand -hex 32`), lalu kunci izin: `chmod 600 /opt/idola-one/config/.env`.
- Jangan menaruh `.env` atau backup di folder publik web.

### 7. Menjalankan Aplikasi & Auto-Start Setelah Reboot `[REQUIRES APPROVAL]`
- **Perintah**:
  ```bash
  cd /opt/idola-one/app
  docker compose -f infra/docker-compose.selfhosted.yml --env-file /opt/idola-one/config/.env up -d
  ```
- **Auto-start reboot**: Karena `restart: unless-stopped` sudah terpasang di compose dan Docker aktif di systemd (`sudo systemctl enable docker caddy`), aplikasi otomatis menyala kembali setelah VPS reboot.

---

## C. Backup, Verifikasi & Restore Terisolasi

### 8. Membuat Backup Lokal (Uji / Operasional) `[LOCAL TESTING]`
- **Perintah**:
  ```bash
  node scripts/backup-local.mjs --source /path/to/snapshot.json --storage /path/to/storage --dest /path/to/backups
  ```
- **Cara memastikan berhasil**: Output JSON menampilkan `"status":"ok"` dan file `manifest.json` berisi `snapshotSha256`.

### 9. Memeriksa Backup `[READ-ONLY]`
- **Perintah**:
  ```bash
  ls -lh /var/backups/idola-one/
  cat /var/backups/idola-one/<BACKUP_ID>/manifest.json
  ```

### 10. Melakukan Restore Terisolasi `[LOCAL TESTING]` `[HIGH-RISK OPERATION jika di server]`
- **Perintah**:
  ```bash
  node scripts/restore-local.mjs --backup /path/to/backups/<BACKUP_ID> --target /tmp/idola-restore-check
  ```
- **Cara memastikan berhasil**: `"reconciliationOk": true` dan seluruh komponen menunjukkan `"diff": 0`.
- **Aturan Emas**: Jangan pernah mengarahkan `--target` ke folder data aktif atau menyetel `APPLICATION_ENV=production`.

---

## D. Update & Rollback Aplikasi (`[REQUIRES APPROVAL]`)

### 11. Melakukan Update Aplikasi `[REQUIRES APPROVAL]`
1. Buat backup dulu & pastikan manifest valid.
2. Tarik rilis baru yang sudah lulus CI (`git pull origin main`).
3. Build & restart **tanpa** menghapus volume (`docker compose -f infra/docker-compose.selfhosted.yml up -d --build`).
4. Verifikasi `curl -fsS https://<DOMAIN>/health`.

### 12. Melakukan Rollback `[HIGH-RISK OPERATION]`
- **Langkah**: Kembali ke commit rilis sebelumnya (`git checkout <COMMIT_SEBELUMNYA>`), jalankan ulang `docker compose ... up -d --build`, lalu cek `/health`. **Jangan pernah menjalankan `docker compose down -v`** karena flag `-v` menghapus volume database!

---

## E. Troubleshooting Masalah Umum

### 13. Aplikasi Tidak Dapat Dibuka `[READ-ONLY]`
- Cek `systemctl status caddy`, `docker ps`, dan `curl -I http://127.0.0.1:4180/health`. Jika loopback sehat tetapi domain gagal, cek DNS & firewall Helipod port 80/443.

### 14. Database Connection Error `[READ-ONLY]`
- Cek `docker logs --tail 50 idola-one-db`, pastikan `idola-one-db` berada di network `idola_one_internal` yang sama dan `DATABASE_URL` memakai host `idola-one-db` (di Docker) atau `127.0.0.1`.

### 15. Storage / Disk Penuh `[HIGH-RISK OPERATION]`
- Cari pemakan disk terbesar: `sudo du -sh /var/log/* /var/backups/* /var/lib/docker/* 2>/dev/null`.
- Bersihkan **hanya** log lama atau cache build (`journalctl --vacuum-time=7d`). **DILARANG** menjalankan `docker volume prune` atau menghapus folder database/storage.

### 16. SSL Bermasalah `[SERVER CONFIGURATION]`
- Cek `sudo journalctl -u caddy -n 50 --no-pager`. Pastikan port 80 dan 443 terbuka di UFW & Firewall Helipod, lalu `sudo systemctl reload caddy`.

### 17. PWA Masih Memakai Versi Lama `[READ-ONLY]`
- Tutup semua tab `idola-one.my.id`, buka ulang, atau lakukan hard refresh (`Ctrl+Shift+R` / hapus cache situs di pengaturan Chrome Android — **jangan** pilih "Clear site data/localStorage" jika masih dalam mode pratinjau tanpa backend!).
