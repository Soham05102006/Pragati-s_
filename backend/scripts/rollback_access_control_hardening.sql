-- =========================================================
-- EXPLICIT PRIVILEGE ROLLBACK SCRIPT FOR MIGRATION 078
-- (DO NOT REGISTER IN backend/scripts/migrate.js)
--
-- Purpose: Restores the exact pre-078 baseline ACLs observed in the
--          2026-12-03 read-only PostgreSQL security audit if an emergency
--          rollback is explicitly approved.
--
-- Pre-execution requirement inside reviewed transaction:
--   BEGIN;
--   SET LOCAL pragati.confirm_acl_rollback = 'CONFIRM_ACL_ROLLBACK';
--   -- execute this script
--   COMMIT;
-- =========================================================

DO $$
DECLARE
  v_confirm TEXT;
  v_role TEXT;
  v_rel RECORD;
  v_seq RECORD;
  v_proc RECORD;
  v_sig TEXT;
  v_tbl TEXT;
  v_has_anon BOOLEAN := EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon');
  v_has_auth BOOLEAN := EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated');
  v_has_app BOOLEAN := EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'pragati_app');
  v_sensitive_rls_tables TEXT[] := ARRAY[
    'auth_users',
    'auth_otp_codes',
    'email_verification_tokens',
    'password_reset_tokens',
    'student_sessions',
    'email_logs',
    'push_subscriptions',
    'users',
    'students',
    'student_profiles',
    'student_academic_details',
    'student_documents',
    'student_resumes',
    'student_social_links',
    'mentors',
    'mentor_direct_messages',
    'mentor_student_notes',
    'colleges',
    'college_profiles',
    'companies',
    'company_team_members',
    'candidates',
    'departments',
    'placement_drives',
    'recruitment_drives',
    'recruitment_drives_v2',
    'student_nominations',
    'shortlisted_students',
    'student_drive_progress',
    'interviews',
    'interviews_v2',
    'placement_interviews',
    'offers',
    'offers_v2',
    'offer_amendments',
    'disputes',
    'dispute_notes',
    'dispute_admin_audit_logs',
    'admin_audit_log',
    'mentor_admin_audit_logs',
    'generated_reports',
    'report_exports',
    'report_history',
    'support_tickets',
    'notifications',
    'admin_notifications',
    'notification_deliveries',
    'schema_migrations'
  ];
BEGIN
  v_confirm := current_setting('pragati.confirm_acl_rollback', true);
  IF v_confirm IS DISTINCT FROM 'CONFIRM_ACL_ROLLBACK' THEN
    RAISE EXCEPTION 'Rollback aborted: explicit runtime authorization pragati.confirm_acl_rollback = CONFIRM_ACL_ROLLBACK is required';
  END IF;

  -- 1. Disable RLS & drop 078 policies on sensitive tables
  FOREACH v_tbl IN ARRAY v_sensitive_rls_tables
  LOOP
    IF EXISTS (
      SELECT 1
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'
        AND c.relname = v_tbl
        AND c.relkind IN ('r', 'p')
    ) THEN
      EXECUTE format('DROP POLICY IF EXISTS pragati_backend_app_access ON public.%I', v_tbl);
      EXECUTE format('DROP POLICY IF EXISTS pragati_app_read_migrations ON public.%I', v_tbl);
      EXECUTE format('ALTER TABLE public.%I DISABLE ROW LEVEL SECURITY', v_tbl);
    END IF;
  END LOOP;

  -- 2. Restore original schema USAGE
  GRANT USAGE ON SCHEMA public TO PUBLIC;
  IF v_has_anon THEN
    EXECUTE 'GRANT USAGE ON SCHEMA public TO anon';
  END IF;
  IF v_has_auth THEN
    EXECUTE 'GRANT USAGE ON SCHEMA public TO authenticated';
  END IF;

  -- 3. Restore original relation ACLs (arwdDxtm to anon/authenticated) and reset view security_invoker
  FOR v_rel IN
    SELECT c.relname, c.relkind
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
    ORDER BY c.relname
  LOOP
    IF v_rel.relkind = 'v' THEN
      BEGIN
        EXECUTE format('ALTER VIEW public.%I RESET (security_invoker)', v_rel.relname);
      EXCEPTION
        WHEN insufficient_privilege OR feature_not_supported THEN
          NULL;
      END;
    END IF;

    IF v_has_anon THEN
      EXECUTE format(
        'GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.%I TO anon',
        v_rel.relname
      );
    END IF;
    IF v_has_auth THEN
      EXECUTE format(
        'GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.%I TO authenticated',
        v_rel.relname
      );
    END IF;
    IF v_has_app THEN
      EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE public.%I FROM pragati_app', v_rel.relname);
    END IF;
  END LOOP;

  -- 4. Restore sequence ACLs (rwU to anon/authenticated)
  FOR v_seq IN
    SELECT c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind = 'S'
    ORDER BY c.relname
  LOOP
    IF v_has_anon THEN
      EXECUTE format('GRANT USAGE, SELECT, UPDATE ON SEQUENCE public.%I TO anon', v_seq.relname);
    END IF;
    IF v_has_auth THEN
      EXECUTE format('GRANT USAGE, SELECT, UPDATE ON SEQUENCE public.%I TO authenticated', v_seq.relname);
    END IF;
    IF v_has_app THEN
      EXECUTE format('REVOKE ALL PRIVILEGES ON SEQUENCE public.%I FROM pragati_app', v_seq.relname);
    END IF;
  END LOOP;

  -- 5. Restore function/procedure EXECUTE to PUBLIC, anon, authenticated and reset search_path
  FOR v_proc IN
    SELECT
      p.proname,
      p.prokind,
      pg_get_function_identity_arguments(p.oid) AS identity_args
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prokind IN ('f', 'p')
    ORDER BY p.proname
  LOOP
    v_sig := format('public.%I(%s)', v_proc.proname, v_proc.identity_args);
    IF v_proc.prokind = 'p' THEN
      EXECUTE format('GRANT EXECUTE ON PROCEDURE %s TO PUBLIC', v_sig);
      IF v_has_anon THEN
        EXECUTE format('GRANT EXECUTE ON PROCEDURE %s TO anon', v_sig);
      END IF;
      IF v_has_auth THEN
        EXECUTE format('GRANT EXECUTE ON PROCEDURE %s TO authenticated', v_sig);
      END IF;
      IF v_has_app THEN
        EXECUTE format('REVOKE ALL PRIVILEGES ON PROCEDURE %s FROM pragati_app', v_sig);
      END IF;
      BEGIN
        EXECUTE format('ALTER PROCEDURE %s RESET search_path', v_sig);
      EXCEPTION
        WHEN insufficient_privilege THEN NULL;
      END;
    ELSE
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO PUBLIC', v_sig);
      IF v_has_anon THEN
        EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO anon', v_sig);
      END IF;
      IF v_has_auth THEN
        EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', v_sig);
      END IF;
      IF v_has_app THEN
        EXECUTE format('REVOKE ALL PRIVILEGES ON FUNCTION %s FROM pragati_app', v_sig);
      END IF;
      BEGIN
        EXECUTE format('ALTER FUNCTION %s RESET search_path', v_sig);
      EXCEPTION
        WHEN insufficient_privilege THEN NULL;
      END;
    END IF;
  END LOOP;

  -- 6. Restore default privileges for owner roles
  FOR v_role IN
    SELECT r.rolname
    FROM pg_roles r
    WHERE r.rolname = CURRENT_USER
       OR (
         r.rolname IN ('postgres', 'pg_database_owner')
         AND pg_has_role(CURRENT_USER, r.oid, 'MEMBER')
       )
  LOOP
    BEGIN
      IF v_has_app THEN
        EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public REVOKE ALL ON TABLES FROM pragati_app', v_role);
        EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public REVOKE ALL ON SEQUENCES FROM pragati_app', v_role);
        EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM pragati_app', v_role);
      END IF;
      EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO PUBLIC', v_role);
      IF v_has_anon THEN
        EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public GRANT ALL ON TABLES TO anon', v_role);
        EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO anon', v_role);
        EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon', v_role);
      END IF;
      IF v_has_auth THEN
        EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public GRANT ALL ON TABLES TO authenticated', v_role);
        EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO authenticated', v_role);
        EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO authenticated', v_role);
      END IF;
    EXCEPTION
      WHEN insufficient_privilege THEN NULL;
    END;
  END LOOP;

  IF v_has_app THEN
    EXECUTE 'REVOKE ALL ON SCHEMA public FROM pragati_app';
  END IF;
END $$;
