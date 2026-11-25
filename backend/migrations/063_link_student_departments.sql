-- Migration 063: Link Students to Departments
-- Adds department_id foreign key to students table and backfills based on existing department names/codes.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = CURRENT_SCHEMA AND table_name = 'students' AND column_name = 'department_id'
  ) THEN
    ALTER TABLE students ADD COLUMN department_id INTEGER REFERENCES departments(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_students_department_id ON students(department_id);
CREATE INDEX IF NOT EXISTS idx_students_college_dept ON students(college_id, department_id);

-- Backfill exact matches (strictly scoped to the student's college)
UPDATE students s
SET department_id = d.id
FROM departments d
WHERE s.department_id IS NULL
  AND s.department IS NOT NULL
  AND s.college_id IS NOT NULL
  AND d.college_id IS NOT NULL
  AND s.college_id = d.college_id
  AND LOWER(TRIM(s.department)) = LOWER(TRIM(d.name))
  AND d.id = (
    SELECT MIN(d2.id) FROM departments d2
    WHERE d2.college_id = s.college_id
      AND LOWER(TRIM(d2.name)) = LOWER(TRIM(s.department))
  );

-- Backfill abbreviation / fuzzy matches (strictly scoped to the student's college)
UPDATE students s
SET department_id = d.id
FROM departments d
WHERE s.department_id IS NULL
  AND s.department IS NOT NULL
  AND s.college_id IS NOT NULL
  AND d.college_id IS NOT NULL
  AND s.college_id = d.college_id
  AND (
    (LOWER(TRIM(s.department)) IN ('computer science', 'cse', 'cs') AND (d.code = 'CSE' OR LOWER(d.name) LIKE '%computer science engineering%'))
    OR (LOWER(TRIM(s.department)) IN ('information technology', 'it') AND (d.code = 'IT' OR LOWER(d.name) LIKE '%information technology%'))
    OR (LOWER(TRIM(s.department)) IN ('mechanical', 'mechanical engineering', 'me') AND (d.code LIKE 'ME%' OR LOWER(d.name) LIKE '%mechanical%'))
    OR (LOWER(TRIM(s.department)) IN ('civil', 'civil engineering') AND LOWER(d.name) LIKE '%civil%')
    OR (LOWER(TRIM(s.department)) IN ('csbm', 'computer science and business management') AND LOWER(d.name) LIKE '%business management%')
  )
  AND d.id = (
    SELECT MIN(d2.id) FROM departments d2
    WHERE d2.college_id = s.college_id
      AND (
        (LOWER(TRIM(s.department)) IN ('computer science', 'cse', 'cs') AND (d2.code = 'CSE' OR LOWER(d2.name) LIKE '%computer science engineering%'))
        OR (LOWER(TRIM(s.department)) IN ('information technology', 'it') AND (d2.code = 'IT' OR LOWER(d2.name) LIKE '%information technology%'))
        OR (LOWER(TRIM(s.department)) IN ('mechanical', 'mechanical engineering', 'me') AND (d2.code LIKE 'ME%' OR LOWER(d2.name) LIKE '%mechanical%'))
        OR (LOWER(TRIM(s.department)) IN ('civil', 'civil engineering') AND LOWER(d2.name) LIKE '%civil%')
        OR (LOWER(TRIM(s.department)) IN ('csbm', 'computer science and business management') AND LOWER(d2.name) LIKE '%business management%')
      )
  );

