-- =============================================================================
-- Idola One — Contact Phase A-C: Additive Contact Import Audit Tables
-- =============================================================================
-- STATUS : ADDITIVE & NON-DESTRUCTIVE (CREATE TABLE IF NOT EXISTS).
-- SAFETY : Jangan jalankan otomatis di production tanpa persetujuan & backup.
--          Tidak mengubah atau menghapus tabel existing (customers/orders/etc).
-- =============================================================================

CREATE TABLE IF NOT EXISTS contact_import_batches (
  id TEXT PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
  actor TEXT NOT NULL,
  method TEXT NOT NULL CHECK (method IN ('google_csv', 'vcf', 'excel', 'copy_paste', 'contact_picker', 'manual_bulk')),
  source_label TEXT NOT NULL DEFAULT '',
  total_rows INTEGER NOT NULL DEFAULT 0 CHECK (total_rows >= 0),
  created_count INTEGER NOT NULL DEFAULT 0 CHECK (created_count >= 0),
  updated_count INTEGER NOT NULL DEFAULT 0 CHECK (updated_count >= 0),
  skipped_count INTEGER NOT NULL DEFAULT 0 CHECK (skipped_count >= 0),
  invalid_count INTEGER NOT NULL DEFAULT 0 CHECK (invalid_count >= 0),
  conflict_count INTEGER NOT NULL DEFAULT 0 CHECK (conflict_count >= 0),
  status TEXT NOT NULL CHECK (status IN ('DRAFT', 'VALIDATING', 'READY', 'PROCESSING', 'COMPLETED', 'PARTIAL', 'FAILED', 'CANCELLED')),
  duration_ms INTEGER NOT NULL DEFAULT 0 CHECK (duration_ms >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contact_import_batches_business
  ON contact_import_batches(business_id, created_at DESC);

CREATE TABLE IF NOT EXISTS contact_import_rows (
  id BIGSERIAL PRIMARY KEY,
  batch_id TEXT NOT NULL REFERENCES contact_import_batches(id) ON DELETE RESTRICT,
  line_number INTEGER NOT NULL CHECK (line_number > 0),
  classification TEXT NOT NULL CHECK (classification IN ('NEW', 'EXACT_MATCH', 'PHONE_MATCH', 'POSSIBLE_DUPLICATE', 'CONFLICT', 'INVALID', 'INCOMPLETE')),
  action TEXT NOT NULL CHECK (action IN ('import', 'skip', 'fill_missing', 'update_selected', 'create_separate')),
  customer_id TEXT,
  reason_summary TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contact_import_rows_batch
  ON contact_import_rows(batch_id, line_number ASC);
