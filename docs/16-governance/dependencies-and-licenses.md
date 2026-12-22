---
title: Dependency & License Inventory — Idola One
document_id: DOC-GOV-003
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./coding-and-doc-standards.md
  - ../09-security/secure-development-checklist.md
---

# Dependency & License Inventory (`package.json`, Commit `b1b6984`)

## 1. Runtime Dependencies (`dependencies`)

| Package | Version Range | Purpose | Standard License |
|---|---|---|---|
| `react` | `^19.3.1` | Library UI utama | MIT |
| `react-dom` | `^19.3.1` | Renderer DOM React | MIT |
| `react-router` | `^8.5.1` | Client-side routing SPA | MIT |
| `lucide-react` | `^1.73.0` | Ikon vektor UI (`src/lib/icons.ts`) | ISC |

*(Total hanya **4 runtime dependencies** — sangat ringan dan bebas vendor lock-in Supabase/Firebase!)*

## 2. Development Dependencies (`devDependencies`)

| Package | Version Range | Purpose | Standard License |
|---|---|---|---|
| `vite` | `^8.3.8` | Build tool & dev server | MIT |
| `@vitejs/plugin-react` | `^6.3.0` | Integrasi React di Vite | MIT |
| `typescript` | `^7.0.2` | Type checker & kompilasi strict | Apache-2.0 |
| `tailwindcss` & `@tailwindcss/vite` | `^4.3.5` | Framework CSS utility | MIT |
| `vitest` | `^5.1.0` | Test runner (28 suite test) | MIT |
| `oxlint` | `^1.93.0` | Linter performa tinggi | MIT |
| `@types/node`, `@types/react`, `@types/react-dom` | `^26.6.6` / `^19.3.0` | Definisi tipe TypeScript | MIT |

## 3. Kebijakan Pengelolaan Dependency
- Lockfile `package-lock.json` selalu di-commit; instalasi di CI & VPS wajib menggunakan `npm ci`.
- Hindari menambah library berat tanpa kebutuhan bisnis jelas. Untuk Backend Phase B (`TO-BE`), pilih paket minimal & terawat (`fastify`, `pg`/`kysely`, `zod`, `argon2`, `pino`).
