---
title: Cross-Repository Comparison & Objective Scoring (LaundryApp vs Idola One)
document_id: DOC-LEG-001
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ../FEATURE_PARITY_MATRIX.md
  - ../REGRESSION_REGISTER.md
  - ./database-mapping.md
  - ./platform-capability-gap.md
  - ./legacy-retirement-plan.md
---

# Cross-Repository Comparison & Scoring (`LaundryApp` vs `Idola-One`)

Rekaman permanen hasil **Stage 2B** yang membandingkan **`dandirayo/LaundryApp`** (commit `75bbb45`, operasional baseline) dengan **`dandirayo/Idola-One`** (commit `b1b6984`, target web).

## 1. Perbandingan Ringkas Arsitektur & Stack

| Dimensi | `LaundryApp` (`75bbb45`) | `Idola-One` (`b1b6984`) | Pendekatan Terbaik (`Best of Both`) |
|---|---|---|---|
| **Basis Kode** | 2 codebase terpisah (Flutter Android + `admin_dashboard_web` React) | 1 codebase unified React 19 + TS strict + Vite 8 | **`Idola-One`** (hapus kerja ganda) |
| **Backend & DB** | Supabase PostgreSQL (35 tabel, 32 SQL RPC/trigger, RLS, 2 Edge Functions) | Belum ada (`localStorage` preview) | **Gabungkan**: Skema & integritas SQL `LaundryApp` di PostgreSQL 16 + Fastify API di `dandi-vps` |
| **Printing Thermal** | Native Android Bluetooth Classic (`print_bluetooth_thermal`, ESC/POS, logo `GS v 0`, Label 2×2 `GS ! 17`) | Browser `window.print()` CSS | **Pertahankan spesifikasi ESC/POS `LaundryApp`** + jalur hybrid RawBT/Wrapper |
| **Kontrol Admin** | Soft delete `deleted_at` terbatas, tanpa Trash UI | Sampah (`/trash`), pembalikan kas atomik (uji 300 langkah), Backup UI, Audit lengkap | **`Idola-One`** |
| **Absensi & Inventory** | Storage server + `FOR UPDATE`, tapi schema lama punya keterbatasan | UI lebih rapi, tapi masih client-only | **Redesign keduanya** (`18-roadmap/attendance-and-inventory-redesign.md`) |

## 2. Objective Comparative Scoring (Cakupan Bukti: 95% Bobot; Performance = `UNVERIFIED`)

| Category | Weight | `LaundryApp` | `Idola-One` (AS-IS) | Winner |
|---|---:|---:|---:|---|
| Business Functionality | 20% | 4.0 | 4.5 *(UI/Logic)* | Idola One |
| Transaction Accuracy & Data Integrity | 20% | 4.5 | 2.5 *(client-only)* | LaundryApp |
| Printer & Hardware Reliability | 15% | 4.5 | 1.5 | LaundryApp |
| User Experience | 10% | 3.5 | 4.5 *(kecuali cetak)* | Idola One |
| Security & Access Control | 10% | 3.5 | 1.5 | LaundryApp |
| Reliability & Recovery | 10% | 3.5 | 2.0 | LaundryApp |
| Software Architecture | 5% | 3.0 | 4.5 | Idola One |
| Performance | 5% | `UNVERIFIED` | `UNVERIFIED` | `UNVERIFIED` |
| Maintainability & Documentation | 5% | 3.5 | 4.0 | Idola One |
| **Skor Ternormalisasi (dari 95% bobot)** | **95%** | **3.92 / 5.00** | **2.87 / 5.00** | *Operasional hari ini: LaundryApp; Fondasi jangka panjang: Idola-One* |
