-- Migration 070: Remediate Batch 2 Data Model Inconsistencies
-- Addresses:
--   DBI-002: courses vs training_courses synchronization and missing course 29
--   DBI-012: mentor_projects relational mentor_user_id foreign key and backfill
--   DBI-014: notifications indexing and recipient identity unification

-- 1. DBI-002: Robust Trigger for courses -> training_courses synchronization
CREATE OR REPLACE FUNCTION sync_mentor_course_to_student_learning()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO training_courses (
    source_mentor_course_id,
    title,
    category,
    level,
    duration,
    description,
    status
  )
  VALUES (
    NEW.id,
    NEW.title,
    COALESCE(NULLIF(NEW.category, ''), 'General'),
    COALESCE(NULLIF(NEW.level, ''), 'Beginner'),
    COALESCE(NULLIF(NEW.estimated_duration, ''), '4 weeks'),
    COALESCE(NULLIF(NEW.short_description, ''), NEW.description, 'No description provided'),
    COALESCE(NEW.status, 'draft')
  )
  ON CONFLICT (source_mentor_course_id) DO UPDATE
  SET title = EXCLUDED.title,
      category = EXCLUDED.category,
      level = EXCLUDED.level,
      duration = EXCLUDED.duration,
      description = EXCLUDED.description,
      status = EXCLUDED.status,
      updated_at = NOW();

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Backfill missing course 29 into training_courses
INSERT INTO training_courses (
  source_mentor_course_id,
  title,
  category,
  level,
  duration,
  description,
  status
)
SELECT
  c.id,
  c.title,
  COALESCE(NULLIF(c.category, ''), 'General'),
  COALESCE(NULLIF(c.level, ''), 'Beginner'),
  COALESCE(NULLIF(c.estimated_duration, ''), '4 weeks'),
  COALESCE(NULLIF(c.short_description, ''), c.description, 'No description provided'),
  COALESCE(c.status, 'draft')
FROM courses c
WHERE c.id = 29
ON CONFLICT (source_mentor_course_id) DO UPDATE
SET title = EXCLUDED.title,
    category = EXCLUDED.category,
    level = EXCLUDED.level,
    duration = EXCLUDED.duration,
    description = EXCLUDED.description,
    status = EXCLUDED.status,
    updated_at = NOW();


-- 2. DBI-012: mentor_projects relational link to users(id)
ALTER TABLE mentor_projects
  ADD COLUMN IF NOT EXISTS mentor_user_id INTEGER;

-- Backfill mentor_user_id from numeric created_by string identifiers
UPDATE mentor_projects mp
SET mentor_user_id = mp.created_by::integer
WHERE mp.created_by ~ '^[0-9]+$'
  AND EXISTS (SELECT 1 FROM users u WHERE u.id = mp.created_by::integer)
  AND mp.mentor_user_id IS NULL;

-- Enforce foreign key constraint safely
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'fk_mentor_projects_mentor_user'
      AND table_name = 'mentor_projects'
  ) THEN
    ALTER TABLE mentor_projects
      ADD CONSTRAINT fk_mentor_projects_mentor_user
      FOREIGN KEY (mentor_user_id) REFERENCES users(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_mentor_projects_mentor_user_id
  ON mentor_projects(mentor_user_id);


-- 3. DBI-014: Performance indexes for unified notification lookup by user_id
CREATE INDEX IF NOT EXISTS idx_notifications_user_id
  ON notifications(user_id);

CREATE INDEX IF NOT EXISTS idx_notifications_user_read_created
  ON notifications(user_id, is_read, created_at DESC);
