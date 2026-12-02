-- =========================================================
-- MIGRATION 076: RECONCILE DEPARTMENT UNIQUE INDEXES & REPORT ATTRIBUTION
-- 1. Resolves shared DB index-definition drift where uq_departments_college_code
--    and uq_departments_college_name used COALESCE(college_id, 0) instead of
--    normalized partial unique indexes from migration 062.
-- 2. Verifies normalized uniqueness before replacing drifted indexes.
-- 3. Idempotently ensures generated_reports.legacy_created_by & safe backfill
--    on environments that already executed an earlier 075.
-- =========================================================

DO $$
DECLARE
  v_dept_oid REGCLASS := to_regclass('departments');
  v_dept_schema TEXT;
  v_dup_college_code INTEGER;
  v_dup_college_name INTEGER;
  v_dup_global_code INTEGER;
  v_dup_global_name INTEGER;
  v_idx_code_def TEXT;
  v_idx_name_def TEXT;
BEGIN
  IF v_dept_oid IS NULL THEN
    RAISE EXCEPTION 'Migration 076 prerequisite failed: departments table does not exist';
  END IF;

  SELECT n.nspname INTO v_dept_schema
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE c.oid = v_dept_oid;

  -- Verify normalized uniqueness before touching any unique index
  SELECT COUNT(*)::int INTO v_dup_college_code
  FROM (
    SELECT college_id, UPPER(TRIM(code))
    FROM departments
    WHERE college_id IS NOT NULL
    GROUP BY college_id, UPPER(TRIM(code))
    HAVING COUNT(*) > 1
  ) dup_cc;

  IF v_dup_college_code > 0 THEN
    RAISE EXCEPTION 'Migration 076 aborted: % duplicate normalized (college_id, code) group(s) found in departments', v_dup_college_code;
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
    RAISE EXCEPTION 'Migration 076 aborted: % duplicate normalized (college_id, name) group(s) found in departments', v_dup_college_name;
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
    RAISE EXCEPTION 'Migration 076 aborted: % duplicate normalized global code group(s) found in departments', v_dup_global_code;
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
    RAISE EXCEPTION 'Migration 076 aborted: % duplicate normalized global name group(s) found in departments', v_dup_global_name;
  END IF;

  -- Drop legacy global unique constraints if present
  EXECUTE format('ALTER TABLE %I.departments DROP CONSTRAINT IF EXISTS uq_departments_code', v_dept_schema);
  EXECUTE format('ALTER TABLE %I.departments DROP CONSTRAINT IF EXISTS uq_departments_name', v_dept_schema);

  -- Replace uq_departments_college_code ONLY if it does not match canonical normalized partial index
  SELECT pg_get_indexdef(idx.oid) INTO v_idx_code_def
  FROM pg_class idx
  JOIN pg_namespace n ON n.oid = idx.relnamespace
  WHERE n.nspname = v_dept_schema
    AND idx.relname = 'uq_departments_college_code'
    AND idx.relkind = 'i';

  IF v_idx_code_def IS NOT NULL AND (
    v_idx_code_def ILIKE '%coalesce%'
    OR v_idx_code_def NOT ILIKE '%WHERE (college_id IS NOT NULL)%'
    OR v_idx_code_def NOT ILIKE '%upper(%'
  ) THEN
    EXECUTE format('DROP INDEX IF EXISTS %I.uq_departments_college_code', v_dept_schema);
  END IF;

  -- Replace uq_departments_college_name ONLY if it does not match canonical normalized partial index
  SELECT pg_get_indexdef(idx.oid) INTO v_idx_name_def
  FROM pg_class idx
  JOIN pg_namespace n ON n.oid = idx.relnamespace
  WHERE n.nspname = v_dept_schema
    AND idx.relname = 'uq_departments_college_name'
    AND idx.relkind = 'i';

  IF v_idx_name_def IS NOT NULL AND (
    v_idx_name_def ILIKE '%coalesce%'
    OR v_idx_name_def NOT ILIKE '%WHERE (college_id IS NOT NULL)%'
    OR v_idx_name_def NOT ILIKE '%btrim(%'
  ) THEN
    EXECUTE format('DROP INDEX IF EXISTS %I.uq_departments_college_name', v_dept_schema);
  END IF;
END $$;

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

-- Ensure generated_reports legacy attribution column exists even on DBs that ran prior 075
ALTER TABLE generated_reports
  ADD COLUMN IF NOT EXISTS legacy_created_by TEXT;

UPDATE generated_reports
SET legacy_created_by = NULLIF(BTRIM(created_by::text), '')
WHERE legacy_created_by IS NULL
  AND created_by IS NOT NULL;
