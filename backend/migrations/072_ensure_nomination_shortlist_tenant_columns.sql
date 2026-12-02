-- Migration 072: Ensure student_nominations & shortlisted_students tenant/drive columns exist
-- Reconciles collegeStudentNominations.sql with collegeNominations.model.js and collegeShortlists.model.js
-- safely across fresh databases, pragati_test, and existing Supabase deployments.

DO $$
DECLARE
  v_nom_oid REGCLASS := to_regclass('student_nominations');
  v_short_oid REGCLASS := to_regclass('shortlisted_students');
  v_colleges_oid REGCLASS := to_regclass('colleges');
  v_nom_schema TEXT;
  v_short_schema TEXT;
  v_colleges_schema TEXT;
  v_has_nom_fk BOOLEAN;
  v_has_short_fk BOOLEAN;
BEGIN
  IF v_nom_oid IS NULL OR v_short_oid IS NULL OR v_colleges_oid IS NULL THEN
    RAISE EXCEPTION 'Migration 072 prerequisite missing (student_nominations/shortlisted_students/colleges) in search_path (%)', current_schemas(false);
  END IF;

  SELECT n.nspname INTO v_nom_schema FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.oid = v_nom_oid;
  SELECT n.nspname INTO v_short_schema FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.oid = v_short_oid;
  SELECT n.nspname INTO v_colleges_schema FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.oid = v_colleges_oid;

  -- 1. Add missing columns idempotently
  ALTER TABLE student_nominations ADD COLUMN IF NOT EXISTS college_id INTEGER;
  ALTER TABLE student_nominations ADD COLUMN IF NOT EXISTS drive_id INTEGER;
  ALTER TABLE shortlisted_students ADD COLUMN IF NOT EXISTS college_id INTEGER;

  -- 2. Backfill student_nominations.college_id from students.college_id where missing
  UPDATE student_nominations n
  SET college_id = s.college_id
  FROM students s
  WHERE n.college_id IS NULL
    AND n.student_id = s.id
    AND s.college_id IS NOT NULL;

  -- 3. Backfill shortlisted_students.college_id from student_nominations then students where missing
  UPDATE shortlisted_students ss
  SET college_id = COALESCE(n.college_id, s.college_id)
  FROM student_nominations n
  LEFT JOIN students s ON s.id = n.student_id
  WHERE ss.college_id IS NULL
    AND ss.nomination_id = n.id
    AND COALESCE(n.college_id, s.college_id) IS NOT NULL;

  UPDATE shortlisted_students ss
  SET college_id = s.college_id
  FROM students s
  WHERE ss.college_id IS NULL
    AND ss.student_id = s.id
    AND s.college_id IS NOT NULL;

  -- 4. Verify/attach FK from student_nominations.college_id -> colleges(id)
  SELECT EXISTS (
    SELECT 1
    FROM pg_constraint con
    JOIN pg_attribute att ON att.attrelid = v_nom_oid AND att.attnum = ANY(con.conkey)
    WHERE con.conrelid = v_nom_oid
      AND con.confrelid = v_colleges_oid
      AND con.contype = 'f'
      AND array_length(con.conkey, 1) = 1
      AND att.attname = 'college_id'
  ) INTO v_has_nom_fk;

  IF NOT v_has_nom_fk THEN
    EXECUTE format(
      'ALTER TABLE %I.student_nominations ADD CONSTRAINT fk_student_nominations_college FOREIGN KEY (college_id) REFERENCES %I.colleges(id) ON DELETE CASCADE',
      v_nom_schema,
      v_colleges_schema
    );
  END IF;

  -- 5. Verify/attach FK from shortlisted_students.college_id -> colleges(id)
  SELECT EXISTS (
    SELECT 1
    FROM pg_constraint con
    JOIN pg_attribute att ON att.attrelid = v_short_oid AND att.attnum = ANY(con.conkey)
    WHERE con.conrelid = v_short_oid
      AND con.confrelid = v_colleges_oid
      AND con.contype = 'f'
      AND array_length(con.conkey, 1) = 1
      AND att.attname = 'college_id'
  ) INTO v_has_short_fk;

  IF NOT v_has_short_fk THEN
    EXECUTE format(
      'ALTER TABLE %I.shortlisted_students ADD CONSTRAINT fk_shortlisted_students_college FOREIGN KEY (college_id) REFERENCES %I.colleges(id) ON DELETE CASCADE',
      v_short_schema,
      v_colleges_schema
    );
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_student_nominations_college_id ON student_nominations(college_id);
CREATE INDEX IF NOT EXISTS idx_student_nominations_drive_id ON student_nominations(drive_id);
CREATE INDEX IF NOT EXISTS idx_shortlisted_students_college_id ON shortlisted_students(college_id);
