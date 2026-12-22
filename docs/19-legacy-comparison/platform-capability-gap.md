---
title: Mobile, Web & PWA Platform Capability Gap — Idola One
document_id: DOC-LEG-003
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ../20-printing/printer-architecture-and-compatibility.md
  - ../05-frontend/pwa-architecture.md
---

# Mobile, Web & PWA Platform Capability Gap

Analisis jujur kesenjangan kemampuan antara aplikasi Android native (`LaundryApp`) dan target berbasis web (`Idola-One`).

| Capability | Native (`LaundryApp`) | Website Murni | PWA (+ Service Worker) | Hybrid (Web + RawBT / Thin Wrapper) | Rekomendasi Final |
|---|---|---|---|---|---|
| **Bluetooth Classic Thermal Printer** | Penuh (`print_bluetooth_thermal`) | **Tidak bisa** | **Tidak bisa** (Web Bluetooth hanya BLE) | **Penuh** | **Hybrid** (RawBT tahap awal / Thin Android Wrapper) |
| **Kamera Selfie** | Penuh (`image_picker`) | Didukung via HTTPS (`getUserMedia`) | Didukung | Penuh | Website/PWA (wajib uji fisik HP toko) |
| **Kontak HP** | Langsung (`flutter_contacts`) | Google People API OAuth | Sama | Penuh | Google People API (`src/lib/google-contacts.ts`) |
| **Push Notification** | FCM (Android) | Tidak | Web Push (Android penuh; iOS butuh install PWA) | Penuh | PWA Web Push (VAPID) + Notifikasi In-App |
| **Offline Support** | Drift SQLite | Hanya cache browser | Cache aset + read-only offline banner | Sama | PWA Service Worker (larang cache mutasi) |
| **Distribusi Update** | Manual install APK | **Instan saat refresh** | Instan | **Instan** (wrapper muat URL VPS) | Web / Thin Wrapper |
| **Multi-OS (iOS / Laptop)** | Tidak (Android saja) | **Penuh** | **Penuh** | Android Wrapper + Web di iOS/Laptop | **Web + Android Wrapper khusus toko** |
