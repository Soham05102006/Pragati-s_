-- =========================================================
-- EXPLICITLY APPROVED MANUAL RECOVERY SCRIPT (DO NOT REGISTER IN migrate.js)
-- Target: Shared Supabase generated_reports.id = 1
-- Context: Older migration 075 executed externally on 2026-12-02 20:18:39 UTC,
-- converting generated_reports.created_by (VARCHAR email matching users.id=1 /
-- colleges.id=1 1:1) to INTEGER NULL and leaving college_id NULL.
--
-- Pre-execution requirements:
--   1. Migration 076 and 077 must be applied first (so legacy_created_by exists).
--   2. Fresh database snapshot/backup taken.
--   3. Explicit team/owner sign-off obtained before executing.
--   4. Explicitly set runtime authorization inside the reviewed transaction before executing:
--        SET LOCAL pragati.confirm_report_recovery = 'APPROVE_REPORT_1_RECOVERY';
-- =========================================================

DO $$
DECLARE
  v_auth_confirm TEXT;
  v_report_created_at TIMESTAMPTZ;
  v_cur_created_by INTEGER;
  v_cur_college_id INTEGER;
  v_user_email TEXT;
  v_college_email TEXT;
  v_user_created_at TIMESTAMPTZ;
  v_college_created_at TIMESTAMPTZ;
BEGIN
  v_auth_confirm := current_setting('pragati.confirm_report_recovery', true);
  IF v_auth_confirm IS DISTINCT FROM 'APPROVE_REPORT_1_RECOVERY' THEN
    RAISE EXCEPTION 'Recovery aborted: explicit runtime authorization pragati.confirm_report_recovery = APPROVE_REPORT_1_RECOVERY is required';
  END IF;
  SELECT created_at, created_by, college_id
  INTO v_report_created_at, v_cur_created_by, v_cur_college_id
  FROM generated_reports
  WHERE id = 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Recovery aborted: generated_reports.id = 1 does not exist';
  END IF;

  IF v_report_created_at <> '2026-10-14T15:52:56.926Z'::timestamptz THEN
    RAISE EXCEPTION 'Recovery aborted: generated_reports.id = 1 created_at (%) does not match 2026-10-14T15:52:56.926Z', v_report_created_at;
  END IF;

  IF v_cur_created_by IS NOT NULL OR v_cur_college_id IS NOT NULL THEN
    RAISE EXCEPTION 'Recovery aborted: generated_reports.id = 1 already has created_by=% and college_id=%', v_cur_created_by, v_cur_college_id;
  END IF;

  SELECT u.email, u.created_at
  INTO v_user_email, v_user_created_at
  FROM users u
  WHERE u.id = 1 AND u.role = 'college' AND u.auth_user_id = 1;

  SELECT c.email, c.created_at
  INTO v_college_email, v_college_created_at
  FROM colleges c
  WHERE c.id = 1 AND c.user_id = 1;

  IF v_user_email IS NULL OR v_college_email IS NULL THEN
    RAISE EXCEPTION 'Recovery aborted: verified users.id = 1 / colleges.id = 1 identity not found';
  END IF;

  IF LOWER(BTRIM(v_user_email)) <> LOWER(BTRIM(v_college_email)) THEN
    RAISE EXCEPTION 'Recovery aborted: users.id = 1 email and colleges.id = 1 email do not match';
  END IF;

  IF v_user_created_at <> v_report_created_at OR v_college_created_at <> v_report_created_at THEN
    RAISE EXCEPTION 'Recovery aborted: identity timestamps do not match historical 2026-10-14T15:52:56.926Z evidence';
  END IF;

  UPDATE generated_reports
  SET
    created_by = 1,
    college_id = 1,
    legacy_created_by = COALESCE(NULLIF(BTRIM(legacy_created_by), ''), BTRIM(v_user_email))
  WHERE id = 1
    AND created_by IS NULL
    AND college_id IS NULL;
END $$;
