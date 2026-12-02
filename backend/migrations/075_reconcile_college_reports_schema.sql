-- =========================================================
-- MIGRATION 075: RECONCILE COLLEGE REPORTS SCHEMA & TENANCY
-- 1. Adds missing report_exports.error_message column.
-- 2. Preserves generated_reports.created_by raw attribution in legacy_created_by
--    BEFORE converting created_by to INTEGER.
-- 3. Safely resolves numeric user IDs and unambiguous email identifiers to
--    verified users.id and colleges.id; ambiguous or unresolved identifiers
--    remain NULL for created_by/college_id (never exposed across tenants)
--    while keeping legacy_created_by intact.
-- =========================================================

-- 1. Ensure report_exports has error_message column for failed export logging
ALTER TABLE report_exports
  ADD COLUMN IF NOT EXISTS error_message TEXT;

-- 2. Preserve original creator attribution before any type conversion
ALTER TABLE generated_reports
  ADD COLUMN IF NOT EXISTS legacy_created_by TEXT;

UPDATE generated_reports
SET legacy_created_by = NULLIF(BTRIM(created_by::text), '')
WHERE legacy_created_by IS NULL
  AND created_by IS NOT NULL;

-- 3. Safely resolve and convert legacy VARCHAR created_by -> INTEGER referencing users(id)
DO $$
DECLARE
  v_gr_oid REGCLASS := to_regclass('generated_reports');
  v_gr_schema TEXT;
  v_col_type TEXT;
  v_has_fk BOOLEAN;
BEGIN
  IF v_gr_oid IS NULL THEN
    RAISE EXCEPTION 'Migration 075 prerequisite failed: generated_reports table does not exist';
  END IF;

  SELECT n.nspname INTO v_gr_schema
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE c.oid = v_gr_oid;

  SELECT format_type(a.atttypid, a.atttypmod)
  INTO v_col_type
  FROM pg_attribute a
  WHERE a.attrelid = v_gr_oid
    AND a.attname = 'created_by'
    AND NOT a.attisdropped;

  IF v_col_type IS NOT NULL AND v_col_type NOT IN ('integer', 'smallint', 'bigint') THEN
    -- A) Resolve non-numeric email identifiers ONLY when they match exactly ONE user
    UPDATE generated_reports gr
    SET created_by = resolved.user_id::text
    FROM (
      SELECT
        gr_inner.id AS report_id,
        MIN(u.id) AS user_id
      FROM generated_reports gr_inner
      JOIN users u ON LOWER(BTRIM(u.email)) = LOWER(BTRIM(gr_inner.created_by::text))
      WHERE gr_inner.created_by IS NOT NULL
        AND BTRIM(gr_inner.created_by::text) <> ''
        AND NOT (BTRIM(gr_inner.created_by::text) ~ '^[0-9]+$')
      GROUP BY gr_inner.id
      HAVING COUNT(DISTINCT u.id) = 1
    ) resolved
    WHERE gr.id = resolved.report_id;

    -- B) Null out remaining unresolvable / ambiguous non-numeric strings,
    --    integer-overflow numbers, or numeric IDs without an existing users(id)
    UPDATE generated_reports gr
    SET created_by = NULL
    WHERE gr.created_by IS NOT NULL
      AND (
        BTRIM(gr.created_by::text) = ''
        OR NOT (BTRIM(gr.created_by::text) ~ '^[0-9]+$')
        OR BTRIM(gr.created_by::text)::numeric > 2147483647
        OR NOT EXISTS (
          SELECT 1
          FROM users u
          WHERE u.id = BTRIM(gr.created_by::text)::integer
        )
      );

    -- C) Safe integer cast (every remaining non-null value is a verified users.id)
    EXECUTE format(
      'ALTER TABLE %I.generated_reports ALTER COLUMN created_by TYPE INTEGER USING (NULLIF(BTRIM(created_by::text), '''')::INTEGER)',
      v_gr_schema
    );
  END IF;

  -- D) Attach FK referencing users(id) ON DELETE SET NULL if absent and safe
  SELECT EXISTS (
    SELECT 1
    FROM pg_constraint con
    JOIN pg_attribute att ON att.attrelid = v_gr_oid AND att.attnum = ANY(con.conkey)
    WHERE con.conrelid = v_gr_oid
      AND con.contype = 'f'
      AND array_length(con.conkey, 1) = 1
      AND att.attname = 'created_by'
  ) INTO v_has_fk;

  IF NOT v_has_fk AND NOT EXISTS (
    SELECT 1 FROM generated_reports gr
    WHERE gr.created_by IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM users u WHERE u.id = gr.created_by)
  ) THEN
    EXECUTE format(
      'ALTER TABLE %I.generated_reports ADD CONSTRAINT fk_generated_reports_created_by FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL',
      v_gr_schema
    );
  END IF;
END $$;

-- 4. Add college_id tenant ownership column on generated_reports
ALTER TABLE generated_reports
  ADD COLUMN IF NOT EXISTS college_id INTEGER REFERENCES colleges(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_generated_reports_college_id
  ON generated_reports(college_id);

-- 5A. Backfill college_id unambiguously via verified college user mapping
UPDATE generated_reports gr
SET college_id = src.college_id
FROM (
  SELECT
    u.id AS user_id,
    MIN(c.id) AS college_id
  FROM users u
  JOIN colleges c ON (c.user_id::text = u.auth_user_id::text OR c.user_id = u.id)
  WHERE u.role = 'college'
  GROUP BY u.id
  HAVING COUNT(DISTINCT c.id) = 1
) src
WHERE gr.college_id IS NULL
  AND gr.created_by = src.user_id;

-- 5B. Backfill college_id via unambiguous colleges.email match ONLY when created_by could not resolve
--     to a user AND the matched college does not share an ambiguous user_id with multiple colleges
UPDATE generated_reports gr
SET college_id = src.college_id
FROM (
  SELECT
    gr_inner.id AS report_id,
    MIN(c.id) AS college_id
  FROM generated_reports gr_inner
  JOIN colleges c ON LOWER(BTRIM(c.email)) = LOWER(BTRIM(gr_inner.legacy_created_by))
  WHERE gr_inner.college_id IS NULL
    AND gr_inner.created_by IS NULL
    AND gr_inner.legacy_created_by IS NOT NULL
    AND (
      c.user_id IS NULL
      OR NOT EXISTS (
        SELECT 1 FROM colleges c_dup WHERE c_dup.user_id = c.user_id AND c_dup.id <> c.id
      )
    )
  GROUP BY gr_inner.id
  HAVING COUNT(DISTINCT c.id) = 1
) src
WHERE gr.id = src.report_id
  AND gr.college_id IS NULL;
