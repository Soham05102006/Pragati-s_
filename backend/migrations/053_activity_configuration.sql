ALTER TABLE assessments
  ADD COLUMN IF NOT EXISTS activity_configuration JSONB NOT NULL DEFAULT '{}'::jsonb;
