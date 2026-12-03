import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import pg from 'pg';
import {
  migrationFiles,
  runMigrations,
  splitSqlStatements,
  assertSafeCliMigrationTarget,
} from '../scripts/migrate.js';
import { assertSafeDbTargetForExecution } from '../config/db.js';
import { verifyLocalPgTarget } from '../utils/localDbGuard.js';
import { getReports, getReportById, createReport } from '../models/collegeReports.model.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const migrationsDir = path.resolve(__dirname, '../migrations');

const parseLocalAdminUri = () => {
  const uri = process.env.POSTGRESQL_URI;
  if (!uri) {
    throw new Error('POSTGRESQL_URI is required to run disposable PostgreSQL migration tests.');
  }
  const u = new URL(uri);
  if (!['127.0.0.1', 'localhost', '::1'].includes(u.hostname)) {
    throw new Error(`Refusing non-local PostgreSQL target for disposable test: ${u.hostname}`);
  }
  const adminUrl = new URL(uri);
  adminUrl.pathname = '/postgres';
  return { baseUri: uri, adminUri: adminUrl.toString(), host: u.hostname, port: u.port || '5432' };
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

test('Migration 075, 076 & 077 registration, ordering, fail-closed target guards, and SQL invariants', () => {
  const idx074 = migrationFiles.indexOf('074_reconcile_phase4_runtime_schema.sql');
  const idx075 = migrationFiles.indexOf('075_reconcile_college_reports_schema.sql');
  const idx076Email = migrationFiles.indexOf('076_create_email_and_auth_token_tables.sql');
  const idx076 = migrationFiles.indexOf('076_reconcile_department_indexes_and_report_attribution.sql');
  const idx077 = migrationFiles.indexOf('077_reconcile_post_075_report_attribution.sql');

  assert.ok(idx074 !== -1 && idx075 === idx074 + 1, '075 must immediately follow 074');
  assert.ok(idx076Email === idx075 + 1, '076_create_email_and_auth_token_tables must immediately follow 075');
  assert.ok(idx076 === idx076Email + 1, '076_reconcile_department_indexes_and_report_attribution must follow 076_create_email_and_auth_token_tables');
  assert.ok(idx077 === idx076 + 1, '077 must immediately follow 076');

  for (const file of [
    '075_reconcile_college_reports_schema.sql',
    '076_create_email_and_auth_token_tables.sql',
    '076_reconcile_department_indexes_and_report_attribution.sql',
    '077_reconcile_post_075_report_attribution.sql',
  ]) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    assert.ok(!/^\s*(BEGIN|COMMIT)\s*;/im.test(sql), `${file} must rely on runner transaction`);
  }

  const sql076Email = fs.readFileSync(
    path.join(migrationsDir, '076_create_email_and_auth_token_tables.sql'),
    'utf8'
  );
  assert.match(sql076Email, /CREATE TABLE IF NOT EXISTS email_logs/i);
  assert.match(sql076Email, /CREATE TABLE IF NOT EXISTS email_verification_tokens/i);
  assert.match(sql076Email, /CREATE TABLE IF NOT EXISTS password_reset_tokens/i);
  assert.match(sql076Email, /email_verified/i);

  // Fail-closed DB & CLI migration target guards against silent .env fallback to Supabase
  assert.throws(
    () =>
      assertSafeDbTargetForExecution({
        uri: 'postgresql://u:p@aws-0-ap-southeast-2.pooler.supabase.com:5432/postgres',
        databaseUrl: 'postgresql://postgres:pw@127.0.0.1:5001/pragati_test',
        cameFromEnvFile: true,
        env: {},
        argv: [],
        execArgv: [],
      }),
    /DATABASE_URL differs from POSTGRESQL_URI/
  );
  assert.throws(
    () =>
      assertSafeDbTargetForExecution({
        uri: 'postgresql://u:p@aws-0-ap-southeast-2.pooler.supabase.com:5432/postgres',
        databaseUrl: '',
        cameFromEnvFile: true,
        env: { NODE_TEST_CONTEXT: 'child-process' },
        argv: [],
        execArgv: [],
      }),
    /non-local PostgreSQL host/
  );
  assert.throws(
    () =>
      assertSafeCliMigrationTarget({
        connectionString: 'postgresql://u:p@aws-0-ap-southeast-2.pooler.supabase.com:5432/postgres',
        databaseUrl: '',
        cameFromEnvFile: true,
        confirmRemote: false,
        confirmRemoteEnv: '',
        env: {},
        argv: [],
        execArgv: [],
      }),
    /Refusing CLI migration against non-local PostgreSQL host/
  );

  const sql075 = fs.readFileSync(path.join(migrationsDir, '075_reconcile_college_reports_schema.sql'), 'utf8');
  assert.match(sql075, /legacy_created_by/i, '075 must preserve legacy_created_by before casting created_by');
  assert.match(sql075, /HAVING COUNT\(DISTINCT u\.id\) = 1/i, '075 must resolve user emails only when unambiguous');
  assert.match(sql075, /HAVING COUNT\(DISTINCT c\.id\) = 1/i, '075 must resolve colleges only when unambiguous');

  const sql076 = fs.readFileSync(
    path.join(migrationsDir, '076_reconcile_department_indexes_and_report_attribution.sql'),
    'utf8'
  );
  assert.match(sql076, /RAISE EXCEPTION/i, '076 must abort loudly on normalized department duplicates');
  assert.match(sql076, /uq_departments_college_code/i);
  assert.match(sql076, /uq_departments_college_name/i);
  assert.match(sql076, /uq_departments_global_code/i);
  assert.match(sql076, /uq_departments_global_name/i);

  const sql077 = fs.readFileSync(
    path.join(migrationsDir, '077_reconcile_post_075_report_attribution.sql'),
    'utf8'
  );
  assert.match(sql077, /fk_generated_reports_created_by/i, '077 must ensure created_by FK exists');
  assert.match(sql077, /trg_generated_reports_preserve_creator/i, '077 must install ongoing creator attribution trigger');
  assert.ok(!/WHERE\s+(?:\w+\.)?id\s*=\s*1\b/i.test(sql077), '077 must never hardcode shared production record IDs');
});

test('Frontend vite.config.js uses environment-configurable API proxy target with localhost:5000 fallback', async () => {
  const prevProxyTarget = process.env.VITE_API_PROXY_TARGET;
  const prevBackendUrl = process.env.VITE_BACKEND_URL;
  delete process.env.VITE_API_PROXY_TARGET;
  delete process.env.VITE_BACKEND_URL;

  try {
    const viteConfigUrl = pathToFileURL(path.resolve(__dirname, '../../frontend/vite.config.js')).href;
    const { default: viteConfig } = await import(`${viteConfigUrl}?t=${Date.now()}`);
    assert.strictEqual(typeof viteConfig, 'function', 'vite.config.js should export config function');

    const defaultCfg = viteConfig({ mode: 'development' });
    assert.strictEqual(defaultCfg.server.proxy['/api'].target, 'http://127.0.0.1:5000');

    process.env.VITE_API_PROXY_TARGET = 'http://127.0.0.1:5055';
    const overrideCfg = viteConfig({ mode: 'development' });
    assert.strictEqual(overrideCfg.server.proxy['/api'].target, 'http://127.0.0.1:5055');
  } finally {
    if (prevProxyTarget !== undefined) process.env.VITE_API_PROXY_TARGET = prevProxyTarget;
    else delete process.env.VITE_API_PROXY_TARGET;
    if (prevBackendUrl !== undefined) process.env.VITE_BACKEND_URL = prevBackendUrl;
    else delete process.env.VITE_BACKEND_URL;
  }
});

test('Fresh Bootstrap Path: full migration sequence 001..076 executes and replays cleanly on empty disposable DB', async () => {
  await withDisposableDb('pragati_fresh_audit', async (targetPool) => {
    const first = await runMigrations({ pool: targetPool, files: migrationFiles, verify: true });
    assert.strictEqual(first.completed, migrationFiles.length);
    assert.strictEqual(first.skipped, 0);

    const replay = await runMigrations({ pool: targetPool, files: migrationFiles, verify: true });
    assert.strictEqual(replay.completed, 0);
    assert.strictEqual(replay.skipped, migrationFiles.length);

    const idxRes = await targetPool.query(`
      SELECT indexname, indexdef
      FROM pg_indexes
      WHERE schemaname = 'public'
        AND tablename = 'departments'
        AND indexname LIKE 'uq_departments_%'
      ORDER BY indexname
    `);
    assert.strictEqual(idxRes.rows.length, 4);
    for (const row of idxRes.rows) {
      assert.ok(!/coalesce/i.test(row.indexdef), `Fresh bootstrap index ${row.indexname} must not use COALESCE drift`);
    }
  });
});

test('Shared Upgrade Simulation: reproduces index drift, cross-college student link, and all generated_reports.created_by cases', async () => {
  await withDisposableDb('pragati_supa_sim', async (simPool) => {
    const idx062 = migrationFiles.indexOf('062_ensure_departments_college_id.sql');
    const pre062Files = migrationFiles.slice(0, idx062);
    const mid063To070Files = migrationFiles
      .slice(idx062 + 1)
      .filter(
        (f) =>
          ![
            '071_remediate_phase1_department_integrity.sql',
            '072_ensure_nomination_shortlist_tenant_columns.sql',
            '073_add_placement_drives_college_id.sql',
            '074_reconcile_phase4_runtime_schema.sql',
            '075_reconcile_college_reports_schema.sql',
            '076_create_email_and_auth_token_tables.sql',
            '076_reconcile_department_indexes_and_report_attribution.sql',
            '077_reconcile_post_075_report_attribution.sql',
            '078_harden_access_control_and_rls.sql',
            '079_reconcile_assessments_and_runtime_schema.sql',
          ].includes(f)
      );

    await runMigrations({ pool: simPool, files: pre062Files, verify: false });
    // Shared Supabase already had departments.college_id before 063/064, without 062 recorded in schema_migrations
    await simPool.query(`ALTER TABLE departments ADD COLUMN IF NOT EXISTS college_id INTEGER REFERENCES colleges(id) ON DELETE CASCADE`);
    await runMigrations({ pool: simPool, files: mid063To070Files, verify: false });

    // 1. Simulate drifted COALESCE(college_id, 0) indexes on departments (matching Supabase constraints)
    await simPool.query(`ALTER TABLE departments DROP CONSTRAINT IF EXISTS uq_departments_code, DROP CONSTRAINT IF EXISTS uq_departments_name`);
    await simPool.query(`DROP INDEX IF EXISTS uq_departments_college_code, uq_departments_college_name, uq_departments_global_code, uq_departments_global_name`);
    await simPool.query(`CREATE UNIQUE INDEX uq_departments_college_code ON departments (COALESCE(college_id, 0), code)`);
    await simPool.query(`CREATE UNIQUE INDEX uq_departments_college_name ON departments (COALESCE(college_id, 0), lower(name))`);

    // 2. Simulate shared Supabase columns present on notifications/sdp/offers/nominations/shortlists & report_exports
    //    while placement_drives.college_id, generated_reports.college_id, and 074 indexes remain missing.
    await simPool.query(`ALTER TABLE report_exports ADD COLUMN IF NOT EXISTS error_message TEXT`);

    // 3. Seed anonymized tenant entities: College 1 (user 1), College 2 (user 2), Ambiguous Colleges 3 & 4 (sharing user 3)
    const au1 = await simPool.query(`INSERT INTO auth_users (email, password_hash, role) VALUES ('col1@sim.test', 'x', 'college') RETURNING id`);
    const au2 = await simPool.query(`INSERT INTO auth_users (email, password_hash, role) VALUES ('col2@sim.test', 'x', 'college') RETURNING id`);
    const au3 = await simPool.query(`INSERT INTO auth_users (email, password_hash, role) VALUES ('ambig@sim.test', 'x', 'college') RETURNING id`);
    const u1 = (await simPool.query(`INSERT INTO users (auth_user_id, email, role, full_name) VALUES ($1, 'col1@sim.test', 'college', 'Col 1') RETURNING id`, [au1.rows[0].id])).rows[0].id;
    const u2 = (await simPool.query(`INSERT INTO users (auth_user_id, email, role, full_name) VALUES ($1, 'col2@sim.test', 'college', 'Col 2') RETURNING id`, [au2.rows[0].id])).rows[0].id;
    const u3 = (await simPool.query(`INSERT INTO users (auth_user_id, email, role, full_name) VALUES ($1, 'ambig@sim.test', 'college', 'Ambig') RETURNING id`, [au3.rows[0].id])).rows[0].id;

    const c1 = (await simPool.query(`INSERT INTO colleges (name, user_id, email, status) VALUES ('Sim College 1', $1, 'col1@sim.test', 'approved') RETURNING id`, [au1.rows[0].id])).rows[0].id;
    const c2 = (await simPool.query(`INSERT INTO colleges (name, user_id, email, status) VALUES ('Sim College 2', $1, 'col2@sim.test', 'approved') RETURNING id`, [au2.rows[0].id])).rows[0].id;
    await simPool.query(`INSERT INTO colleges (name, user_id, email, status) VALUES ('Sim Ambig A', $1, 'ambig@sim.test', 'approved'), ('Sim Ambig B', $1, 'ambig_b@sim.test', 'approved')`, [au3.rows[0].id]);

    // 4. Seed departments (both colleges have Sim Computer Science with distinct codes; only College 1 has Sim IT)
    const d1It = (await simPool.query(`INSERT INTO departments (college_id, name, code, is_active) VALUES ($1, 'Sim Information Technology', 'SIT01', TRUE) RETURNING id`, [c1])).rows[0].id;
    await simPool.query(`INSERT INTO departments (college_id, name, code, is_active) VALUES ($1, 'Sim Computer Science', 'SCS01', TRUE), ($2, 'Sim Computer Science', 'SCS02', TRUE)`, [c1, c2]);

    // 5. Reproduce Student 354 anomaly: College 2 student linked to College 1's Sim IT department while College 2 has no Sim IT
    const stuCross = (await simPool.query(
      `INSERT INTO students (college_id, name, email, department, department_id, status) VALUES ($1, 'Sim Student', 'stu354@sim.test', 'Sim Information Technology', $2, 'verified') RETURNING id`,
      [c2, d1It]
    )).rows[0].id;

    // 6. Reproduce all 5 generated_reports.created_by variants (VARCHAR column)
    const rNumeric = (await simPool.query(
      `INSERT INTO generated_reports (title, type, format, created_by) VALUES ('Numeric Report', 'placement', 'json', $1) RETURNING id`,
      [String(u2)]
    )).rows[0].id;
    const rEmail = (await simPool.query(
      `INSERT INTO generated_reports (title, type, format, created_by) VALUES ('Email Report', 'placement', 'json', 'COL1@sim.test') RETURNING id`
    )).rows[0].id;
    const rAmbig = (await simPool.query(
      `INSERT INTO generated_reports (title, type, format, created_by) VALUES ('Ambiguous Email Report', 'placement', 'json', 'ambig@sim.test') RETURNING id`
    )).rows[0].id;
    const rUnresolvedStr = (await simPool.query(
      `INSERT INTO generated_reports (title, type, format, created_by) VALUES ('Unresolved Text Report', 'placement', 'json', 'legacy-placement-bot') RETURNING id`
    )).rows[0].id;
    const rUnresolvedNum = (await simPool.query(
      `INSERT INTO generated_reports (title, type, format, created_by) VALUES ('Overflow Numeric Report', 'placement', 'json', '999999999999') RETURNING id`
    )).rows[0].id;

    // 7. Execute pending migrations 062, 071..079 + verify replay safety
    const upgradeRun = await runMigrations({ pool: simPool, files: migrationFiles, verify: true });
    assert.strictEqual(upgradeRun.completed, 11);
    const replayRun = await runMigrations({ pool: simPool, files: migrationFiles, verify: true });
    assert.strictEqual(replayRun.completed, 0);
    assert.strictEqual(replayRun.skipped, migrationFiles.length);

    // 8. Verify 062 + 076 department index reconciliation & preserved valid rows
    const deptIndexes = (await simPool.query(`
      SELECT indexname, indexdef FROM pg_indexes
      WHERE schemaname = 'public' AND tablename = 'departments' AND indexname LIKE 'uq_departments_%'
      ORDER BY indexname
    `)).rows;
    assert.strictEqual(deptIndexes.length, 4);
    for (const idx of deptIndexes) {
      assert.ok(!/coalesce/i.test(idx.indexdef), `${idx.indexname} must no longer use COALESCE drift`);
    }
    // Normalized case/whitespace duplicate in same college must fail; different college succeeds
    await assert.rejects(
      simPool.query(`INSERT INTO departments (college_id, name, code) VALUES ($1, '  sim computer science ', 'CSNEW')`, [c1]),
      (err) => err.code === '23505'
    );
    await assert.rejects(
      simPool.query(`INSERT INTO departments (college_id, name, code) VALUES ($1, 'Data Science', 'SCS01')`, [c1]),
      (err) => err.code === '23505'
    );

    // 9. Verify 071 cleared cross-college department_id while preserving textual department, and trigger blocks cross-college writes
    const fixedStu = (await simPool.query(`SELECT college_id, department_id, department FROM students WHERE id = $1`, [stuCross])).rows[0];
    assert.strictEqual(fixedStu.college_id, c2);
    assert.strictEqual(fixedStu.department_id, null);
    assert.strictEqual(fixedStu.department, 'Sim Information Technology');
    await assert.rejects(
      simPool.query(`UPDATE students SET department_id = $1 WHERE id = $2`, [d1It, stuCross]),
      (err) => err.code === '23514'
    );

    // 10. Verify 075 report attribution & tenant isolation across all 5 cases
    const reportsRes = (await simPool.query(
      `SELECT id, created_by, legacy_created_by, college_id FROM generated_reports ORDER BY id`
    )).rows;
    const byId = Object.fromEntries(reportsRes.map((r) => [r.id, r]));

    assert.strictEqual(byId[rNumeric].legacy_created_by, String(u2));
    assert.strictEqual(byId[rNumeric].created_by, u2);
    assert.strictEqual(byId[rNumeric].college_id, c2);

    assert.strictEqual(byId[rEmail].legacy_created_by, 'COL1@sim.test');
    assert.strictEqual(byId[rEmail].created_by, u1);
    assert.strictEqual(byId[rEmail].college_id, c1);

    assert.strictEqual(byId[rAmbig].legacy_created_by, 'ambig@sim.test');
    assert.strictEqual(byId[rAmbig].created_by, u3);
    assert.strictEqual(byId[rAmbig].college_id, null, 'Ambiguous college creator must remain college_id = NULL');

    assert.strictEqual(byId[rUnresolvedStr].legacy_created_by, 'legacy-placement-bot');
    assert.strictEqual(byId[rUnresolvedStr].created_by, null);
    assert.strictEqual(byId[rUnresolvedStr].college_id, null);

    assert.strictEqual(byId[rUnresolvedNum].legacy_created_by, '999999999999');
    assert.strictEqual(byId[rUnresolvedNum].created_by, null);
    assert.strictEqual(byId[rUnresolvedNum].college_id, null);

    // Verify college-scoped queries using simPool never leak college_id=NULL or other-college reports
    const { pool: appPool } = await import('../config/db.js');
    const origQuery = appPool.query.bind(appPool);
    appPool.query = (...args) => simPool.query(...args);
    try {
      const c1Reports = await getReports({ collegeId: c1 });
      const c2Reports = await getReports({ collegeId: c2 });
      assert.deepStrictEqual(c1Reports.map((r) => r.id), [rEmail]);
      assert.deepStrictEqual(c2Reports.map((r) => r.id), [rNumeric]);
      assert.strictEqual(await getReportById(rAmbig, c1), null);
      assert.strictEqual(await getReportById(rUnresolvedStr, c2), null);
    } finally {
      appPool.query = origQuery;
    }

    // 11. Verify 073 & 074 schema additions
    const colChecks = await simPool.query(`
      SELECT
        EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='placement_drives' AND column_name='college_id') AS pd_has_college,
        EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='idx_notifications_sender_batch') AS has_notif_idx,
        EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='idx_offers_company_id') AS has_offer_idx
    `);
    assert.strictEqual(colChecks.rows[0].pd_has_college, true);
    assert.strictEqual(colChecks.rows[0].has_notif_idx, true);
    assert.strictEqual(colChecks.rows[0].has_offer_idx, true);
  });
});

test('Post-075 Legacy Path Simulation: older 075 recorded -> 076 & 077 -> explicit recovery script + future attribution', async () => {
  await withDisposableDb('pragati_post075_sim', async (simPool) => {
    const idx075 = migrationFiles.indexOf('075_reconcile_college_reports_schema.sql');
    const upTo074Files = migrationFiles.slice(0, idx075);

    await runMigrations({ pool: simPool, files: upTo074Files, verify: false });

    // 1. Seed users.id=1 <-> colleges.id=1 with exact 2026-10-14T15:52:56.926Z timestamp,
    //    plus a second college tenant (id=2) for isolation & cascade checks
    await simPool.query(`DELETE FROM report_history; DELETE FROM report_exports; DELETE FROM generated_reports;`);
    await simPool.query(
      `INSERT INTO auth_users (id, email, password_hash, role, created_at)
       VALUES
         (1, 'col1@legacy.test', 'x', 'college', '2026-10-14T15:52:56.926Z'),
         (2, 'col2@legacy.test', 'x', 'college', '2026-10-15T10:00:00.000Z')
       ON CONFLICT (id) DO UPDATE
         SET email = EXCLUDED.email, role = EXCLUDED.role, created_at = EXCLUDED.created_at`
    );
    await simPool.query(
      `INSERT INTO users (id, auth_user_id, email, role, full_name, created_at)
       VALUES
         (1, 1, 'col1@legacy.test', 'college', 'College One', '2026-10-14T15:52:56.926Z'),
         (2, 2, 'col2@legacy.test', 'college', 'College Two', '2026-10-15T10:00:00.000Z')
       ON CONFLICT (id) DO UPDATE
         SET auth_user_id = EXCLUDED.auth_user_id, email = EXCLUDED.email, role = EXCLUDED.role, created_at = EXCLUDED.created_at`
    );
    await simPool.query(
      `INSERT INTO colleges (id, name, user_id, email, status, created_at)
       VALUES
         (1, 'Legacy College 1', 1, 'col1@legacy.test', 'approved', '2026-10-14T15:52:56.926Z'),
         (2, 'Legacy College 2', 2, 'col2@legacy.test', 'approved', '2026-10-15T10:00:00.000Z')
       ON CONFLICT (id) DO UPDATE
         SET name = EXCLUDED.name, user_id = EXCLUDED.user_id, email = EXCLUDED.email, status = EXCLUDED.status, created_at = EXCLUDED.created_at`
    );
    await simPool.query(`SELECT setval(pg_get_serial_sequence('auth_users', 'id'), 10), setval(pg_get_serial_sequence('users', 'id'), 10), setval(pg_get_serial_sequence('colleges', 'id'), 10)`);

    // Seed report id=1 (created_by email -> wiped by older 075), report id=2 (numeric '2'), report id=3 (unresolvable)
    await simPool.query(
      `INSERT INTO generated_reports (id, title, type, status, format, created_by, created_at, updated_at)
       VALUES
         (1, 'Placement Summary 2025-26', 'placement', 'completed', 'json', 'col1@legacy.test', '2026-10-14T15:52:56.926Z', '2026-10-14T15:52:56.926Z'),
         (2, 'College 2 Legacy Report', 'placement', 'completed', 'json', '2', '2026-10-15T11:00:00.000Z', '2026-10-15T11:00:00.000Z'),
         (3, 'Orphaned Admin Script Report', 'dashboard', 'completed', 'json', 'old_script', '2026-10-16T11:00:00.000Z', '2026-10-16T11:00:00.000Z')`
    );
    await simPool.query(`SELECT setval(pg_get_serial_sequence('generated_reports', 'id'), 10)`);

    // 2. Simulate the OLDER 075 execution recorded externally (no legacy_created_by, no fk_generated_reports_created_by)
    await simPool.query(`
      ALTER TABLE report_exports ADD COLUMN IF NOT EXISTS error_message TEXT;
      ALTER TABLE generated_reports ALTER COLUMN created_by TYPE INTEGER USING (
        CASE WHEN created_by IS NOT NULL AND BTRIM(created_by) ~ '^[0-9]+$' THEN BTRIM(created_by)::INTEGER ELSE NULL END
      );
      ALTER TABLE generated_reports ADD COLUMN IF NOT EXISTS college_id INTEGER REFERENCES colleges(id) ON DELETE CASCADE;
      CREATE INDEX IF NOT EXISTS idx_generated_reports_college_id ON generated_reports(college_id);
      UPDATE generated_reports SET college_id = 2 WHERE id = 2;
      INSERT INTO schema_migrations (name) VALUES ('075_reconcile_college_reports_schema.sql') ON CONFLICT (name) DO NOTHING;
    `);

    const postOld075 = (await simPool.query(`SELECT id, created_by, college_id FROM generated_reports ORDER BY id`)).rows;
    assert.strictEqual(postOld075[0].created_by, null, 'Older 075 wiped id=1 created_by');
    assert.strictEqual(postOld075[0].college_id, null, 'Older 075 left id=1 college_id NULL');

    // 3. Apply pending migrations 076 (email/token + index reconcile) + 077 + 078 + 079 and verify replay safety
    const patchRun = await runMigrations({ pool: simPool, files: migrationFiles, verify: true });
    assert.strictEqual(patchRun.completed, 5, 'Only 076_create_email_and_auth_token_tables, 076_reconcile, 077, 078, and 079 should execute after older 075');
    const replayRun = await runMigrations({ pool: simPool, files: migrationFiles, verify: true });
    assert.strictEqual(replayRun.completed, 0);
    assert.strictEqual(replayRun.skipped, migrationFiles.length);

    // Verify 077 postconditions: legacy_created_by added, backfilled for id=2, FK & trigger attached
    const fkCheck = await simPool.query(`
      SELECT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conrelid = 'generated_reports'::regclass AND conname = 'fk_generated_reports_created_by'
      ) AS has_fk,
      EXISTS (
        SELECT 1 FROM pg_trigger WHERE tgrelid = 'generated_reports'::regclass AND tgname = 'trg_generated_reports_preserve_creator' AND NOT tgisinternal
      ) AS has_trg
    `);
    assert.strictEqual(fkCheck.rows[0].has_fk, true);
    assert.strictEqual(fkCheck.rows[0].has_trg, true);

    const post077 = (await simPool.query(`SELECT id, created_by, legacy_created_by, college_id FROM generated_reports ORDER BY id`)).rows;
    assert.strictEqual(post077[0].college_id, null, '077 must NOT hardcode id=1 attribution inside general migration');
    assert.strictEqual(post077[1].created_by, 2);
    assert.strictEqual(post077[1].legacy_created_by, '2');
    assert.strictEqual(post077[2].college_id, null);

    // 4. Verify future report creation preserves creator attribution + deleting user preserves legacy_created_by
    await simPool.query(
      `INSERT INTO auth_users (id, email, password_hash, role) VALUES (9902, 'col2_staff@legacy.test', 'x', 'college')`
    );
    await simPool.query(
      `INSERT INTO users (id, auth_user_id, email, role, full_name) VALUES (9902, 9902, 'col2_staff@legacy.test', 'college', 'Staff Two')`
    );
    const { pool: appPool } = await import('../config/db.js');
    const origQuery = appPool.query.bind(appPool);
    appPool.query = (...args) => simPool.query(...args);
    let createdFutureId;
    try {
      const created = await createReport({
        title: 'Future Report',
        type: 'placements',
        createdBy: 9902,
        collegeId: 2,
      });
      createdFutureId = created.id;
      assert.strictEqual(created.createdBy, 9902);
      assert.strictEqual(created.legacyCreatedBy, '9902');
      assert.strictEqual(created.collegeId, 2);

      // Even before recovery, college 1 cannot see id=1 or unresolved id=3
      assert.deepStrictEqual((await getReports({ collegeId: 1 })).map((r) => r.id), []);
      assert.strictEqual(await getReportById(1, 1), null);
      assert.strictEqual(await getReportById(3, 1), null);

      // Simulate cascade user deletion (ON DELETE SET NULL on created_by): trigger keeps legacy_created_by intact!
      await simPool.query(`DELETE FROM users WHERE id = 9902`);
      const afterUserDelete = (await simPool.query(`SELECT created_by, legacy_created_by, college_id FROM generated_reports WHERE id = $1`, [createdFutureId])).rows[0];
      assert.strictEqual(afterUserDelete.created_by, null);
      assert.strictEqual(afterUserDelete.legacy_created_by, '9902');
      assert.strictEqual(afterUserDelete.college_id, 2);

      // 5. Verify recovery script refuses un-authorized execution, then succeeds with explicit runtime authorization
      const recoverySql = fs.readFileSync(
        path.resolve(__dirname, '../scripts/recover_generated_report_attribution.sql'),
        'utf8'
      );
      await assert.rejects(
        simPool.query(recoverySql),
        /explicit runtime authorization/
      );
      const stillUnmodified = (await simPool.query(`SELECT created_by, college_id, legacy_created_by FROM generated_reports WHERE id = 1`)).rows[0];
      assert.strictEqual(stillUnmodified.created_by, null);
      assert.strictEqual(stillUnmodified.college_id, null);

      const authClient = await simPool.connect();
      try {
        await authClient.query('BEGIN');
        await authClient.query(`SET LOCAL pragati.confirm_report_recovery = 'APPROVE_REPORT_1_RECOVERY'`);
        await authClient.query(recoverySql);
        await authClient.query('COMMIT');
      } catch (err) {
        await authClient.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        authClient.release();
      }

      const recovered = (await simPool.query(`SELECT id, created_by, legacy_created_by, college_id FROM generated_reports WHERE id = 1`)).rows[0];
      assert.strictEqual(recovered.created_by, 1);
      assert.strictEqual(recovered.college_id, 1);
      assert.strictEqual(recovered.legacy_created_by, 'col1@legacy.test');

      // College 1 now sees recovered report id=1; College 2 sees only its own reports and NOT id=1 or id=3
      assert.deepStrictEqual((await getReports({ collegeId: 1 })).map((r) => r.id), [1]);
      assert.deepStrictEqual((await getReports({ collegeId: 2 })).map((r) => r.id), [createdFutureId, 2]);
      assert.strictEqual(await getReportById(1, 2), null);
      assert.strictEqual(await getReportById(3, 2), null);
    } finally {
      appPool.query = origQuery;
    }
  });
});
