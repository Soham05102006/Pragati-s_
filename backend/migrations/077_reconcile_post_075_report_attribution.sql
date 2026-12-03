-- =========================================================
-- MIGRATION 077: RECONCILE POST-075 REPORT ATTRIBUTION & INTEGRITY
-- Corrective migration for databases where an earlier 075 was already
-- recorded without legacy_created_by, fk_generated_reports_created_by,
-- or ongoing attribution preservation.
-- Contains NO hardcoded production record IDs.
-- =========================================================

-- 1. Ensure legacy_created_by and college_id columns & index exist
ALTER TABLE generated_reports
  ADD COLUMN IF NOT EXISTS legacy_created_by TEXT;

ALTER TABLE generated_reports
  ADD COLUMN IF NOT EXISTS college_id INTEGER REFERENCES colleges(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_generated_reports_college_id
  ON generated_reports(college_id);

-- 2. Backfill legacy_created_by from existing created_by where missing
UPDATE generated_reports
SET legacy_created_by = NULLIF(BTRIM(created_by::text), '')
WHERE (legacy_created_by IS NULL OR BTRIM(legacy_created_by) = '')
  AND created_by IS NOT NULL;

-- 3. Ensure generated_reports.created_by is INTEGER with FK referencing users(id) ON DELETE SET NULL
DO $$
DECLARE
  v_gr_oid REGCLASS := to_regclass('generated_reports');
  v_gr_schema TEXT;
  v_col_type TEXT;
  v_has_fk BOOLEAN;
BEGIN
  IF v_gr_oid IS NULL THEN
    RAISE EXCEPTION 'Migration 077 prerequisite failed: generated_reports table does not exist';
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
    UPDATE generated_reports gr
    SET created_by = resolved.user_id::text
    FROM (
      SELECT gr_inner.id AS report_id, MIN(u.id) AS user_id
      FROM generated_reports gr_inner
      JOIN users u ON LOWER(BTRIM(u.email)) = LOWER(BTRIM(gr_inner.created_by::text))
      WHERE gr_inner.created_by IS NOT NULL
        AND BTRIM(gr_inner.created_by::text) <> ''
        AND NOT (BTRIM(gr_inner.created_by::text) ~ '^[0-9]+$')
      GROUP BY gr_inner.id
      HAVING COUNT(DISTINCT u.id) = 1
    ) resolved
    WHERE gr.id = resolved.report_id;

    UPDATE generated_reports gr
    SET created_by = NULL
    WHERE gr.created_by IS NOT NULL
      AND (
        BTRIM(gr.created_by::text) = ''
        OR NOT (BTRIM(gr.created_by::text) ~ '^[0-9]+$')
        OR BTRIM(gr.created_by::text)::numeric > 2147483647
        OR NOT EXISTS (
          SELECT 1 FROM users u WHERE u.id = BTRIM(gr.created_by::text)::integer
        )
      );

    EXECUTE format(
      'ALTER TABLE %I.generated_reports ALTER COLUMN created_by TYPE INTEGER USING (NULLIF(BTRIM(created_by::text), '''')::INTEGER)',
      v_gr_schema
    );
  ELSE
    -- Clear any orphaned integer created_by before attaching FK (legacy_created_by already preserved above)
    UPDATE generated_reports gr
    SET created_by = NULL
    WHERE gr.created_by IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM users u WHERE u.id = gr.created_by);
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM pg_constraint con
    JOIN pg_attribute att ON att.attrelid = v_gr_oid AND att.attnum = ANY(con.conkey)
    WHERE con.conrelid = v_gr_oid
      AND con.contype = 'f'
      AND array_length(con.conkey, 1) = 1
      AND att.attname = 'created_by'
  ) INTO v_has_fk;

  IF NOT v_has_fk THEN
    EXECUTE format(
      'ALTER TABLE %I.generated_reports ADD CONSTRAINT fk_generated_reports_created_by FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL',
      v_gr_schema
    );
  END IF;
END $$;

-- 4. Unambiguously backfill college_id where still NULL (never overwrites ambiguous or unresolved rows)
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

-- 5. Preserve future & cascading creator attribution via BEFORE INSERT OR UPDATE trigger
CREATE OR REPLACE FUNCTION preserve_generated_report_creator_attribution()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF (NEW.legacy_created_by IS NULL OR BTRIM(NEW.legacy_created_by) = '')
       AND NEW.created_by IS NOT NULL THEN
      NEW.legacy_created_by := NEW.created_by::text;
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.legacy_created_by IS NULL OR BTRIM(NEW.legacy_created_by) = '' THEN
      NEW.legacy_created_by := COALESCE(
        NULLIF(BTRIM(OLD.legacy_created_by), ''),
        CASE
          WHEN COALESCE(NEW.created_by, OLD.created_by) IS NOT NULL
          THEN COALESCE(NEW.created_by, OLD.created_by)::text
          ELSE NULL
        END
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_generated_reports_preserve_creator ON generated_reports;
CREATE TRIGGER trg_generated_reports_preserve_creator
  BEFORE INSERT OR UPDATE ON generated_reports
  FOR EACH ROW
  EXECUTE FUNCTION preserve_generated_report_creator_attribution();
