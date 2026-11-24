-- Migration 064: Corrective Migration for Student-Department Tenant Scoping
-- Fixes department_id links to ensure students are strictly linked to their own college's departments.
-- Unlinks any cross-tenant department assignments where student.college_id != department.college_id.
-- Re-links students where exact or fuzzy match exists within the student's own authenticated college.

DO $$
BEGIN
  -- 1. Unlink any cross-tenant department assignments where student and department colleges mismatch
  UPDATE students s
  SET department_id = NULL
  FROM departments d
  WHERE s.department_id = d.id
    AND s.college_id IS NOT NULL
    AND d.college_id IS NOT NULL
    AND s.college_id != d.college_id;

  -- 2. Backfill exact department matches strictly scoped to student's college (deterministic MIN id)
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

  -- 3. Backfill fuzzy department matches strictly scoped to student's college (deterministic MIN id)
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
END $$;

