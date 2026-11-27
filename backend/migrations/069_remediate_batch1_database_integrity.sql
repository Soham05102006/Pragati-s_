-- Migration 069: Batch 1 Relational Integrity Remediation
-- Remediates DBI-005, DBI-006, DBI-008, DBI-009, DBI-010, DBI-013.
-- Preserves existing valid application behavior without destructive table recreation.

DO $$
BEGIN

  -- =========================================================================
  -- 1. DBI-009: Repair Orphan Attendance and Course Progress Records
  -- =========================================================================
  -- Users 38, 39, 40 (Aisha Menon, Dev Patel, Rohan Iyer) were incorrectly written
  -- as student_id in session_attendance and student_course_progress.
  -- Their verified students.id values are 47, 48, 49.

  UPDATE session_attendance
  SET student_id = CASE student_id
    WHEN 38 THEN 47
    WHEN 39 THEN 48
    WHEN 40 THEN 49
  END
  WHERE student_id IN (38, 39, 40);

  UPDATE student_course_progress
  SET student_id = CASE student_id
    WHEN 38 THEN 47
    WHEN 39 THEN 48
    WHEN 40 THEN 49
  END
  WHERE student_id IN (38, 39, 40);

  -- =========================================================================
  -- 2. DBI-005: Remediate Cross-College Student Department Linkages
  -- =========================================================================
  -- For students linked to a department belonging to another college:
  -- First re-link to the student's own college's department if a matching department exists.
  UPDATE students s
  SET department_id = (
    SELECT d2.id FROM departments d2
    WHERE d2.college_id = s.college_id
      AND (
        LOWER(TRIM(d2.name)) = LOWER(TRIM(s.department))
        OR d2.code = s.department
        OR (LOWER(TRIM(s.department)) IN ('computer science', 'cse', 'cs') AND (d2.code = 'CSE' OR LOWER(d2.name) LIKE '%computer science%'))
        OR (LOWER(TRIM(s.department)) IN ('information technology', 'it') AND (d2.code = 'IT' OR LOWER(d2.name) LIKE '%information technology%'))
      )
    ORDER BY d2.id ASC
    LIMIT 1
  )
  FROM departments d
  WHERE s.department_id = d.id
    AND s.college_id IS NOT NULL
    AND d.college_id IS NOT NULL
    AND s.college_id != d.college_id
    AND EXISTS (
      SELECT 1 FROM departments d2
      WHERE d2.college_id = s.college_id
        AND (
          LOWER(TRIM(d2.name)) = LOWER(TRIM(s.department))
          OR d2.code = s.department
          OR (LOWER(TRIM(s.department)) IN ('computer science', 'cse', 'cs') AND (d2.code = 'CSE' OR LOWER(d2.name) LIKE '%computer science%'))
          OR (LOWER(TRIM(s.department)) IN ('information technology', 'it') AND (d2.code = 'IT' OR LOWER(d2.name) LIKE '%information technology%'))
        )
    );

  -- If no matching department exists in the student's own college, unlink the foreign department_id
  -- to enforce strict multi-tenant isolation, preserving the textual s.department string.
  UPDATE students s
  SET department_id = NULL
  FROM departments d
  WHERE s.department_id = d.id
    AND s.college_id IS NOT NULL
    AND d.college_id IS NOT NULL
    AND s.college_id != d.college_id;

  -- =========================================================================
  -- 3. DBI-008: Enforce Proven Foreign Key Constraints & Supporting Indexes
  -- =========================================================================

  -- session_attendance -> students(id) & live_sessions(id)
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_session_attendance_student'
  ) THEN
    ALTER TABLE session_attendance
      ADD CONSTRAINT fk_session_attendance_student
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_session_attendance_session'
  ) THEN
    ALTER TABLE session_attendance
      ADD CONSTRAINT fk_session_attendance_session
      FOREIGN KEY (session_id) REFERENCES live_sessions(id) ON DELETE CASCADE;
  END IF;

  -- session_participants -> students(id) & live_sessions(id)
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_session_participants_student'
  ) THEN
    ALTER TABLE session_participants
      ADD CONSTRAINT fk_session_participants_student
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_session_participants_session'
  ) THEN
    ALTER TABLE session_participants
      ADD CONSTRAINT fk_session_participants_session
      FOREIGN KEY (session_id) REFERENCES live_sessions(id) ON DELETE CASCADE;
  END IF;

  -- student_course_progress -> students(id)
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_student_course_progress_student'
  ) THEN
    ALTER TABLE student_course_progress
      ADD CONSTRAINT fk_student_course_progress_student
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE;
  END IF;

  -- live_sessions -> users(id) & recruitment_drives(id)
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_live_sessions_mentor'
  ) THEN
    ALTER TABLE live_sessions
      ADD CONSTRAINT fk_live_sessions_mentor
      FOREIGN KEY (mentor_id) REFERENCES users(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_live_sessions_drive'
  ) THEN
    ALTER TABLE live_sessions
      ADD CONSTRAINT fk_live_sessions_drive
      FOREIGN KEY (drive_id) REFERENCES recruitment_drives(id) ON DELETE SET NULL;
  END IF;

  -- =========================================================================
  -- 4. DBI-010: company_team_members UUID Identity Foreign Key
  -- =========================================================================
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_company_team_members_user'
  ) THEN
    ALTER TABLE company_team_members
      ADD CONSTRAINT fk_company_team_members_user
      FOREIGN KEY (user_id) REFERENCES auth_users(uuid_id) ON DELETE SET NULL;
  END IF;

  -- =========================================================================
  -- 5. DBI-013: Primary Key for skill_demand_metrics Base Table
  -- =========================================================================
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE table_schema = CURRENT_SCHEMA
      AND table_name = 'skill_demand_metrics'
      AND constraint_type = 'PRIMARY KEY'
  ) THEN
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = CURRENT_SCHEMA
        AND table_name = 'skill_demand_metrics'
        AND column_name = 'id'
    ) THEN
      ALTER TABLE skill_demand_metrics ADD COLUMN id SERIAL PRIMARY KEY;
    ELSE
      ALTER TABLE skill_demand_metrics ADD PRIMARY KEY (id);
    END IF;
  END IF;

END $$;

-- Supporting Indexes for Foreign Keys
CREATE INDEX IF NOT EXISTS idx_session_attendance_student ON session_attendance(student_id);
CREATE INDEX IF NOT EXISTS idx_session_attendance_session ON session_attendance(session_id);
CREATE INDEX IF NOT EXISTS idx_session_participants_student ON session_participants(student_id);
CREATE INDEX IF NOT EXISTS idx_session_participants_session ON session_participants(session_id);
CREATE INDEX IF NOT EXISTS idx_student_course_progress_student ON student_course_progress(student_id);
CREATE INDEX IF NOT EXISTS idx_live_sessions_mentor ON live_sessions(mentor_id);
CREATE INDEX IF NOT EXISTS idx_live_sessions_drive ON live_sessions(drive_id);
CREATE INDEX IF NOT EXISTS idx_company_team_members_user_id ON company_team_members(user_id);
