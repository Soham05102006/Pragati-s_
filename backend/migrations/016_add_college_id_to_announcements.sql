-- Scope announcements to the college that created them.
ALTER TABLE announcements
  ADD COLUMN IF NOT EXISTS college_id INTEGER REFERENCES colleges(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_announcements_college_id ON announcements(college_id);
