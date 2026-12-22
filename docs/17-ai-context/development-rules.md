---
title: AI Context — Development Rules — Idola One
document_id: DOC-AI-006
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ../16-governance/coding-and-doc-standards.md
  - ../09-security/secure-development-checklist.md
---

# Development Rules (AI Agent Mandatory Protocol)

1. **Baca Konteks Dulu**: Sebelum menulis kode, baca `ai-handoff.md`, `critical-constraints.md`, `DECISION_LOG.md`, dan `PROGRESS_TRACKER.md`.
2. **Jangan Mengasumsikan**: Jika ada keputusan di `DECISION_LOG.md` yang masih `PENDING` dan memengaruhi kode, konfirmasi ke Owner dulu.
3. **Verifikasi Wajib**: Jalankan `npm run lint`, `npm test`, dan `npm run build` setelah setiap perubahan kode. Jangan pernah melaporkan selesai dengan status test gagal atau `UNVERIFIED` yang diklaim lulus.
4. **Update Dokumentasi**: Setiap perubahan fitur/schema/API/RBAC wajib memperbarui dokumen terdampak sesuai tabel di `16-governance/coding-and-doc-standards.md` serta `PROGRESS_TRACKER.md`.
5. **Disiplin Git**: Gunakan Conventional Commits; jangan `git push` atau deploy produksi tanpa persetujuan eksplisit Owner; jangan pernah commit `.env`, secret, atau data pelanggan asli.
