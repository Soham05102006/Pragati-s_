-- Migration 071: Enforce DBI-005 student-department tenant ownership at database level
-- 1. Reconciles any remaining cross-college or college-less -> college-owned department_id links
--    (e.g., student_id=354 created post-069 with college_id=2 and department_id=2 owned by college 1).
-- 2. Installs triggers preventing future cross-college links on students or invalidating
--    existing student relationships via departments.college_id updates.
--    Global departments (departments.college_id IS NULL) remain supported.

-- Re-link cross-college student to matching department in their own college if one exists
UPDATE students s
SET department_id = (
  SELECT d2.id
  FROM departments d2
  WHERE d2.college_id = s.college_id
    AND (
      LOWER(TRIM(d2.name)) = LOWER(TRIM(s.department))
      OR d2.code = s.department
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
    SELECT 1
    FROM departments d2
    WHERE d2.college_id = s.college_id
      AND (
        LOWER(TRIM(d2.name)) = LOWER(TRIM(s.department))
        OR d2.code = s.department
      )
  );

-- Clear remaining cross-college links (preserving textual s.department)
UPDATE students s
SET department_id = NULL
FROM departments d
WHERE s.department_id = d.id
  AND s.college_id IS NOT NULL
  AND d.college_id IS NOT NULL
  AND s.college_id != d.college_id;

-- Clear links where a student with no college_id references a college-owned department
UPDATE students s
SET department_id = NULL
FROM departments d
WHERE s.department_id = d.id
  AND s.college_id IS NULL
  AND d.college_id IS NOT NULL;

CREATE OR REPLACE FUNCTION enforce_student_department_ownership()
RETURNS TRIGGER AS $$
DECLARE
  v_dept_college_id INTEGER;
BEGIN
  IF NEW.department_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT college_id
  INTO v_dept_college_id
  FROM departments
  WHERE id = NEW.department_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Referenced department % does not exist', NEW.department_id
      USING ERRCODE = '23503';
  END IF;

  -- Global departments (v_dept_college_id IS NULL) are allowed for any student
  IF v_dept_college_id IS NOT NULL THEN
    IF NEW.college_id IS NULL THEN
      RAISE EXCEPTION 'Student without college_id cannot reference college-owned department % (college_id=%)',
        NEW.department_id, v_dept_college_id
        USING ERRCODE = '23514';
    END IF;

    IF NEW.college_id != v_dept_college_id THEN
      RAISE EXCEPTION 'Cross-college department assignment rejected: student college_id=% cannot reference department % (college_id=%)',
        NEW.college_id, NEW.department_id, v_dept_college_id
        USING ERRCODE = '23514';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_students_department_ownership ON students;
CREATE TRIGGER trg_students_department_ownership
  BEFORE INSERT OR UPDATE OF college_id, department_id ON students
  FOR EACH ROW
  EXECUTE FUNCTION enforce_student_department_ownership();

CREATE OR REPLACE FUNCTION guard_department_college_change()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.college_id IS NOT DISTINCT FROM OLD.college_id THEN
    RETURN NEW;
  END IF;

  IF NEW.college_id IS NOT NULL AND EXISTS (
    SELECT 1
    FROM students s
    WHERE s.department_id = NEW.id
      AND (s.college_id IS NULL OR s.college_id != NEW.college_id)
  ) THEN
    RAISE EXCEPTION 'Cannot change department % college_id to %: existing student relationships would become cross-tenant or invalid',
      NEW.id, NEW.college_id
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_departments_college_change_guard ON departments;
CREATE TRIGGER trg_departments_college_change_guard
  BEFORE UPDATE OF college_id ON departments
  FOR EACH ROW
  EXECUTE FUNCTION guard_department_college_change();
