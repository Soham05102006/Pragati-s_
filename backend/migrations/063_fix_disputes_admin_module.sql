-- Migration: 063_fix_disputes_admin_module.sql
-- Module: Admin Dispute Management System Hardening & Audit Logging

BEGIN;

-- 1. Create dispute_admin_audit_logs table
CREATE TABLE IF NOT EXISTS dispute_admin_audit_logs (
  id SERIAL PRIMARY KEY,
  dispute_id INTEGER REFERENCES disputes(id) ON DELETE CASCADE,
  actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(50) NOT NULL,
  previous_status VARCHAR(50),
  new_status VARCHAR(50),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Foreign Key referential integrity on disputes(filed_by_id) and disputes(against_id)
-- Allow columns to be nullable so ON DELETE SET NULL functions correctly
ALTER TABLE disputes ALTER COLUMN filed_by_id DROP NOT NULL;
ALTER TABLE disputes ALTER COLUMN against_id DROP NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_disputes_filed_by'
  ) THEN
    ALTER TABLE disputes 
      ADD CONSTRAINT fk_disputes_filed_by 
      FOREIGN KEY (filed_by_id) REFERENCES users(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_disputes_against'
  ) THEN
    ALTER TABLE disputes 
      ADD CONSTRAINT fk_disputes_against 
      FOREIGN KEY (against_id) REFERENCES users(id) ON DELETE SET NULL;
  END IF;
END $$;

-- 3. Expand dispute_type check constraint to accommodate all required categories
ALTER TABLE disputes DROP CONSTRAINT IF EXISTS disputes_dispute_type_check;
ALTER TABLE disputes ADD CONSTRAINT disputes_dispute_type_check 
  CHECK (dispute_type IN ('mentor', 'fraud', 'drive', 'system', 'payment', 'attendance', 'assessment'));

-- 4. Create optimized performance indexes
CREATE INDEX IF NOT EXISTS idx_disputes_created_at 
  ON disputes(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_disputes_status_created_at 
  ON disputes(status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_disputes_filed_by 
  ON disputes(filed_by_id);

CREATE INDEX IF NOT EXISTS idx_disputes_against 
  ON disputes(against_id);

CREATE INDEX IF NOT EXISTS idx_dispute_audit_dispute_id 
  ON dispute_admin_audit_logs(dispute_id);

COMMIT;

