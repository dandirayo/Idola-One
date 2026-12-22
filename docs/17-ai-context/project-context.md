---
title: AI Context — Project Context — Idola One
document_id: DOC-AI-002
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./ai-handoff.md
  - ../04-architecture/architecture-overview.md
---

# Project Context (AI Reference)

- **Repo**: `dandirayo/Idola-One` (`main`, commit `b1b6984`). Referensi operasional legacy (read-only): `dandirayo/LaundryApp` (`75bbb45`).
- **Domain & VPS**: `https://idola-one.my.id` di `dandi-vps` (Ubuntu 24.04, 2 vCPU, 4 GB RAM, 60 GB SSD, Caddy Auto-HTTPS, Docker `mini_vps_net`).
- **Stack Frontend (`IMPLEMENTED`)**: React 19.3, TypeScript 7.0 strict, Vite 8.3, React Router 8.5, Tailwind CSS 4.3, Lucide React, Vitest 5.1, Oxlint 1.9.
- **Stack Backend Target (`PLANNED`)**: Node.js 22 + Fastify + TypeScript + PostgreSQL 16 self-hosted (`shared_postgres`) + local storage `/srv/storage/idola-one`.
- **Evaluasi `AGENTS.md`**: Belum ada file `AGENTS.md` di root repository. Disarankan membuat `AGENTS.md` tipis di root pada sesi berikutnya (`DEC-010`) yang langsung merujuk ke `docs/17-ai-context/ai-handoff.md`.
