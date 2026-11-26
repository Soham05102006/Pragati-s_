-- Creates a departments row for every department a college has configured
-- (colleges.departments) that has no matching row. Without a row, the
-- department list shows it as "Configured · Read only" and it cannot be edited.
-- Name matching uses the same normalisation and aliases as
-- college.department.models.js so only truly unmatched names are inserted.

WITH configured AS (
  SELECT
    college.id AS college_id,
    TRIM(item.department_name) AS dept_name,
    item.position
  FROM colleges college
  CROSS JOIN LATERAL UNNEST(college.departments)
    WITH ORDINALITY AS item(department_name, position)
  WHERE NULLIF(TRIM(item.department_name), '') IS NOT NULL
),

configured_key AS (
  SELECT
    c.college_id,
    c.dept_name,
    c.position,
    CASE
      WHEN n IN ('computerscience', 'computerscienceengineering', 'cs') THEN 'computerscience'
      WHEN n IN ('informationtechnology', 'it') THEN 'informationtechnology'
      WHEN n IN ('mechanical', 'mechanicalengineering') THEN 'mechanical'
      ELSE n
    END AS k
  FROM (
    SELECT
      configured.*,
      REGEXP_REPLACE(LOWER(TRIM(dept_name)), '[^a-z0-9]', '', 'g') AS n
    FROM configured
  ) c
),

department_key AS (
  SELECT
    d.id,
    d.college_id,
    CASE
      WHEN n IN ('computerscience', 'computerscienceengineering', 'cs') THEN 'computerscience'
      WHEN n IN ('informationtechnology', 'it') THEN 'informationtechnology'
      WHEN n IN ('mechanical', 'mechanicalengineering') THEN 'mechanical'
      ELSE n
    END AS k
  FROM (
    SELECT
      departments.id,
      departments.college_id,
      REGEXP_REPLACE(LOWER(TRIM(COALESCE(departments.name, ''))), '[^a-z0-9]', '', 'g') AS n
    FROM departments
  ) d
),

missing AS (
  SELECT ck.*
  FROM configured_key ck
  WHERE NOT EXISTS (
    SELECT 1
    FROM department_key dk
    WHERE (dk.college_id = ck.college_id OR dk.college_id IS NULL)
      AND dk.k = ck.k
  )
)

INSERT INTO departments (name, code, college_id, is_active)
SELECT
  m.dept_name,
  COALESCE(
    NULLIF(
      LEFT(
        UPPER(REGEXP_REPLACE(
          (SELECT string_agg(LEFT(w, 1), '') FROM regexp_split_to_table(m.dept_name, '\s+') AS w),
          '[^A-Za-z0-9]', '', 'g')),
        8),
      ''),
    'D'
  ) || LPAD(m.college_id::text, 3, '0') || m.position::text,
  m.college_id,
  TRUE
FROM missing m
ON CONFLICT DO NOTHING;
