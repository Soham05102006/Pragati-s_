-- =========================================================
-- MIGRATION 073: ADD COLLEGE_ID TO PLACEMENT_DRIVES FOR TENANT OWNERSHIP
-- Ensures college-created placement drives record their owning college_id
-- while preserving legacy/company-created drives (college_id IS NULL).
-- =========================================================

ALTER TABLE placement_drives
  ADD COLUMN IF NOT EXISTS college_id INTEGER REFERENCES colleges(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_placement_drives_college_id
  ON placement_drives(college_id);
