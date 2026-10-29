ALTER TABLE assignments
  ADD COLUMN IF NOT EXISTS mentor_id INTEGER REFERENCES mentors(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_assignments_mentor_student
  ON assignments (mentor_id, student_id);
