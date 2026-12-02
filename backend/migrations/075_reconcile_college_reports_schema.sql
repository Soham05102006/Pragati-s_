-- =========================================================
-- MIGRATION 075: RECONCILE COLLEGE REPORTS SCHEMA & TENANCY
-- Adds missing report_exports.error_message column (from unlinked 015),
-- adds college_id tenant column to generated_reports with safe backfill,
-- and reconciles generated_reports.created_by type safely.
-- =========================================================

-- 1. Ensure report_exports has error_message column for failed export logging
ALTER TABLE report_exports
  ADD COLUMN IF NOT EXISTS error_message TEXT;

-- 2. Reconcile generated_reports.created_by legacy VARCHAR column safely
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_name = 'generated_reports'
      AND column_name = 'created_by'
      AND data_type = 'character varying'
  ) THEN
    ALTER TABLE generated_reports
      ALTER COLUMN created_by TYPE INTEGER
      USING (
        CASE
          WHEN created_by IS NOT NULL AND BTRIM(created_by) ~ '^[0-9]+$'
          THEN BTRIM(created_by)::INTEGER
          ELSE NULL
        END
      );
  END IF;
END $$;

-- 3. Add college_id tenant ownership column on generated_reports
ALTER TABLE generated_reports
  ADD COLUMN IF NOT EXISTS college_id INTEGER REFERENCES colleges(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_generated_reports_college_id
  ON generated_reports(college_id);

-- Backfill college_id unambiguously for legacy reports linked to a single college user
UPDATE generated_reports gr
SET college_id = src.college_id
FROM (
  SELECT
    u.id AS user_id,
    MIN(c.id) AS college_id
  FROM users u
  JOIN colleges c ON (c.user_id::text = u.auth_user_id::text OR c.user_id = u.id)
  WHERE u.role = 'college'
  GROUP BY u.id
  HAVING COUNT(DISTINCT c.id) = 1
) src
WHERE gr.college_id IS NULL
  AND gr.created_by = src.user_id;
