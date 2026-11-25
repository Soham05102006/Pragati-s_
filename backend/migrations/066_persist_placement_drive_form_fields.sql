ALTER TABLE placement_drives
  ADD COLUMN IF NOT EXISTS location VARCHAR(255) NOT NULL DEFAULT 'Bangalore',
  ADD COLUMN IF NOT EXISTS hiring_process TEXT NOT NULL DEFAULT '';

ALTER TABLE drive_eligibility
  ADD COLUMN IF NOT EXISTS eligible_courses VARCHAR(255)[] NOT NULL DEFAULT ARRAY[]::VARCHAR(255)[],
  ADD COLUMN IF NOT EXISTS eligible_batches VARCHAR(255)[] NOT NULL DEFAULT ARRAY[]::VARCHAR(255)[],
  ADD COLUMN IF NOT EXISTS skills TEXT NOT NULL DEFAULT '';

ALTER TABLE placement_drives
  DROP CONSTRAINT IF EXISTS placement_drives_status_check;

ALTER TABLE placement_drives
  ADD CONSTRAINT placement_drives_status_check
  CHECK (status IN ('Upcoming', 'Open', 'Closed', 'Completed', 'Cancelled'));
