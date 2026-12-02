-- =========================================================
-- MIGRATION 074: RECONCILE PHASE 4 RUNTIME SCHEMA COLUMNS
-- Adds canonical notification sender/batch columns, student_drive_progress
-- timestamp/shortlist columns, and company offers columns required by
-- production repositories without altering historical applied migrations.
-- =========================================================

-- 1. Notifications sender & batch metadata
ALTER TABLE notifications
  ADD COLUMN IF NOT EXISTS sender_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS batch_id VARCHAR(128),
  ADD COLUMN IF NOT EXISTS recipient_name VARCHAR(255),
  ADD COLUMN IF NOT EXISTS recipient_email VARCHAR(255);

CREATE INDEX IF NOT EXISTS idx_notifications_sender_batch
  ON notifications(sender_id, batch_id, created_at DESC);

-- 2. Student drive progress timestamps & mentor shortlisting flags
ALTER TABLE student_drive_progress
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS mentor_recommendation TEXT,
  ADD COLUMN IF NOT EXISTS is_shortlisted BOOLEAN DEFAULT FALSE;

UPDATE student_drive_progress
SET updated_at = COALESCE(stage_updated_at, created_at, NOW())
WHERE updated_at IS NULL;

-- 3. Offers company ownership & job/salary metadata
ALTER TABLE offers
  ADD COLUMN IF NOT EXISTS company_id INTEGER REFERENCES companies(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS job_title VARCHAR(255),
  ADD COLUMN IF NOT EXISTS salary VARCHAR(100),
  ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS offer_letter_url TEXT;

UPDATE offers o
SET
  company_id = COALESCE(o.company_id, rd.company_id),
  job_title = COALESCE(o.job_title, NULLIF(TRIM(rd.job_title), ''), rd.title),
  salary = COALESCE(o.salary, o.package),
  status = COALESCE(o.status, LOWER(o.offer_status))
FROM recruitment_drives rd
WHERE o.drive_id = rd.id
  AND (
    o.company_id IS NULL
    OR o.job_title IS NULL
    OR o.salary IS NULL
    OR o.status IS NULL
  );

CREATE INDEX IF NOT EXISTS idx_offers_company_id
  ON offers(company_id);
