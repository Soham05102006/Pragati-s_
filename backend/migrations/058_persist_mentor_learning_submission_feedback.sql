ALTER TABLE quiz_attempts
  ADD COLUMN IF NOT EXISTS mentor_feedback TEXT;

ALTER TABLE activity_submissions
  ADD COLUMN IF NOT EXISTS mentor_feedback TEXT;
