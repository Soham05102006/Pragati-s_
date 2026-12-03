-- Migration 078: Least-Privilege PostgreSQL Access Control & Selective Defense-in-Depth RLS
-- Remediates public schema over-privilege exposure (anon / authenticated / PUBLIC) while
-- preserving all Express backend operations across Student, Mentor, College, Company, and Admin modules.
-- Idempotent across vanilla PostgreSQL (local/disposable DBs) and managed PostgreSQL (Supabase).

-- 1. Provision dedicated non-login, non-bypassrls runtime role template (no hardcoded password).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'pragati_app') THEN
    CREATE ROLE pragati_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
  ELSE
    ALTER ROLE pragati_app WITH NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
  END IF;
EXCEPTION
  WHEN insufficient_privilege THEN
    RAISE NOTICE 'Skipping pragati_app role creation/alteration due to insufficient privileges';
END $$;

-- 2. Lock down public schema access for untrusted / generic roles while keeping USAGE for pragati_app.
REVOKE ALL ON SCHEMA public FROM PUBLIC;

DO $$
DECLARE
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
  IF v_has_anon THEN
    EXECUTE 'REVOKE ALL ON SCHEMA public FROM anon';
  END IF;
  IF v_has_auth THEN
    EXECUTE 'REVOKE ALL ON SCHEMA public FROM authenticated';
  END IF;
  IF v_has_app THEN
    EXECUTE 'GRANT USAGE ON SCHEMA public TO pragati_app';
  END IF;

  -- 3. Revoke PUBLIC / anon / authenticated privileges from every table, partitioned table, view, and matview.
  --    Grant least-privilege runtime DML (no TRUNCATE/TRIGGER/REFERENCES/DDL) to pragati_app.
  FOR v_rel IN
    SELECT c.relname, c.relkind
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
    ORDER BY c.relname
  LOOP
    EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE public.%I FROM PUBLIC', v_rel.relname);
    IF v_has_anon THEN
      EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE public.%I FROM anon', v_rel.relname);
    END IF;
    IF v_has_auth THEN
      EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE public.%I FROM authenticated', v_rel.relname);
    END IF;

    IF v_rel.relkind = 'v' THEN
      BEGIN
        EXECUTE format('ALTER VIEW public.%I SET (security_invoker = true)', v_rel.relname);
      EXCEPTION
        WHEN insufficient_privilege OR feature_not_supported THEN
          RAISE NOTICE 'Could not set security_invoker on view %', v_rel.relname;
      END;
    END IF;

    IF v_has_app THEN
      IF v_rel.relname = 'schema_migrations' OR v_rel.relkind IN ('v', 'm') THEN
        EXECUTE format('GRANT SELECT ON TABLE public.%I TO pragati_app', v_rel.relname);
      ELSE
        EXECUTE format(
          'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO pragati_app',
          v_rel.relname
        );
      END IF;
    END IF;
  END LOOP;

  -- 4. Revoke PUBLIC / anon / authenticated privileges on all sequences; grant USAGE, SELECT to pragati_app.
  FOR v_seq IN
    SELECT c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind = 'S'
    ORDER BY c.relname
  LOOP
    EXECUTE format('REVOKE ALL PRIVILEGES ON SEQUENCE public.%I FROM PUBLIC', v_seq.relname);
    IF v_has_anon THEN
      EXECUTE format('REVOKE ALL PRIVILEGES ON SEQUENCE public.%I FROM anon', v_seq.relname);
    END IF;
    IF v_has_auth THEN
      EXECUTE format('REVOKE ALL PRIVILEGES ON SEQUENCE public.%I FROM authenticated', v_seq.relname);
    END IF;
    IF v_has_app THEN
      EXECUTE format('GRANT USAGE, SELECT ON SEQUENCE public.%I TO pragati_app', v_seq.relname);
    END IF;
  END LOOP;

  -- 5. Revoke PUBLIC / anon / authenticated EXECUTE on all functions & procedures and lock search_path.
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
      EXECUTE format('REVOKE ALL PRIVILEGES ON PROCEDURE %s FROM PUBLIC', v_sig);
      IF v_has_anon THEN
        EXECUTE format('REVOKE ALL PRIVILEGES ON PROCEDURE %s FROM anon', v_sig);
      END IF;
      IF v_has_auth THEN
        EXECUTE format('REVOKE ALL PRIVILEGES ON PROCEDURE %s FROM authenticated', v_sig);
      END IF;
      IF v_has_app THEN
        EXECUTE format('GRANT EXECUTE ON PROCEDURE %s TO pragati_app', v_sig);
      END IF;
      BEGIN
        EXECUTE format('ALTER PROCEDURE %s SET search_path = public, pg_temp', v_sig);
      EXCEPTION
        WHEN insufficient_privilege THEN
          RAISE NOTICE 'Skipping search_path hardening on procedure %', v_sig;
      END;
    ELSE
      EXECUTE format('REVOKE ALL PRIVILEGES ON FUNCTION %s FROM PUBLIC', v_sig);
      IF v_has_anon THEN
        EXECUTE format('REVOKE ALL PRIVILEGES ON FUNCTION %s FROM anon', v_sig);
      END IF;
      IF v_has_auth THEN
        EXECUTE format('REVOKE ALL PRIVILEGES ON FUNCTION %s FROM authenticated', v_sig);
      END IF;
      IF v_has_app THEN
        EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO pragati_app', v_sig);
      END IF;
      BEGIN
        EXECUTE format('ALTER FUNCTION %s SET search_path = public, pg_temp', v_sig);
      EXCEPTION
        WHEN insufficient_privilege THEN
          RAISE NOTICE 'Skipping search_path hardening on function %', v_sig;
      END;
    END IF;
  END LOOP;

  -- 6. Secure future objects via default privileges for current executing / member owner roles.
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
      EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public REVOKE ALL ON TABLES FROM PUBLIC', v_role);
      EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public REVOKE ALL ON SEQUENCES FROM PUBLIC', v_role);
      EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM PUBLIC', v_role);
      IF v_has_anon THEN
        EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public REVOKE ALL ON TABLES FROM anon', v_role);
        EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon', v_role);
        EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon', v_role);
      END IF;
      IF v_has_auth THEN
        EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public REVOKE ALL ON TABLES FROM authenticated', v_role);
        EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public REVOKE ALL ON SEQUENCES FROM authenticated', v_role);
        EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM authenticated', v_role);
      END IF;
      IF v_has_app THEN
        EXECUTE format(
          'ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO pragati_app',
          v_role
        );
        EXECUTE format(
          'ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO pragati_app',
          v_role
        );
        EXECUTE format(
          'ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO pragati_app',
          v_role
        );
      END IF;
    EXCEPTION
      WHEN insufficient_privilege THEN
        RAISE NOTICE 'Skipping default privilege adjustment for role %', v_role;
    END;
  END LOOP;

  -- 7. Selective Row-Level Security (defense-in-depth default-deny for anon/authenticated)
  --    across sensitive auth, token, session, identity, tenant, offer, report, and audit tables.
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
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_tbl);
      EXECUTE format('DROP POLICY IF EXISTS pragati_backend_app_access ON public.%I', v_tbl);
      EXECUTE format('DROP POLICY IF EXISTS pragati_app_read_migrations ON public.%I', v_tbl);

      IF v_has_app THEN
        IF v_tbl = 'schema_migrations' THEN
          EXECUTE 'CREATE POLICY pragati_app_read_migrations ON public.schema_migrations FOR SELECT TO pragati_app USING (true)';
        ELSE
          EXECUTE format(
            'CREATE POLICY pragati_backend_app_access ON public.%I FOR ALL TO pragati_app USING (true) WITH CHECK (true)',
            v_tbl
          );
        END IF;
      END IF;
    END IF;
  END LOOP;
END $$;
