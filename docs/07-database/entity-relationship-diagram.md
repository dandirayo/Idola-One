---
title: Entity Relationship Diagram (ERD) — Idola One
document_id: DOC-DB-002
version: 1.0.0
status: Verified Against Source
owner: dandirayo
created_at: 2026-12-22
last_updated: 2026-12-22
last_verified_commit: b1b6984
classification: Public
related_documents:
  - ./database-overview.md
  - ./data-dictionary.md
  - ../19-legacy-comparison/database-mapping.md
---

# Entity Relationship Diagram (ERD) — Idola One

- **Status Diagram**: `TO-BE` (berbasis 35 tabel aktual `LaundryApp` + entitas `Idola-One` `src/data/store.ts` + redesign Attendance/Inventory/Auth).
- **Tujuan**: Memvisualisasikan hubungan antar-entitas inti dan kardinalitasnya agar tidak terjadi pelanggaran relasi saat membangun backend maupun migrasi data.

```mermaid
erDiagram
    SHOPS ||--o{ BUSINESSES : owns
    SHOPS ||--o{ PROFILES : has
    SHOPS ||--o{ EMPLOYEES : employs
    SHOPS ||--o{ CUSTOMERS : serves
    SHOPS ||--o{ SERVICES : offers
    SHOPS ||--o{ INVENTORY_ITEMS : stocks
    SHOPS ||--o{ CASH_TRANSACTIONS : records
    SHOPS ||--o{ AUDIT_LOGS : logs

    USERS ||--|| PROFILES : authenticates
    PROFILES }o--o| EMPLOYEES : links
    BUSINESSES ||--o{ BUSINESS_MEMBERS : includes
    EMPLOYEES ||--o{ BUSINESS_MEMBERS : assigned

    CUSTOMERS ||--o{ ORDERS : places
    CUSTOMERS ||--o{ CUSTOMER_POINT_EVENTS : earns
    CUSTOMERS ||--o{ LAUNDRY_PROJECTS : contracts

    ORDERS ||--|{ ORDER_ITEMS : contains
    ORDERS ||--o{ PAYMENTS : receives
    SERVICES ||--o{ ORDER_ITEMS : referenced_by
    ORDER_ITEMS ||--o| ORDER_ITEM_INCENTIVES : grants
    EMPLOYEES ||--o{ ORDER_ITEM_INCENTIVES : receives

    PAYMENTS ||--o| CASH_TRANSACTIONS : syncs_in
    EXPENSES ||--o| CASH_TRANSACTIONS : syncs_out
    PAYROLL_PAYMENTS ||--o| EXPENSES : creates
    INVENTORY_ITEMS ||--o{ INVENTORY_MOVEMENTS : tracks
    INVENTORY_MOVEMENTS ||--o| EXPENSES : purchase_creates

    EMPLOYEES ||--o{ WEEKLY_SHIFTS : scheduled
    EMPLOYEES ||--o{ ATTENDANCE_RECORDS : logs
    EMPLOYEES ||--o{ EMPLOYEE_REQUESTS : submits
    EMPLOYEES ||--o{ PAYROLL_PAYMENTS : paid

    LAUNDRY_PROJECTS ||--o{ LAUNDRY_PROJECT_BATCHES : processed_in
    LAUNDRY_PROJECTS ||--o{ LAUNDRY_PROJECT_PAYMENTS : paid_by
    LAUNDRY_PROJECT_PAYMENTS ||--o| CASH_TRANSACTIONS : syncs_in

    BUSINESSES ||--o{ BUSINESS_DAILY_OPERATIONS : opens
    BUSINESSES ||--o{ POS_PRODUCTS : sells
    BUSINESSES ||--o{ POS_SALES : generates
    POS_SALES ||--|{ POS_SALE_ITEMS : contains
    POS_PRODUCTS ||--o{ POS_SALE_ITEMS : referenced_by
```

## Penjelasan Relasi Kritis
1. **Isolasi Multi-Tenant (`SHOPS` & `BUSINESSES`)**: Seluruh tabel operasional memiliki `shop_id` (dan `business_id` untuk POS/unit usaha). Kueri backend wajib menyertakan filter `shop_id` dari sesi aktif.
2. **Satu Sumber Kas (`CASH_TRANSACTIONS`)**: Pembayaran pesanan (`PAYMENTS`), pembayaran proyek (`LAUNDRY_PROJECT_PAYMENTS`), penjualan POS (`POS_SALES`), serta pengeluaran (`EXPENSES` dari pembelian stok, gaji, insentif, kasbon, operasional) semuanya terhubung lewat `(reference_type, reference_id)` dengan **unique partial index** agar tidak pernah tercatat ganda di buku kas.
3. **Snapshot Harga (`ORDER_ITEMS`)**: Menyimpan `service_name_snapshot` dan `unit_price` terpisah dari master `SERVICES` sehingga perubahan harga master tidak mengubah histori nota lama.
