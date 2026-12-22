---
title: Planned REST API Endpoint & Error Specification (TO-BE) — Idola One
document_id: DOC-API-002
version: 1.0.0
status: Draft
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./api-overview.md
  - ../06-backend/business-logic-and-validation.md
  - ../09-security/authentication-authorization.md
---

# Planned REST API Endpoint & Error Specification (`TO-BE` — Belum Diimplementasikan)

> **Status Klasifikasi (`PLANNED` / `TO-BE`)**: Seluruh endpoint di bawah merupakan rancangan target untuk **Phase B** (pengganti PostgREST/RPC/Edge Functions `LaundryApp`). Belum ada endpoint yang aktif di source code commit `b1b6984`.

## 1. Katalog Endpoint Rancangan (`/api/v1`)

| API ID | Method & Endpoint | Modul | Auth / Role | Pengganti Legacy / Sumber Aturan |
|---|---|---|---|---|
| `API-SYS-01` | `GET /api/v1/health` | System | Publik (minimal info) | Healthcheck Caddy/Docker |
| `API-AUT-01` | `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/change-password` | Auth | Publik (`login`) / Authenticated | Pengganti Supabase Auth |
| `API-AUT-02` | `POST /employees/:id/account`, `PATCH /employees/:id/status` | Auth/HR | **Owner Only** | Pengganti Edge Function `create-employee-user` |
| `API-BIZ-01` | `GET /businesses`, `POST /businesses`, `PATCH /businesses/:id`, `PUT /businesses/:id/members` | Business | Authenticated (`GET`) / **Owner** | `BusinessManagePage.tsx` |
| `API-CUS-01` | `GET/POST /customers`, `GET/PATCH /customers/:id`, `GET /customers/:id/points` | Customer | Laundry (`owner`/`employee`) | `CustomersPage.tsx`, `points.ts` |
| `API-SRV-01` | `GET /services`, `POST/PATCH/DELETE /services/:id`, `POST/PATCH/DELETE /service-categories` | Service | Read: Laundry / Write: **Owner** | `ServicesPage.tsx` |
| `API-ORD-01` | `GET /orders`, `POST /orders` *(Idempotency-Key)*, `GET /orders/:id` | Order | Laundry (`owner`/`employee`) | RPC `create_laundry_order`, `orders.ts` |
| `API-ORD-02` | `PATCH /orders/:id/status`, `PATCH /orders/:id/kilo-services`, `DELETE /orders/:id` *(alasan wajib)* | Order | Status: Laundry / Kilo & Delete: **Owner** | `nextStatuses`, `KiloEditor`, `admin.ts` |
| `API-PAY-01` | `POST /orders/:id/payments` *(Idempotency-Key)*, `PATCH /payments/:id`, `DELETE /payments/:id` | Payment | Create: Laundry / Correct & Delete: **Owner** | `record_order_payment`, `owner_correct_order_payment` |
| `API-CSH-01` | `GET /cashbook`, `POST /cashbook/manual`, `DELETE /cashbook/:id`, `POST /cashbook/closings` | Cash | **Owner** *(pengeluaran operasional: sesuai izin)* | `CashbookPage.tsx`, `cash_closings` |
| `API-INV-01` | `GET /inventory`, `POST /inventory/items`, `POST /inventory/movements` *(PURCHASE/USAGE/WASTE/OPNAME)* | Inventory | Usage: Laundry / Master, Purchase, Opname: **Owner** | Redesign Inventory + `FOR UPDATE` |
| `API-ATT-01` | `POST /attendance/check-in`, `POST /attendance/check-out` *(multipart selfie)*, `GET /attendance`, `PATCH /attendance/:id`, `GET /files/attendance/:id` | Attendance | Check-in/out: Karyawan / Koreksi: **Owner** | Redesign Attendance + proteksi file |
| `API-REQ-01` | `GET/POST /requests`, `PATCH /requests/:id/review` | Requests | Create: Karyawan / Review: **Owner** | `RequestsPage.tsx`, `requests.ts` |
| `API-PAYR-01` | `GET /payroll`, `POST /payroll/pay-salary`, `POST /payroll/pay-incentive`, `DELETE /payroll/:id` | Payroll | **Owner** | `PayrollPage.tsx`, `payroll.ts` |
| `API-PRJ-01` | `GET/POST/PATCH/DELETE /projects`, `POST/DELETE /projects/:id/batches`, `POST/DELETE /projects/:id/payments` | Projects | **Owner** | `ProjectsPage.tsx`, `projects.ts` |
| `API-POS-01` | `POST /pos/day/open`, `POST /pos/day/close`, `GET/POST/PATCH /pos/products`, `GET/POST /pos/sales` | POS | Beverage (`owner`/`employee`) | `Pos*Page.tsx`, `pos.ts` |
| `API-RPT-01` | `GET /reports/summary`, `GET /reports/export.csv`, `GET /audit`, `GET /trash`, `POST /trash/:id/restore` | Reports/Audit | **Owner** *(laporan pembayaran harian: Laundry)* | `ReportsPage`, `AuditPage`, `TrashPage` |
| `API-EVT-01` | `GET /events` *(SSE)*, `GET /notifications`, `POST /notifications/subscribe` | Realtime/Push | Authenticated | PG `LISTEN/NOTIFY` + Web Push |

## 2. Standar Response & Kode Error

```json
{
  "error": {
    "code": "PAYMENT_EXCEEDS_TOTAL",
    "message": "Total pembayaran tidak boleh melebihi tagihan pesanan.",
    "requestId": "req_01J..."
  }
}
```

| HTTP Status | Error Code Contoh | Arti |
|---|---|---|
| `400` | `VALIDATION_ERROR`, `INSUFFICIENT_STOCK`, `PAYMENT_EXCEEDS_TOTAL` | Input atau aturan bisnis tidak terpenuhi |
| `401` | `UNAUTHENTICATED`, `SESSION_EXPIRED` | Belum login atau sesi habis |
| `403` | `FORBIDDEN_ROLE`, `ACCOUNT_INACTIVE`, `BUSINESS_ACCESS_DENIED` | Tidak punya hak peran/unit usaha |
| `404` | `RESOURCE_NOT_FOUND` | Data tidak ditemukan di `shop_id` pengguna |
| `409` | `DUPLICATE_IDEMPOTENCY_KEY`, `VERSION_CONFLICT`, `RESTORE_CONFLICT` | Bentrok submit ganda / edit bersamaan / pulihkan Sampah |
| `429` | `RATE_LIMITED` | Terlalu banyak percobaan (khususnya `/auth/login`) |
| `500` | `INTERNAL_ERROR` | Error server tak terduga (detail hanya di server log) |
