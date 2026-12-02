import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import {
  migrationFiles,
  splitSqlStatements,
  runMigrations,
  runMigrationsFresh,
  assertSafeFreshTarget,
  verifyMigrationPostconditions,
  isPoolRunner,
  ensureSchemaMigrationsTable,
} from '../scripts/migrate.js';
import { verifyLocalPgTarget } from '../utils/localDbGuard.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const migrationsDir = path.resolve(__dirname, '../migrations');

test('Phase 1 Migrations: 062 and 071 registration, ordering, and SQL structural invariants', () => {
  const unique = new Set(migrationFiles);
  assert.strictEqual(unique.size, migrationFiles.length, 'migrationFiles must not contain duplicates');

  for (const file of migrationFiles) {
    assert.ok(fs.existsSync(path.join(migrationsDir, file)), `Registered migration must exist: ${file}`);
  }

  const idx009 = migrationFiles.indexOf('009_create_college_department_courses.sql');
  const idx062 = migrationFiles.indexOf('062_ensure_departments_college_id.sql');
  const idx063 = migrationFiles.indexOf('063_link_student_departments.sql');
  const idx064 = migrationFiles.indexOf('064_fix_student_department_tenant_scoping.sql');
  const idx068 = migrationFiles.indexOf('068_backfill_configured_departments.sql');
  const idx070 = migrationFiles.indexOf('070_remediate_batch2_data_models.sql');
  const idx071 = migrationFiles.indexOf('071_remediate_phase1_department_integrity.sql');
  const idx072 = migrationFiles.indexOf('072_ensure_nomination_shortlist_tenant_columns.sql');
  const idx073 = migrationFiles.indexOf('073_add_placement_drives_college_id.sql');
  const idx074 = migrationFiles.indexOf('074_reconcile_phase4_runtime_schema.sql');

  assert.ok(idx009 !== -1 && idx062 > idx009, '062 must run after 009');
  assert.ok(idx062 < idx063, '062_ensure_departments_college_id must run strictly before 063');
  assert.ok(idx063 < idx064 && idx064 < idx068, '063 -> 064 -> 068 order preserved');
  assert.ok(idx071 > idx070, '071_remediate_phase1_department_integrity must run after 070');
  assert.ok(idx072 > idx071, '072_ensure_nomination_shortlist_tenant_columns must run after 071');
  assert.ok(idx073 > idx072, '073_add_placement_drives_college_id must run after 072');
  assert.ok(idx074 > idx073, '074_reconcile_phase4_runtime_schema must run after 073');

  const sql062 = fs.readFileSync(path.join(migrationsDir, '062_ensure_departments_college_id.sql'), 'utf8');
  assert.ok(!/^\s*(BEGIN|COMMIT)\s*;/im.test(sql062), '062 must rely on runner transaction');
  assert.match(sql062, /pg_constraint/i, '062 must inspect existing FK constraints explicitly');
  assert.match(sql062, /uq_departments_college_name/i, '062 must create per-college unique name index');
  assert.match(sql062, /uq_departments_global_name/i, '062 must preserve global unique name index');

  const sql071 = fs.readFileSync(path.join(migrationsDir, '071_remediate_phase1_department_integrity.sql'), 'utf8');
  assert.ok(!/^\s*(BEGIN|COMMIT)\s*;/im.test(sql071), '071 must rely on runner transaction');
  assert.match(sql071, /trg_students_department_ownership/i, '071 must install student ownership trigger');
  assert.match(sql071, /trg_departments_college_change_guard/i, '071 must install department change guard trigger');

  const sql072 = fs.readFileSync(path.join(migrationsDir, '072_ensure_nomination_shortlist_tenant_columns.sql'), 'utf8');
  assert.ok(!/^\s*(BEGIN|COMMIT)\s*;/im.test(sql072), '072 must rely on runner transaction');
  assert.match(sql072, /fk_student_nominations_college/i, '072 must ensure nomination college FK');
  assert.match(sql072, /fk_shortlisted_students_college/i, '072 must ensure shortlist college FK');
  assert.match(sql072, /idx_student_nominations_college_id/i, '072 must index student_nominations.college_id');
  assert.match(sql072, /idx_student_nominations_drive_id/i, '072 must index student_nominations.drive_id');
  assert.match(sql072, /idx_shortlisted_students_college_id/i, '072 must index shortlisted_students.college_id');
});

test('Migration Runner: splitSqlStatements supports tagged dollar-quoted blocks, comments, and quotes', () => {
  const sample = `
    -- Comment with ; inside
    /* Block comment with ; and $tag$ inside */
    INSERT INTO logs(msg) VALUES ('semi;colon ''escaped''; still string');
    CREATE FUNCTION fn_test() RETURNS void AS $fn_body$
    BEGIN
      PERFORM 1;
      RAISE NOTICE 'inside; tag';
    END;
    $fn_body$ LANGUAGE plpgsql;
    DO $$ BEGIN PERFORM 2; END $$;
  `;
  const stmts = splitSqlStatements(sample);
  assert.strictEqual(stmts.length, 3);
  assert.match(stmts[0], /INSERT INTO logs/);
  assert.match(stmts[1], /\$fn_body\$[\s\S]*PERFORM 1;[\s\S]*\$fn_body\$/);
  assert.match(stmts[2], /DO \$\$ BEGIN PERFORM 2; END \$\$/);
});

test('Migration Runner: missing files fail pre-flight before touching schema_migrations', async () => {
  let queriesExecuted = 0;
  const fakeClient = {
    async query() {
      queriesExecuted += 1;
      return { rows: [], rowCount: 0 };
    },
  };

  await assert.rejects(
    runMigrations({
      client: fakeClient,
      files: ['999_does_not_exist_phase1.sql'],
    }),
    /Missing registered migration file\(s\): 999_does_not_exist_phase1\.sql/
  );
  assert.strictEqual(queriesExecuted, 0, 'Pre-flight must fail before any DB queries execute');
});

test('Migration Runner: rolled-back duplicate error never inserts into schema_migrations by default', async () => {
  const insertedLedger = [];
  let rollbackCount = 0;

  const fakeClient = {
    async query(sql, params = []) {
      const text = String(sql).replace(/\s+/g, ' ').trim();
      if (/^SELECT name FROM schema_migrations/i.test(text)) return { rows: [] };
      if (/^SELECT 1 FROM schema_migrations/i.test(text)) return { rows: [], rowCount: 0 };
      if (/^(BEGIN|COMMIT|SET search_path|SELECT pg_advisory|CREATE TABLE IF NOT EXISTS schema_migrations)/i.test(text)) {
        return { rows: [], rowCount: 0 };
      }
      if (/^ROLLBACK$/i.test(text)) {
        rollbackCount += 1;
        return { rows: [] };
      }
      if (/^INSERT INTO schema_migrations/i.test(text)) {
        insertedLedger.push(params[0]);
        return { rows: [] };
      }
      if (/CREATE TABLE already_exists_partial/i.test(text)) {
        const err = new Error('relation "already_exists_partial" already exists');
        err.code = '42P07';
        throw err;
      }
      return { rows: [], rowCount: 0 };
    },
  };

  await assert.rejects(
    runMigrations({
      client: fakeClient,
      files: ['998_partial_dup.sql'],
      virtualMigrations: {
        '998_partial_dup.sql': 'INSERT INTO t VALUES (1); CREATE TABLE already_exists_partial (id INT);',
      },
    }),
    /already exists/
  );
  assert.strictEqual(rollbackCount, 1);
  assert.deepStrictEqual(insertedLedger, []);

  // Even if allowLegacyAdoption=true, unverified migrations without a postcondition check must fail
  await assert.rejects(
    runMigrations({
      client: fakeClient,
      files: ['998_partial_dup.sql'],
      allowLegacyAdoption: true,
      virtualMigrations: {
        '998_partial_dup.sql': 'CREATE TABLE already_exists_partial (id INT);',
      },
    }),
    /No comprehensive postcondition verifier exists/
  );
  assert.deepStrictEqual(insertedLedger, []);
});

test('Migration Runner: verifyMigrationPostconditions checks schema-qualified targets', async () => {
  const captured = [];
  const fakeClient = {
    async query(sql, params = []) {
      captured.push({ sql: String(sql).replace(/\s+/g, ' ').trim(), params });
      return { rows: [{ ok: 1, udt_name: 'int4', tbl: 'isolated.lessons', count: 0 }] };
    },
  };

  assert.strictEqual(
    await verifyMigrationPostconditions(fakeClient, '062_ensure_departments_college_id.sql', 'isolated_s'),
    true
  );
  assert.strictEqual(captured[0].params[0], 'isolated_s');

  assert.strictEqual(
    await verifyMigrationPostconditions(fakeClient, '003_create_lesson_resource_tables.sql', 'isolated_s'),
    true
  );
  assert.strictEqual(captured[1].params[0], '"isolated_s"."lessons"');

  assert.strictEqual(
    await verifyMigrationPostconditions(fakeClient, '999_unverified.sql', 'isolated_s'),
    false
  );
});

test('Fresh Guard & localDbGuard: runMigrationsFresh and verifyLocalPgTarget enforce strict local target safety', async () => {
  // Missing confirmation or env opt-in fails
  assert.throws(
    () => assertSafeFreshTarget({ dbName: 'pragati_bootstrap_test', serverHost: '127.0.0.1', serverPort: 5001 }),
    /explicit confirmation/
  );

  // Refuses production
  assert.throws(
    () =>
      assertSafeFreshTarget({
        dbName: 'pragati_bootstrap_test',
        serverHost: '127.0.0.1',
        serverPort: 5001,
        confirmFresh: true,
        allowFreshEnv: true,
        nodeEnv: 'production',
      }),
    /production/
  );

  // Refuses Supabase/cloud URL
  assert.throws(
    () =>
      assertSafeFreshTarget({
        dbName: 'pragati_bootstrap_test',
        serverHost: '127.0.0.1',
        connectionString: 'postgresql://user:pass@aws-0-ap-southeast-2.pooler.supabase.com:5432/postgres',
        confirmFresh: true,
        allowFreshEnv: true,
        nodeEnv: 'test',
      }),
    /remote\/managed host/
  );

  // Refuses pragati_test public schema
  assert.throws(
    () =>
      assertSafeFreshTarget({
        dbName: 'pragati_test',
        serverHost: '127.0.0.1',
        serverPort: 5001,
        connectionString: 'postgresql://postgres:x@127.0.0.1:5001/pragati_test',
        confirmFresh: true,
        allowFreshEnv: true,
        nodeEnv: 'test',
      }),
    /pragati_test/
  );

  // Accepts disposable bootstrap DB on 127.0.0.1:5001
  assertSafeFreshTarget({
    dbName: 'pragati_bootstrap_test',
    serverHost: '127.0.0.1',
    serverPort: 5001,
    connectionString: 'postgresql://postgres:x@127.0.0.1:5001/pragati_bootstrap_test',
    confirmFresh: true,
    allowFreshEnv: true,
    nodeEnv: 'test',
  });

  // runMigrationsFresh itself rejects unguarded call even with a fake client
  const untouchedClient = {
    async query(sql) {
      if (/DROP TABLE/i.test(sql)) throw new Error('Must not DROP TABLE without passing guards');
      return { rows: [{ db_name: 'pragati_test', server_host: '127.0.0.1', server_port: 5001 }] };
    },
  };
  await assert.rejects(
    runMigrationsFresh({ client: untouchedClient, confirmFresh: false }),
    /explicit confirmation/
  );

  // verifyLocalPgTarget checks actual server identity
  const validLocalRunner = {
    async query() {
      return { rows: [{ db: 'pragati_test', host: '127.0.0.1', port: 5001 }] };
    },
  };
  const verified = await verifyLocalPgTarget(validLocalRunner, {
    connectionString: 'postgresql://postgres:pw@127.0.0.1:5001/pragati_test',
  });
  assert.deepStrictEqual(verified, { database: 'pragati_test', host: '127.0.0.1', port: 5001 });

  await assert.rejects(
    verifyLocalPgTarget(validLocalRunner, {
      connectionString: 'postgresql://postgres:pw@db.example.supabase.co:5432/postgres',
    }),
    /remote or managed cloud/
  );
});

test('Migration Runner: isPoolRunner and ensureSchemaMigrationsTable handle pg.Client, PoolClient, and Pool safely', async () => {
  const realClient = new pg.Client({ connectionString: 'postgresql://postgres:pw@127.0.0.1:5432/pragati_test' });
  let clientConnectCalls = 0;
  const queries = [];
  realClient.connect = async () => {
    clientConnectCalls += 1;
    throw new Error('pg.Client.connect() must not be called by ensureSchemaMigrationsTable or runMigrations');
  };
  realClient.query = async (sql) => {
    queries.push(String(sql).replace(/\s+/g, ' ').trim());
    return { rows: [] };
  };

  assert.strictEqual(isPoolRunner(realClient), false, 'pg.Client instance must not be treated as a Pool');
  assert.strictEqual(
    isPoolRunner({ connect: async () => {}, release: () => {}, query: async () => ({ rows: [] }) }),
    false,
    'Borrowed PoolClient with release() must not be treated as a Pool'
  );
  assert.strictEqual(
    isPoolRunner({ query: async () => ({ rows: [] }) }),
    false,
    'Client without connect() must not be treated as a Pool'
  );

  await ensureSchemaMigrationsTable(realClient, 'isolated_schema');
  assert.strictEqual(clientConnectCalls, 0);
  assert.ok(queries.some((q) => /SET search_path TO "isolated_schema", public/.test(q)));
  assert.ok(queries.some((q) => /CREATE TABLE IF NOT EXISTS schema_migrations/.test(q)));

  // Also test runMigrations with connected pg.Client (no files executed)
  await runMigrations({ client: realClient, files: [], schema: 'isolated_schema' });
  assert.strictEqual(clientConnectCalls, 0);

  // Pool-like runner must check out and release a client
  let poolConnectCalls = 0;
  let poolReleaseCalls = 0;
  const borrowedClient = {
    async query() {
      return { rows: [] };
    },
    release() {
      poolReleaseCalls += 1;
    },
  };
  const fakePool = {
    async connect() {
      poolConnectCalls += 1;
      return borrowedClient;
    },
    async query() {
      return { rows: [] };
    },
  };
  assert.strictEqual(isPoolRunner(fakePool), true, 'Pool with connect() and without release() must be detected');
  await ensureSchemaMigrationsTable(fakePool);
  assert.strictEqual(poolConnectCalls, 1);
  assert.strictEqual(poolReleaseCalls, 1);

  // Postcondition check for 072
  const valid072Client = {
    async query(sql) {
      if (String(sql).includes("table_name = 'student_nominations'")) {
        return { rows: [{ column_name: 'college_id' }, { column_name: 'drive_id' }] };
      }
      if (String(sql).includes("table_name = 'shortlisted_students'")) {
        return { rows: [{ column_name: 'college_id' }] };
      }
      return { rows: [] };
    },
  };
  assert.strictEqual(
    await verifyMigrationPostconditions(valid072Client, '072_ensure_nomination_shortlist_tenant_columns.sql', 'isolated_s'),
    true
  );

  const invalid072Client = {
    async query() {
      return { rows: [{ column_name: 'college_id' }] }; // missing drive_id on student_nominations
    },
  };
  await assert.rejects(
    verifyMigrationPostconditions(invalid072Client, '072_ensure_nomination_shortlist_tenant_columns.sql', 'isolated_s'),
    /student_nominations\(college_id, drive_id\)/
  );
});
