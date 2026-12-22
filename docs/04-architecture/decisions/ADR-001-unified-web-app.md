---
title: ADR-001 — Menyatukan Aplikasi Android & Dashboard Web Menjadi Satu Web App
document_id: DOC-ADR-001
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-11-16
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./README.md
  - ../../99-archive/01-PRD.md
  - ../../99-archive/04-BACKEND.md
---

# ADR-001: Menyatukan Aplikasi Android & Dashboard Web Menjadi Satu Web App

- **ADR ID**: `ADR-001`
- **Date**: `2026-11-16`
- **Status**: `Accepted` (`OWNER CONFIRMED`)

## Context & Problem
Pada repo `LaundryApp`, operasional terbagi menjadi aplikasi Flutter Android (`laundry_app_flutter`) dan dashboard web khusus owner (`admin_dashboard_web`). Pemisahan ini menyebabkan kerja ganda, fitur web tertinggal jauh dari Android, distribusi rilis lambat lewat APK manual, dan keterbatasan hanya di Android.

## Options Considered
1. Mempertahankan Flutter Android + melengkapi `admin_dashboard_web` terpisah.
2. Membangun **satu aplikasi web responsif** (`Idola-One`, React + TypeScript + Vite) untuk seluruh peran (Owner, Karyawan Laundry, Kasir POS) dalam satu repo & satu branch `main`.

## Decision & Rationale
Memilih **Opsi 2** (`Idola-One`). Perbedaan tampilan antar peran diatur melalui shell berbasis peran dan jenis usaha (`src/lib/access.ts`), bukan dengan memisah repo atau branch.

## Advantages, Disadvantages & Consequences
- **Advantages**: Satu basis kode, update instan tanpa instal APK, Owner punya fitur 100% setara di laptop & HP, mendukung Android/iOS/Desktop.
- **Disadvantages**: Browser murni tidak mendukung Bluetooth Classic SPP untuk printer thermal toko.
- **Consequences**: Wajib menyediakan jalur cetak hybrid (RawBT atau Thin Android Wrapper) pada Phase C agar paritas cetak dengan `LaundryApp` tetap terjaga (lihat [20-printing/printer-architecture-and-compatibility.md](../../20-printing/printer-architecture-and-compatibility.md)).
