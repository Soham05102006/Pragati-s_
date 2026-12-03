import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { pool } from '../config/db.js';
import { migrationFiles, runMigrations } from '../scripts/migrate.js';
import { verifyLocalPgTarget } from '../utils/localDbGuard.js';
import { register, login } from '../controllers/auth.controller.js';
import { generateLoginOtp, verifyLoginOtp } from '../services/twoFactor.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const migrationsDir = path.resolve(__dirname, '../migrations');

const parseLocalAdminUri = () => {
  const uri = process.env.POSTGRESQL_URI;
  if (!uri) {
    throw new Error('POSTGRESQL_URI is required for access control hardening tests.');
  }
  const u = new URL(uri);
  if (!['127.0.0.1', 'localhost', '::1'].includes(u.hostname)) {
    throw new Error(`Refusing non-local PostgreSQL target for disposable test: ${u.hostname}`);
  }
  const adminUrl = new URL(uri);
  adminUrl.pathname = '/postgres';
  return {
    baseUri: uri,
    adminUri: adminUrl.toString(),
    host: u.hostname,
    port: u.port || '5432',
  };
};

const withDisposableDb = async (prefix, fn) => {
  const { baseUri, adminUri, host, port } = parseLocalAdminUri();
  const dbName = `${prefix}_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const adminClient = new pg.Client({ connectionString: adminUri });
  await adminClient.connect();
  await adminClient.query(`CREATE DATABASE "${dbName}"`);
  await adminClient.end();

  const targetUrl = new URL(baseUri);
  targetUrl.pathname = `/${dbName}`;
  const targetPool = new pg.Pool({ connectionString: targetUrl.toString() });

  try {
    await verifyLocalPgTarget(targetPool, {
      expectedDatabase: dbName,
      expectedHost: host,
      expectedPort: port,
      connectionString: targetUrl.toString(),
    });
    return await fn(targetPool, dbName);
  } finally {
    await targetPool.end();
    const dropClient = new pg.Client({ connectionString: adminUri });
    await dropClient.connect();
    await dropClient.query(
      `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()`,
      [dbName]
    );
    await dropClient.query(`DROP DATABASE IF EXISTS "${dbName}"`);
    await dropClient.end();
  }
};

test('Migration 078 and rollback script invariants', () => {
  const idx077 = migrationFiles.indexOf('077_reconcile_post_075_report_attribution.sql');
  const idx078 = migrationFiles.indexOf('078_harden_access_control_and_rls.sql');
  assert.ok(idx077 !== -1 && idx078 === idx077 + 1, '078 must immediately follow 077');

  const sql078 = fs.readFileSync(
    path.join(migrationsDir, '078_harden_access_control_and_rls.sql'),
    'utf8'
  );
  assert.ok(!/^\s*(BEGIN|COMMIT)\s*;/im.test(sql078), '078 must rely on runner transaction');
  assert.match(sql078, /REVOKE ALL ON SCHEMA public FROM PUBLIC/i);
  assert.match(sql078, /ENABLE ROW LEVEL SECURITY/i);
  assert.match(sql078, /CREATE ROLE pragati_app NOLOGIN/i);
  assert.ok(!/PASSWORD\s+'/i.test(sql078), '078 must never contain hardcoded role passwords');

  const rollbackSql = fs.readFileSync(
    path.resolve(__dirname, '../scripts/rollback_access_control_hardening.sql'),
    'utf8'
  );
  assert.match(rollbackSql, /pragati\.confirm_acl_rollback/i, 'Rollback script must require runtime authorization');
  assert.match(rollbackSql, /DISABLE ROW LEVEL SECURITY/i);
});

test('Access Control Hardening Simulation: revokes anon/authenticated/PUBLIC, enforces selective RLS, secures future objects, validates pragati_app, and tests rollback', async () => {
  const { adminUri } = parseLocalAdminUri();
  const rolePreClient = new pg.Client({ connectionString: adminUri });
  await rolePreClient.connect();
  const preRoles = (
    await rolePreClient.query(`SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated')`)
  ).rows.map((r) => r.rolname);
  await rolePreClient.end();

  try {
    await withDisposableDb('pragati_sec_sim', async (simPool) => {
    const idx078 = migrationFiles.indexOf('078_harden_access_control_and_rls.sql');
    const pre078Files = migrationFiles.slice(0, idx078);

    // Ensure non-superuser test roles mirroring Supabase exist only on this local server safely
    await simPool.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
          CREATE ROLE anon NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
          CREATE ROLE authenticated NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
        END IF;
      END $$;
    `);

    await runMigrations({ pool: simPool, files: pre078Files, verify: false });

    // Ensure auth_otp_codes exists (as created at runtime in twoFactor.service.js)
    await simPool.query(`
      CREATE TABLE IF NOT EXISTS auth_otp_codes (
        email TEXT PRIMARY KEY,
        code_hash TEXT NOT NULL,
        expires_at TIMESTAMPTZ NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    // Reproduce exact shared Supabase vulnerable ACL state prior to 078
    await simPool.query(`
      GRANT USAGE ON SCHEMA public TO PUBLIC, anon, authenticated;
      GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
      GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
      GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO PUBLIC, anon, authenticated;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO PUBLIC, anon, authenticated;
    `);

    // Seed sample sensitive records
    await simPool.query(`
      INSERT INTO auth_users (email, password_hash, role)
      VALUES ('sec_student@pragati.test', '$2b$10$hashvaluehere', 'student')
      ON CONFLICT (email) DO NOTHING;
      INSERT INTO auth_otp_codes (email, code_hash, expires_at)
      VALUES ('sec_student@pragati.test', 'otp_secret_hash', NOW() + INTERVAL '10 minutes')
      ON CONFLICT (email) DO NOTHING;
    `);

    // Confirm pre-078 vulnerability: anon CAN read auth_users & auth_otp_codes directly
    const preClient = await simPool.connect();
    try {
      await preClient.query('BEGIN');
      await preClient.query('SET LOCAL ROLE anon');
      const leakedAuth = await preClient.query(`SELECT email, password_hash FROM auth_users WHERE email = 'sec_student@pragati.test'`);
      const leakedOtp = await preClient.query(`SELECT email, code_hash FROM auth_otp_codes WHERE email = 'sec_student@pragati.test'`);
      assert.strictEqual(leakedAuth.rows.length, 1, 'Pre-078 baseline should reproduce anon leak');
      assert.strictEqual(leakedOtp.rows.length, 1, 'Pre-078 baseline should reproduce OTP leak');
      await preClient.query('ROLLBACK');
    } finally {
      preClient.release();
    }

    // Apply migration 078+ and verify idempotent replay
    const run78 = await runMigrations({ pool: simPool, files: migrationFiles, verify: true });
    assert.strictEqual(run78.completed, migrationFiles.length - idx078);
    const replay = await runMigrations({ pool: simPool, files: migrationFiles, verify: true });
    assert.strictEqual(replay.completed, 0);
    assert.strictEqual(replay.skipped, migrationFiles.length);

    // 1. Verify zero remaining privileges for anon / authenticated / PUBLIC across public schema
    const remainingPrivs = await simPool.query(`
      SELECT grantee, COUNT(*)::int AS cnt
      FROM information_schema.role_table_grants
      WHERE table_schema = 'public'
        AND grantee IN ('anon', 'authenticated', 'PUBLIC')
      GROUP BY grantee
    `);
    assert.strictEqual(remainingPrivs.rows.length, 0, 'anon, authenticated, and PUBLIC must hold zero table privileges');

    const schemaPrivCheck = await simPool.query(`
      SELECT
        has_schema_privilege('anon', 'public', 'USAGE') AS anon_usage,
        has_schema_privilege('authenticated', 'public', 'USAGE') AS auth_usage,
        has_schema_privilege('public', 'public', 'USAGE') AS pub_usage,
        has_schema_privilege('pragati_app', 'public', 'USAGE') AS app_usage,
        has_schema_privilege('pragati_app', 'public', 'CREATE') AS app_create
    `);
    assert.deepStrictEqual(schemaPrivCheck.rows[0], {
      anon_usage: false,
      auth_usage: false,
      pub_usage: false,
      app_usage: true,
      app_create: false,
    });

    // 2. Verify selective RLS: sensitive tables enabled with pragati_app policy; catalog tables untouched by unnecessary RLS
    const rlsCheck = await simPool.query(`
      SELECT c.relname, c.relrowsecurity
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'
        AND c.relname IN ('auth_users', 'auth_otp_codes', 'email_verification_tokens', 'password_reset_tokens', 'student_sessions', 'students', 'users', 'coding_languages', 'question_tags')
      ORDER BY c.relname
    `);
    const rlsMap = Object.fromEntries(rlsCheck.rows.map((r) => [r.relname, r.relrowsecurity]));
    for (const sensitive of ['auth_users', 'auth_otp_codes', 'email_verification_tokens', 'password_reset_tokens', 'student_sessions', 'students', 'users']) {
      assert.strictEqual(rlsMap[sensitive], true, `${sensitive} must have RLS enabled`);
    }
    assert.strictEqual(rlsMap.coding_languages, false, 'Reference catalog coding_languages should not receive blind RLS');
    assert.strictEqual(rlsMap.question_tags, false, 'Reference catalog question_tags should not receive blind RLS');

    // Verify eligible_students view uses security_invoker = true
    const viewCheck = await simPool.query(`
      SELECT reloptions
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname = 'eligible_students'
    `);
    assert.ok(
      viewCheck.rows[0]?.reloptions?.includes('security_invoker=true'),
      'eligible_students view must set security_invoker=true'
    );

    // 3. Verify runtime access as anon and authenticated is blocked at schema, table, view, sequence, and function layers
    for (const roleName of ['anon', 'authenticated']) {
      const c = await simPool.connect();
      try {
        for (const stmt of [
          `SET LOCAL ROLE ${roleName}; SELECT * FROM public.auth_users`,
          `SET LOCAL ROLE ${roleName}; SELECT * FROM public.auth_otp_codes`,
          `SET LOCAL ROLE ${roleName}; SELECT * FROM public.email_verification_tokens`,
          `SET LOCAL ROLE ${roleName}; SELECT * FROM public.password_reset_tokens`,
          `SET LOCAL ROLE ${roleName}; SELECT * FROM public.students`,
          `SET LOCAL ROLE ${roleName}; SELECT * FROM public.eligible_students`,
          `SET LOCAL ROLE ${roleName}; TRUNCATE public.students`,
          `SET LOCAL ROLE ${roleName}; SELECT public.seed_student_starter_data(1, 1)`,
        ]) {
          await c.query('BEGIN');
          await assert.rejects(c.query(stmt), /permission denied/i, `Expected denial for ${roleName}: ${stmt}`);
          await c.query('ROLLBACK');
        }
      } finally {
        c.release();
      }
    }

    // 4. Verify defense-in-depth RLS even if table SELECT + schema USAGE were mistakenly re-granted to anon
    const rlsDefenseClient = await simPool.connect();
    try {
      await rlsDefenseClient.query('BEGIN');
      await rlsDefenseClient.query('GRANT USAGE ON SCHEMA public TO anon; GRANT SELECT ON public.auth_users, public.auth_otp_codes TO anon;');
      await rlsDefenseClient.query('SET LOCAL ROLE anon');
      const afterGrantLeak = await rlsDefenseClient.query(`SELECT * FROM public.auth_users`);
      const afterOtpLeak = await rlsDefenseClient.query(`SELECT * FROM public.auth_otp_codes`);
      assert.strictEqual(afterGrantLeak.rows.length, 0, 'RLS must return 0 rows to anon even if SELECT is granted');
      assert.strictEqual(afterOtpLeak.rows.length, 0, 'RLS must return 0 OTP rows to anon even if SELECT is granted');
      await rlsDefenseClient.query('ROLLBACK');
    } finally {
      rlsDefenseClient.release();
    }

    // 5. Verify future table created by postgres is NOT exposed to PUBLIC, anon, or authenticated
    await simPool.query(`CREATE TABLE public.future_security_probe (id SERIAL PRIMARY KEY, secret TEXT)`);
    const futureAcl = await simPool.query(`
      SELECT grantee, privilege_type
      FROM information_schema.role_table_grants
      WHERE table_schema = 'public'
        AND table_name = 'future_security_probe'
        AND grantee IN ('anon', 'authenticated', 'PUBLIC')
    `);
    assert.strictEqual(futureAcl.rows.length, 0, 'Future tables must not grant privileges to anon/authenticated/PUBLIC');

    // 6. Verify dedicated least-privilege pragati_app role can read/write app tables while blocked from DDL/TRUNCATE/migration writes
    const appClient = await simPool.connect();
    try {
      await appClient.query('BEGIN');
      await appClient.query('SET LOCAL ROLE pragati_app');
      const authRead = await appClient.query(`SELECT COUNT(*)::int AS cnt FROM public.auth_users`);
      assert.ok(authRead.rows[0].cnt >= 1);
      const insRes = await appClient.query(
        `INSERT INTO public.auth_users (email, password_hash, role) VALUES ('app_role_test@pragati.test', 'x', 'student') RETURNING id`
      );
      assert.ok(insRes.rows[0].id > 0);
      await appClient.query('ROLLBACK');

      await appClient.query('BEGIN');
      await appClient.query('SET LOCAL ROLE pragati_app');
      await assert.rejects(appClient.query(`TRUNCATE public.auth_users`), /permission denied/i);
      await appClient.query('ROLLBACK');

      await appClient.query('BEGIN');
      await appClient.query('SET LOCAL ROLE pragati_app');
      await assert.rejects(
        appClient.query(`INSERT INTO public.schema_migrations (name) VALUES ('999_rogue.sql')`),
        /permission denied/i
      );
      await appClient.query('ROLLBACK');
    } finally {
      appClient.release();
    }

    // 7. Verify rollback script requires explicit authorization, then restores pre-078 state when authorized
    const rollbackSql = fs.readFileSync(
      path.resolve(__dirname, '../scripts/rollback_access_control_hardening.sql'),
      'utf8'
    );
    await assert.rejects(simPool.query(rollbackSql), /explicit runtime authorization/i);

    const rbClient = await simPool.connect();
    try {
      await rbClient.query('BEGIN');
      await rbClient.query(`SET LOCAL pragati.confirm_acl_rollback = 'CONFIRM_ACL_ROLLBACK'`);
      await rbClient.query(rollbackSql);
      await rbClient.query('COMMIT');
    } catch (err) {
      await rbClient.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      rbClient.release();
    }

    const postRollbackPriv = await simPool.query(`
      SELECT
        has_schema_privilege('anon', 'public', 'USAGE') AS anon_usage,
        has_table_privilege('anon', 'public.auth_users', 'SELECT') AS anon_auth_select
    `);
    assert.strictEqual(postRollbackPriv.rows[0].anon_usage, true);
    assert.strictEqual(postRollbackPriv.rows[0].anon_auth_select, true);
  });
  } finally {
    const cleanClient = new pg.Client({ connectionString: adminUri });
    await cleanClient.connect();
    for (const r of ['anon', 'authenticated']) {
      if (!preRoles.includes(r)) {
        await cleanClient.query(`REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM "${r}"`).catch(() => {});
        await cleanClient.query(`DROP ROLE IF EXISTS "${r}"`).catch(() => {});
      }
    }
    await cleanClient.end();
  }
});

test('Post-078 Runtime Compatibility on pragati_test: register, login, OTP, token tables, and 5-module operations remain functional', async (t) => {
  await verifyLocalPgTarget(pool, {
    expectedDatabase: 'pragati_test',
    expectedHost: '127.0.0.1',
    expectedPort: 5001,
  });

  const prevJwtSecret = process.env.JWT_SECRET;
  if (!process.env.JWT_SECRET) {
    process.env.JWT_SECRET = 'pragati_local_test_jwt_secret_078';
  }

  const tag = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const email = `post078_stu_${tag}@pragati.test`;
  const mkRes = () => {
    const out = { statusCode: 200, body: null };
    out.status = (code) => {
      out.statusCode = code;
      return out;
    };
    out.json = (payload) => {
      out.body = payload;
      return out;
    };
    return out;
  };

  t.after(async () => {
    await pool.query(`DELETE FROM auth_otp_codes WHERE email = $1`, [email]).catch(() => {});
    await pool.query(`DELETE FROM students WHERE LOWER(email) = LOWER($1)`, [email]).catch(() => {});
    await pool.query(`DELETE FROM users WHERE LOWER(email) = LOWER($1)`, [email]).catch(() => {});
    await pool.query(`DELETE FROM auth_users WHERE LOWER(email) = LOWER($1)`, [email]).catch(() => {});
    if (prevJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = prevJwtSecret;
    await pool.end();
  });

  // 1. Register student via auth.controller (email_verified defaults to false) & verify login works
  const regRes = mkRes();
  await register({ body: { email, password: 'StrongPassword#1', role: 'student' } }, regRes);
  assert.strictEqual(regRes.statusCode, 201);
  assert.strictEqual(regRes.body?.success, true);
  assert.ok(regRes.body?.token);

  const authRow = (await pool.query(`SELECT id, email_verified FROM auth_users WHERE LOWER(email) = LOWER($1)`, [email])).rows[0];
  assert.strictEqual(authRow.email_verified, false);

  const loginRes = mkRes();
  await login({ body: { email, password: 'StrongPassword#1' } }, loginRes);
  assert.strictEqual(loginRes.statusCode, 200);
  assert.strictEqual(loginRes.body?.success, true);
  assert.ok(loginRes.body?.token);

  // 2. OTP generation & verification on RLS-hardened auth_otp_codes
  const otp = await generateLoginOtp(email);
  assert.match(otp, /^\d{6}$/);
  const otpResult = await verifyLoginOtp(email, otp);
  assert.strictEqual(otpResult.ok, true);

  // 3. Email verification & password reset token persistence on RLS-hardened token tables
  const verifyHash = crypto.createHash('sha256').update(`v_${tag}`).digest('hex');
  const resetHash = crypto.createHash('sha256').update(`r_${tag}`).digest('hex');
  await pool.query(
    `INSERT INTO email_verification_tokens (auth_user_id, token_hash, expires_at) VALUES ($1, $2, NOW() + INTERVAL '1 hour')`,
    [authRow.id, verifyHash]
  );
  await pool.query(
    `INSERT INTO password_reset_tokens (auth_user_id, token_hash, expires_at) VALUES ($1, $2, NOW() + INTERVAL '1 hour')`,
    [authRow.id, resetHash]
  );

  // 4. Verify core queries across all 5 modules execute cleanly post-078
  const counts = await pool.query(`
    SELECT
      (SELECT COUNT(*)::int FROM students) AS students_cnt,
      (SELECT COUNT(*)::int FROM mentors) AS mentors_cnt,
      (SELECT COUNT(*)::int FROM colleges) AS colleges_cnt,
      (SELECT COUNT(*)::int FROM companies) AS companies_cnt,
      (SELECT COUNT(*)::int FROM disputes) AS disputes_cnt,
      (SELECT COUNT(*)::int FROM notifications) AS notifications_cnt,
      (SELECT COUNT(*)::int FROM assessments) AS assessments_cnt,
      (SELECT COUNT(*)::int FROM placement_drives) AS drives_cnt,
      (SELECT COUNT(*)::int FROM generated_reports) AS reports_cnt
  `);
  assert.ok(counts.rows[0].students_cnt >= 1);
});
