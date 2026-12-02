-- Migration 062b: Ensure departments.college_id & tenant-scoped uniqueness exist before 063
-- Idempotent prerequisite migration reconciling historical Supabase schema drift
-- so fresh databases, interrupted migrations, and existing deployments share the same schema.

DO $$
DECLARE
  v_dept_oid REGCLASS := to_regclass('departments');
  v_colleges_oid REGCLASS := to_regclass('colleges');
  v_dept_schema TEXT;
  v_colleges_schema TEXT;
  v_col_type TEXT;
  v_has_fk BOOLEAN;
  v_orphan_count INTEGER;
  v_dup_college_code INTEGER;
  v_dup_college_name INTEGER;
  v_dup_global_code INTEGER;
  v_dup_global_name INTEGER;
BEGIN
  IF v_dept_oid IS NULL THEN
    RAISE EXCEPTION 'Migration 062_ensure_departments_college_id prerequisite failed: departments table does not exist in search_path (%)', current_schemas(false);
  END IF;

  IF v_colleges_oid IS NULL THEN
    RAISE EXCEPTION 'Migration 062_ensure_departments_college_id prerequisite failed: colleges table does not exist in search_path (%)', current_schemas(false);
  END IF;

  SELECT n.nspname INTO v_dept_schema
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE c.oid = v_dept_oid;

  SELECT n.nspname INTO v_colleges_schema
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE c.oid = v_colleges_oid;

  -- 1. Verify or add departments.college_id column with integer type
  SELECT format_type(a.atttypid, a.atttypmod)
  INTO v_col_type
  FROM pg_attribute a
  WHERE a.attrelid = v_dept_oid
    AND a.attname = 'college_id'
    AND NOT a.attisdropped;

  IF v_col_type IS NULL THEN
    ALTER TABLE departments ADD COLUMN college_id INTEGER;
  ELSIF v_col_type NOT IN ('integer', 'smallint', 'bigint') THEN
    RAISE EXCEPTION '%.departments.college_id has incompatible type %, expected integer', v_dept_schema, v_col_type;
  END IF;

  -- 2. Verify zero orphaned college_id references before enforcing FK
  SELECT COUNT(*)::int
  INTO v_orphan_count
  FROM departments d
  WHERE d.college_id IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM colleges c WHERE c.id = d.college_id);

  IF v_orphan_count > 0 THEN
    RAISE EXCEPTION 'Cannot enforce departments.college_id FK: % department row(s) reference missing colleges', v_orphan_count;
  END IF;

  -- 3. Verify existing FK referencing colleges(id) rather than assuming ADD COLUMN added it
  SELECT EXISTS (
    SELECT 1
    FROM pg_constraint con
    JOIN pg_attribute att ON att.attrelid = v_dept_oid AND att.attnum = ANY(con.conkey)
    WHERE con.conrelid = v_dept_oid
      AND con.confrelid = v_colleges_oid
      AND con.contype = 'f'
      AND array_length(con.conkey, 1) = 1
      AND att.attname = 'college_id'
  ) INTO v_has_fk;

  IF NOT v_has_fk THEN
    EXECUTE format(
      'ALTER TABLE %I.departments ADD CONSTRAINT fk_departments_college FOREIGN KEY (college_id) REFERENCES %I.colleges(id) ON DELETE CASCADE',
      v_dept_schema,
      v_colleges_schema
    );
  END IF;

  -- 4. Verify uniqueness safety before migrating from global to tenant-scoped uniqueness
  -- Never silently delete, merge, or reassign conflicting rows.
  SELECT COUNT(*)::int INTO v_dup_college_code
  FROM (
    SELECT college_id, UPPER(TRIM(code))
    FROM departments
    WHERE college_id IS NOT NULL
    GROUP BY college_id, UPPER(TRIM(code))
    HAVING COUNT(*) > 1
  ) dup_cc;

  IF v_dup_college_code > 0 THEN
    RAISE EXCEPTION 'Cannot enforce per-college department code uniqueness: % duplicate (college_id, code) group(s) found', v_dup_college_code;
  END IF;

  SELECT COUNT(*)::int INTO v_dup_college_name
  FROM (
    SELECT college_id, LOWER(TRIM(name))
    FROM departments
    WHERE college_id IS NOT NULL
    GROUP BY college_id, LOWER(TRIM(name))
    HAVING COUNT(*) > 1
  ) dup_cn;

  IF v_dup_college_name > 0 THEN
    RAISE EXCEPTION 'Cannot enforce per-college department name uniqueness: % duplicate (college_id, name) group(s) found', v_dup_college_name;
  END IF;

  SELECT COUNT(*)::int INTO v_dup_global_code
  FROM (
    SELECT UPPER(TRIM(code))
    FROM departments
    WHERE college_id IS NULL
    GROUP BY UPPER(TRIM(code))
    HAVING COUNT(*) > 1
  ) dup_gc;

  IF v_dup_global_code > 0 THEN
    RAISE EXCEPTION 'Cannot enforce global department code uniqueness: % duplicate global code group(s) found', v_dup_global_code;
  END IF;

  SELECT COUNT(*)::int INTO v_dup_global_name
  FROM (
    SELECT LOWER(TRIM(name))
    FROM departments
    WHERE college_id IS NULL
    GROUP BY LOWER(TRIM(name))
    HAVING COUNT(*) > 1
  ) dup_gn;

  IF v_dup_global_name > 0 THEN
    RAISE EXCEPTION 'Cannot enforce global department name uniqueness: % duplicate global name group(s) found', v_dup_global_name;
  END IF;

  -- Drop legacy global unique constraints from migration 009 if present
  ALTER TABLE departments DROP CONSTRAINT IF EXISTS uq_departments_code;
  ALTER TABLE departments DROP CONSTRAINT IF EXISTS uq_departments_name;
END $$;

CREATE INDEX IF NOT EXISTS idx_departments_college_id ON departments(college_id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_departments_college_code
  ON departments (college_id, UPPER(TRIM(code)))
  WHERE college_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_departments_college_name
  ON departments (college_id, LOWER(TRIM(name)))
  WHERE college_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_departments_global_code
  ON departments (UPPER(TRIM(code)))
  WHERE college_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_departments_global_name
  ON departments (LOWER(TRIM(name)))
  WHERE college_id IS NULL;
