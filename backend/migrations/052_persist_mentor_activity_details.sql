ALTER TABLE assessments
  ADD COLUMN IF NOT EXISTS activity_type VARCHAR(30),
  ADD COLUMN IF NOT EXISTS activity_instructions TEXT,
  ADD COLUMN IF NOT EXISTS assign_to TEXT,
  ADD COLUMN IF NOT EXISTS activity_tags TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS enable_discussion BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS allow_file_submissions BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS add_to_calendar BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_assessments_activity_type_created_by
  ON assessments(activity_type, created_by)
  WHERE activity_type IS NOT NULL;