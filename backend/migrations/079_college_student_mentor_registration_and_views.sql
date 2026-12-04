-- 079_college_student_mentor_registration_and_views.sql
-- Idempotent schema + safe backfill for:
--   1. College ID (colleges.profile_code) uniqueness & backfill
--   2. College-based Student records (student_code, academic_year, registration_status, account_activated_at)
--   3. Dual-source Mentor management (college_id, mentor_code, creation_source, association_type, department, designation, registration_status)
--   4. Request Views tracking (request_views)

-- 1. Colleges: ensure unique alphanumeric profile_code (College ID)
ALTER TABLE colleges
  ADD COLUMN IF NOT EXISTS profile_code VARCHAR(100);

CREATE UNIQUE INDEX IF NOT EXISTS idx_colleges_profile_code_unique
  ON colleges (UPPER(profile_code))
  WHERE profile_code IS NOT NULL AND BTRIM(profile_code) <> '';

UPDATE colleges
SET profile_code = 'UPTO-COL-' || LPAD((1000 + id)::text, 4, '0')
WHERE profile_code IS NULL OR BTRIM(profile_code) = '';

-- 2. Students: registration & activation lifecycle columns + per-college unique Student ID
ALTER TABLE students
  ADD COLUMN IF NOT EXISTS student_code VARCHAR(100),
  ADD COLUMN IF NOT EXISTS academic_year VARCHAR(50),
  ADD COLUMN IF NOT EXISTS registration_status VARCHAR(50) NOT NULL DEFAULT 'Not Registered',
  ADD COLUMN IF NOT EXISTS account_activated_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS idx_students_college_student_code_unique
  ON students (college_id, UPPER(student_code))
  WHERE college_id IS NOT NULL AND student_code IS NOT NULL AND BTRIM(student_code) <> '';

CREATE INDEX IF NOT EXISTS idx_students_reg_status
  ON students (college_id, registration_status);

UPDATE students
SET student_code = COALESCE(NULLIF(BTRIM(enrollment_no), ''), 'STU-' || LPAD(id::text, 4, '0'))
WHERE student_code IS NULL OR BTRIM(student_code) = '';

UPDATE students
SET registration_status = CASE
      WHEN status = 'blocked' THEN 'Disabled'
      WHEN user_id IS NOT NULL THEN 'Account Active'
      ELSE COALESCE(NULLIF(BTRIM(registration_status), ''), 'Not Registered')
    END,
    account_activated_at = CASE
      WHEN user_id IS NOT NULL AND account_activated_at IS NULL THEN COALESCE(verified_at, created_at, NOW())
      ELSE account_activated_at
    END
WHERE registration_status = 'Not Registered' AND (user_id IS NOT NULL OR status = 'blocked');

-- 3. Mentors: dual-source creation (college_admin vs platform_admin) & college/platform association
ALTER TABLE mentors
  ADD COLUMN IF NOT EXISTS college_id INTEGER REFERENCES colleges(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS mentor_code VARCHAR(100),
  ADD COLUMN IF NOT EXISTS creation_source VARCHAR(30) NOT NULL DEFAULT 'platform_admin',
  ADD COLUMN IF NOT EXISTS association_type VARCHAR(30) NOT NULL DEFAULT 'platform',
  ADD COLUMN IF NOT EXISTS department VARCHAR(150),
  ADD COLUMN IF NOT EXISTS designation VARCHAR(150),
  ADD COLUMN IF NOT EXISTS registration_status VARCHAR(50) NOT NULL DEFAULT 'Not Registered',
  ADD COLUMN IF NOT EXISTS created_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS account_activated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS disabled_reason TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_mentors_mentor_code_unique
  ON mentors (UPPER(mentor_code))
  WHERE mentor_code IS NOT NULL AND BTRIM(mentor_code) <> '';

CREATE INDEX IF NOT EXISTS idx_mentors_college_id
  ON mentors (college_id);

CREATE INDEX IF NOT EXISTS idx_mentors_college_reg_status
  ON mentors (college_id, registration_status);

CREATE INDEX IF NOT EXISTS idx_mentors_source_assoc
  ON mentors (creation_source, association_type);

UPDATE mentors
SET mentor_code = CASE
      WHEN college_id IS NOT NULL THEN 'MNT-COL-' || LPAD((1000 + id)::text, 4, '0')
      ELSE 'MNT-PLT-' || LPAD((1000 + id)::text, 4, '0')
    END
WHERE mentor_code IS NULL OR BTRIM(mentor_code) = '';

UPDATE mentors
SET registration_status = CASE
      WHEN is_active = FALSE THEN 'Disabled'
      WHEN user_id IS NOT NULL THEN 'Account Active'
      ELSE COALESCE(NULLIF(BTRIM(registration_status), ''), 'Not Registered')
    END,
    account_activated_at = CASE
      WHEN user_id IS NOT NULL AND account_activated_at IS NULL THEN COALESCE(created_at, NOW())
      ELSE account_activated_at
    END
WHERE registration_status = 'Not Registered' AND (user_id IS NOT NULL OR is_active = FALSE);

-- 4. Request Views tracking table (unique authorized recipient views)
CREATE TABLE IF NOT EXISTS request_views (
  id SERIAL PRIMARY KEY,
  request_id INTEGER NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  viewer_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  viewer_role VARCHAR(32) NOT NULL,
  first_viewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_viewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (request_id, viewer_user_id)
);

CREATE INDEX IF NOT EXISTS idx_request_views_request_id
  ON request_views (request_id);

CREATE INDEX IF NOT EXISTS idx_request_views_viewer_user_id
  ON request_views (viewer_user_id);

