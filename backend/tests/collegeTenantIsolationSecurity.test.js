import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { resolveDbSslConfig } from '../config/db.js';
import { runMigrations } from '../scripts/migrate.js';
import {
  updateNomination,
  updateNominationWithShortlist,
  deleteNomination,
  createNomination,
  getNominationByIdScoped,
  getNominatedStudents,
  bulkCreateNominations,
  validateCollegeId as validateNominationCollegeId,
} from '../models/collegeNominations.model.js';
import {
  updateShortlist,
  removeShortlistedStudent,
  createShortlist,
  getShortlistByIdScoped,
  getShortlistedStudents,
  bulkCreateShortlists,
  validateCollegeId as validateShortlistCollegeId,
} from '../models/collegeShortlists.model.js';
import {
  bulkNominateStudentsService,
  updateNominationService,
  removeNominationService,
} from '../services/collegeNominations.service.js';
import {
  bulkShortlistStudentsService,
  updateShortlistService,
  removeShortlistedStudentService,
} from '../services/collegeShortlists.service.js';
import { normalizeAndValidateIds } from '../utils/idValidator.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

/**
 * Validates that tests never run against a forbidden production database URL.
 */
function assertSafeTestEnvironment(connString) {
  if (!connString) {
    throw new Error('Test aborted: POSTGRESQL_URI is missing');
  }
  const parsed = new URL(connString.replace(/^postgresql:\/\//, 'http://'));
  const host = parsed.hostname.toLowerCase();
  const dbName = parsed.pathname.toLowerCase();
  if (process.env.NODE_ENV === 'production' || host.includes('prod-db') || dbName.includes('production')) {
    throw new Error(`Test aborted: Destructive tests cannot run against production database (${host})`);
  }
}

describe('College Module — Isolated Test Schema Tenant Isolation & Security Suite', () => {
  let isolatedClient;
  let isolatedSchema;

  let collegeA;
  let collegeB;
  let studentA;
  let studentB;
  let nominationA;
  let nominationB;
  let shortlistA;
  let shortlistB;
  let testCompanyId;
  let testCompanyName;

  before(async () => {
    // 1. Guard against unsafe test execution against production databases
    assertSafeTestEnvironment(process.env.POSTGRESQL_URI);

    // 2. Instantiate a dedicated pg.Client for completely isolated test execution
    isolatedClient = new pg.Client({
      connectionString: process.env.POSTGRESQL_URI,
      ssl: resolveDbSslConfig(process.env.POSTGRESQL_URI, process.env),
    });
    await isolatedClient.connect();

    // 3. Create a unique disposable PostgreSQL schema
    isolatedSchema = `test_disposable_sec_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    await isolatedClient.query(`CREATE SCHEMA "${isolatedSchema}";`);
    await isolatedClient.query(`SET search_path TO "${isolatedSchema}";`);

    // 4. Create base baseline tables strictly inside the disposable schema
    await isolatedClient.query(`
      CREATE TABLE colleges (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255),
        profile_code VARCHAR(50),
        status VARCHAR(50) DEFAULT 'approved'
      );

      CREATE TABLE departments (
        id SERIAL PRIMARY KEY,
        college_id INTEGER REFERENCES colleges(id) ON DELETE CASCADE,
        name VARCHAR(255) NOT NULL,
        code VARCHAR(50),
        is_active BOOLEAN DEFAULT TRUE
      );

      CREATE TABLE students (
        id SERIAL PRIMARY KEY,
        college_id INTEGER REFERENCES colleges(id) ON DELETE CASCADE,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        enrollment_no VARCHAR(100),
        department VARCHAR(255),
        department_id INTEGER REFERENCES departments(id) ON DELETE SET NULL,
        course VARCHAR(100),
        batch VARCHAR(50),
        cgpa NUMERIC(4,2) DEFAULT 8.0,
        placement_status VARCHAR(50) DEFAULT 'Eligible',
        status VARCHAR(50) DEFAULT 'verified'
      );

      CREATE TABLE companies (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255)
      );

      CREATE TABLE student_nominations (
        id SERIAL PRIMARY KEY,
        student_id INTEGER REFERENCES students(id) ON DELETE CASCADE,
        college_id INTEGER REFERENCES colleges(id) ON DELETE CASCADE,
        drive_id INTEGER,
        company_id INTEGER,
        company_name VARCHAR(255),
        role VARCHAR(100),
        package NUMERIC DEFAULT 0,
        nominated_by VARCHAR(100),
        status VARCHAR(50) DEFAULT 'Nominated',
        remarks TEXT,
        nomination_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (student_id, company_id)
      );

      CREATE TABLE shortlisted_students (
        id SERIAL PRIMARY KEY,
        nomination_id INTEGER,
        student_id INTEGER REFERENCES students(id) ON DELETE CASCADE,
        college_id INTEGER REFERENCES colleges(id) ON DELETE CASCADE,
        company_id INTEGER,
        company_name VARCHAR(255),
        round VARCHAR(100) DEFAULT 'Round 1',
        status VARCHAR(50) DEFAULT 'Shortlisted',
        remarks TEXT,
        shortlist_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE VIEW eligible_students AS SELECT * FROM students;

      CREATE TABLE schema_migrations (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) UNIQUE NOT NULL,
        executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await isolatedClient.query(`SET search_path TO "${isolatedSchema}", public;`);

    // 5. Seed test fixtures strictly inside the disposable schema
    const colA_res = await isolatedClient.query(
      `INSERT INTO colleges (name, email, profile_code)
       VALUES ('Security Test College Alpha', 'sec_a@test.edu', 'TESTA')
       RETURNING id, name;`
    );
    collegeA = colA_res.rows[0];

    const colB_res = await isolatedClient.query(
      `INSERT INTO colleges (name, email, profile_code)
       VALUES ('Security Test College Beta', 'sec_b@test.edu', 'TESTB')
       RETURNING id, name;`
    );
    collegeB = colB_res.rows[0];

    const compRes = await isolatedClient.query(
      `INSERT INTO companies (name, email)
       VALUES ('Acme Corp', 'info@acmesting.com')
       RETURNING id, name;`
    );
    testCompanyId = compRes.rows[0].id;
    testCompanyName = compRes.rows[0].name;

    const stuA_res = await isolatedClient.query(
      `INSERT INTO students (name, email, college_id, enrollment_no, course, batch, cgpa, placement_status, status)
       VALUES ('Alice Test Student', 'alice_sec@test.edu', $1, 'ENR001', 'B.Tech', '2026', 8.5, 'Eligible', 'verified')
       RETURNING id, name, college_id;`,
      [collegeA.id]
    );
    studentA = stuA_res.rows[0];

    const stuB_res = await isolatedClient.query(
      `INSERT INTO students (name, email, college_id, enrollment_no, course, batch, cgpa, placement_status, status)
       VALUES ('Bob Test Student', 'bob_sec@test.edu', $1, 'ENR002', 'B.Tech', '2026', 8.2, 'Eligible', 'verified')
       RETURNING id, name, college_id;`,
      [collegeB.id]
    );
    studentB = stuB_res.rows[0];

    const nomA_res = await isolatedClient.query(
      `INSERT INTO student_nominations (student_id, college_id, company_id, company_name, role, status, remarks)
       VALUES ($1, $2, $3, $4, 'Engineer', 'Nominated', 'Original Remarks A')
       RETURNING id, student_id, college_id, status, remarks;`,
      [studentA.id, collegeA.id, testCompanyId, testCompanyName]
    );
    nominationA = nomA_res.rows[0];

    const nomB_res = await isolatedClient.query(
      `INSERT INTO student_nominations (student_id, college_id, company_id, company_name, role, status, remarks)
       VALUES ($1, $2, $3, $4, 'Analyst', 'Nominated', 'Original Remarks B')
       RETURNING id, student_id, college_id, status, remarks;`,
      [studentB.id, collegeB.id, testCompanyId, testCompanyName]
    );
    nominationB = nomB_res.rows[0];

    const shortA_res = await isolatedClient.query(
      `INSERT INTO shortlisted_students (student_id, college_id, nomination_id, company_id, company_name, round, status)
       VALUES ($1, $2, $3, $4, $5, 'Round 1', 'Shortlisted')
       RETURNING id, student_id, college_id, round, status;`,
      [studentA.id, collegeA.id, nominationA.id, testCompanyId, testCompanyName]
    );
    shortlistA = shortA_res.rows[0];

    const shortB_res = await isolatedClient.query(
      `INSERT INTO shortlisted_students (student_id, college_id, nomination_id, company_id, company_name, round, status)
       VALUES ($1, $2, $3, $4, $5, 'Round 1', 'Shortlisted')
       RETURNING id, student_id, college_id, round, status;`,
      [studentB.id, collegeB.id, nominationB.id, testCompanyId, testCompanyName]
    );
    shortlistB = shortB_res.rows[0];
  });

  after(async () => {
    // Drop the disposable schema cleanly and close isolated connection
    try {
      if (isolatedSchema) {
        await isolatedClient.query(`DROP SCHEMA IF EXISTS "${isolatedSchema}" CASCADE;`);
      }
    } finally {
      await isolatedClient.end();
    }
  });

  test('1. Read Isolation: Scoped getters prevent cross-tenant data leakage', async () => {
    // College A queries its own nomination by ID -> succeeds
    const scopedNomA = await getNominationByIdScoped(nominationA.id, collegeA.id, isolatedClient);
    assert.ok(scopedNomA);
    assert.strictEqual(scopedNomA.id, nominationA.id);

    // College A attempts to read College B nomination by ID -> returns null
    const foreignNom = await getNominationByIdScoped(nominationB.id, collegeA.id, isolatedClient);
    assert.strictEqual(foreignNom, null, 'College A must not be able to read College B nomination');

    // College A queries its own shortlist by ID -> succeeds
    const scopedShortA = await getShortlistByIdScoped(shortlistA.id, collegeA.id, isolatedClient);
    assert.ok(scopedShortA);
    assert.strictEqual(scopedShortA.id, shortlistA.id);

    // College A attempts to read College B shortlist by ID -> returns null
    const foreignShort = await getShortlistByIdScoped(shortlistB.id, collegeA.id, isolatedClient);
    assert.strictEqual(foreignShort, null, 'College A must not be able to read College B shortlist');

    // College A queries company nominations -> only returns Student A
    const compNoms = await getNominatedStudents(testCompanyId, collegeA.id, isolatedClient);
    assert.ok(compNoms.every((n) => Number(n.college_id) === Number(collegeA.id)));
  });

  test('2. Mutation Ownership: College A cannot update College B nomination (SQL WHERE college_id)', async () => {
    const beforeCheck = await isolatedClient.query(
      'SELECT status, remarks FROM student_nominations WHERE id = $1;',
      [nominationB.id]
    );
    assert.strictEqual(beforeCheck.rows[0].status, 'Nominated');
    assert.strictEqual(beforeCheck.rows[0].remarks, 'Original Remarks B');

    // College A attempts mutation on College B nomination
    const updated = await updateNomination(
      nominationB.id,
      { status: 'Shortlisted', remarks: 'Hacked by College A' },
      collegeA.id,
      isolatedClient
    );
    assert.strictEqual(updated, null, 'Model mutation must return null when college_id does not match');

    // Service throws 403
    await assert.rejects(
      async () => {
        await updateNominationService(
          nominationB.id,
          { status: 'Shortlisted', remarks: 'Hacked' },
          collegeA.id,
          isolatedClient
        );
      },
      (err) => {
        assert.ok(err.statusCode === 403 || err.statusCode === 404, `Expected 403/404, got ${err.statusCode}`);
        return true;
      }
    );

    // Database state remains unchanged
    const afterCheck = await isolatedClient.query(
      'SELECT status, remarks FROM student_nominations WHERE id = $1;',
      [nominationB.id]
    );
    assert.strictEqual(afterCheck.rows[0].status, 'Nominated');
    assert.strictEqual(afterCheck.rows[0].remarks, 'Original Remarks B');
  });

  test('3. Mutation Ownership: College A cannot delete College B nomination (SQL WHERE college_id)', async () => {
    const deleted = await deleteNomination(nominationB.id, collegeA.id, isolatedClient);
    assert.strictEqual(deleted, null, 'Model deleteNomination must return null for foreign college_id');

    await assert.rejects(
      async () => {
        await removeNominationService(nominationB.id, collegeA.id, isolatedClient);
      },
      (err) => {
        assert.ok(err.statusCode === 403 || err.statusCode === 404, `Expected 403/404, got ${err.statusCode}`);
        return true;
      }
    );

    const checkRow = await isolatedClient.query(
      'SELECT id FROM student_nominations WHERE id = $1;',
      [nominationB.id]
    );
    assert.strictEqual(checkRow.rows.length, 1, 'Nomination must not be deleted');
  });

  test('4. Mutation Ownership: College A cannot update College B shortlist (SQL WHERE college_id)', async () => {
    const beforeCheck = await isolatedClient.query(
      'SELECT round, status FROM shortlisted_students WHERE id = $1;',
      [shortlistB.id]
    );
    assert.strictEqual(beforeCheck.rows[0].round, 'Round 1');

    const updated = await updateShortlist(
      shortlistB.id,
      { round: 'Final Round Hacked' },
      collegeA.id,
      isolatedClient
    );
    assert.strictEqual(updated, null, 'Model updateShortlist must return null for foreign college_id');

    await assert.rejects(
      async () => {
        await updateShortlistService(
          shortlistB.id,
          { round: 'Final Round' },
          collegeA.id,
          isolatedClient
        );
      },
      (err) => {
        assert.ok(err.statusCode === 403 || err.statusCode === 404, `Expected 403/404, got ${err.statusCode}`);
        return true;
      }
    );

    const afterCheck = await isolatedClient.query(
      'SELECT round FROM shortlisted_students WHERE id = $1;',
      [shortlistB.id]
    );
    assert.strictEqual(afterCheck.rows[0].round, 'Round 1');
  });

  test('5. Mutation Ownership: College A cannot delete College B shortlist (SQL WHERE college_id)', async () => {
    const deleted = await removeShortlistedStudent(shortlistB.id, collegeA.id, isolatedClient);
    assert.strictEqual(deleted, null, 'Model removeShortlistedStudent must return null for foreign college_id');

    await assert.rejects(
      async () => {
        await removeShortlistedStudentService(shortlistB.id, collegeA.id, isolatedClient);
      },
      (err) => {
        assert.ok(err.statusCode === 403 || err.statusCode === 404, `Expected 403/404, got ${err.statusCode}`);
        return true;
      }
    );

    const checkRow = await isolatedClient.query(
      'SELECT id FROM shortlisted_students WHERE id = $1;',
      [shortlistB.id]
    );
    assert.strictEqual(checkRow.rows.length, 1, 'Shortlist record must remain intact');
  });

  test('6. Direct Model Creation: Rejects cross-tenant nominations and shortlists', async () => {
    // A. College A cannot nominate College B's student
    await assert.rejects(
      async () => {
        await createNomination({
          student_id: studentB.id, // belongs to College B
          college_id: collegeA.id,
          company_id: testCompanyId,
          company_name: testCompanyName,
          role: 'Engineer',
        }, isolatedClient);
      },
      (err) => {
        assert.strictEqual(err.statusCode, 403);
        assert.ok(err.message.includes('belongs to another college'));
        return true;
      }
    );

    // B. College A cannot shortlist College B's student
    await assert.rejects(
      async () => {
        await createShortlist({
          student_id: studentB.id, // belongs to College B
          college_id: collegeA.id,
          company_id: testCompanyId,
          company_name: testCompanyName,
        }, isolatedClient);
      },
      (err) => {
        assert.strictEqual(err.statusCode, 403);
        assert.ok(err.message.includes('belongs to another college'));
        return true;
      }
    );

    // C. College A cannot create shortlist using College B's nomination
    await assert.rejects(
      async () => {
        await createShortlist({
          student_id: studentA.id, // student belongs to College A
          nomination_id: nominationB.id, // nomination belongs to College B
          college_id: collegeA.id,
        }, isolatedClient);
      },
      (err) => {
        assert.strictEqual(err.statusCode, 403);
        assert.ok(err.message.includes('belongs to another college'));
        return true;
      }
    );

    // D. College A cannot create shortlist with mismatched student/nomination relationship
    // Create another student under College A
    const otherStudentRes = await isolatedClient.query(
      `INSERT INTO students (name, email, college_id, enrollment_no, course, batch)
       VALUES ('Alice Colleague', 'alice2@test.edu', $1, 'ENR003', 'B.Tech', '2026')
       RETURNING id;`,
      [collegeA.id]
    );
    const otherStudentA = otherStudentRes.rows[0];

    await assert.rejects(
      async () => {
        await createShortlist({
          student_id: otherStudentA.id, // College A student, but nominationA belongs to studentA
          nomination_id: nominationA.id,
          college_id: collegeA.id,
        }, isolatedClient);
      },
      (err) => {
        assert.strictEqual(err.statusCode, 400);
        assert.ok(err.message.includes('Mismatched relationship'));
        return true;
      }
    );

    // E. Same-college creation succeeds!
    const validNom = await createNomination({
      student_id: otherStudentA.id,
      college_id: collegeA.id,
      company_id: testCompanyId,
      company_name: testCompanyName,
      role: 'QA Specialist',
    }, isolatedClient);
    assert.ok(validNom);
    assert.strictEqual(validNom.student_id, otherStudentA.id);
  });

  test('7. Multi-Tenant Department Scoping & Isolated Migration Runner (Scenarios A, B, C)', async () => {
    // Dedicated isolated sub-schema specifically for migration execution verification
    const migSchema = `test_disposable_mig_${Date.now()}`;
    await isolatedClient.query(`CREATE SCHEMA "${migSchema}";`);
    await isolatedClient.query(`SET search_path TO "${migSchema}", public;`);

    try {
      await isolatedClient.query(`
        CREATE TABLE colleges (
          id SERIAL PRIMARY KEY,
          name VARCHAR(255) NOT NULL
        );
        CREATE TABLE departments (
          id SERIAL PRIMARY KEY,
          college_id INTEGER REFERENCES colleges(id) ON DELETE CASCADE,
          name VARCHAR(255) NOT NULL,
          code VARCHAR(50)
        );
        CREATE TABLE students (
          id SERIAL PRIMARY KEY,
          college_id INTEGER REFERENCES colleges(id) ON DELETE CASCADE,
          name VARCHAR(255) NOT NULL,
          email VARCHAR(255) UNIQUE NOT NULL,
          department VARCHAR(255),
          course VARCHAR(100),
          batch VARCHAR(50),
          status VARCHAR(50)
        );
      `);

      const identicalDeptName = 'Information Technology';
      await isolatedClient.query(`
        INSERT INTO colleges (name) VALUES ('College Alpha'), ('College Beta');
        INSERT INTO departments (college_id, name, code) VALUES 
          (1, '${identicalDeptName}', 'IT'),
          (2, '${identicalDeptName}', 'IT');
        INSERT INTO students (college_id, name, email, department, course, batch, status) VALUES 
          (1, 'Alice Alpha', 'alice@alpha.edu', '${identicalDeptName}', 'B.Tech', '2026', 'active'),
          (2, 'Bob Beta', 'bob@beta.edu', '${identicalDeptName}', 'B.Tech', '2026', 'active');
      `);

      // SCENARIO A: Fresh schema runs both 063 & 064
      const resA = await runMigrations({
        client: isolatedClient,
        schema: migSchema,
        files: ['063_link_student_departments.sql', '064_fix_student_department_tenant_scoping.sql']
      });
      assert.strictEqual(resA.completed, 2, 'Scenario A: Both 063 and 064 must execute on fresh schema');

      const trackedA = await isolatedClient.query('SELECT name FROM schema_migrations ORDER BY name;');
      assert.deepStrictEqual(
        trackedA.rows.map(r => r.name),
        ['063_link_student_departments.sql', '064_fix_student_department_tenant_scoping.sql']
      );

      const studentsA = await isolatedClient.query(`
        SELECT s.id, s.name, s.college_id, s.department_id, d.college_id AS dept_college_id
        FROM students s
        JOIN departments d ON s.department_id = d.id
        ORDER BY s.id;
      `);
      assert.strictEqual(studentsA.rows.length, 2);
      assert.strictEqual(studentsA.rows[0].college_id, 1);
      assert.strictEqual(studentsA.rows[0].dept_college_id, 1);
      assert.strictEqual(studentsA.rows[1].college_id, 2);
      assert.strictEqual(studentsA.rows[1].dept_college_id, 2);

      // SCENARIO B: Deliberate cross-tenant link repair
      await isolatedClient.query('UPDATE students SET department_id = 2 WHERE id = 1;');
      await isolatedClient.query("DELETE FROM schema_migrations WHERE name = '064_fix_student_department_tenant_scoping.sql';");

      const resB = await runMigrations({
        client: isolatedClient,
        schema: migSchema,
        files: ['063_link_student_departments.sql', '064_fix_student_department_tenant_scoping.sql']
      });
      assert.strictEqual(resB.skipped, 1, '063 must be skipped as already recorded');
      assert.strictEqual(resB.completed, 1, '064 must execute');

      const postCheckB = await isolatedClient.query(`
        SELECT s.id, s.college_id, s.department_id, d.college_id AS dept_college_id
        FROM students s
        JOIN departments d ON s.department_id = d.id
        ORDER BY s.id;
      `);
      assert.strictEqual(postCheckB.rows[0].department_id, 1, 'Student A cross-link must be repaired back to Dept 1 (College Alpha)');
      assert.strictEqual(postCheckB.rows[0].dept_college_id, 1);
      assert.strictEqual(postCheckB.rows[1].department_id, 2);
      assert.strictEqual(postCheckB.rows[1].dept_college_id, 2);

      // Zero cross-tenant links system-wide
      const mismatchCheck = await isolatedClient.query(`
        SELECT COUNT(*)::int AS count
        FROM students s
        JOIN departments d ON s.department_id = d.id
        WHERE s.college_id != d.college_id;
      `);
      assert.strictEqual(mismatchCheck.rows[0].count, 0, 'No cross-tenant links remain');

      // SCENARIO C: Idempotent rerun
      const resC = await runMigrations({
        client: isolatedClient,
        schema: migSchema,
        files: ['063_link_student_departments.sql', '064_fix_student_department_tenant_scoping.sql']
      });
      assert.strictEqual(resC.skipped, 2, 'Scenario C: Both 063 and 064 must be skipped');
      assert.strictEqual(resC.completed, 0, 'Scenario C: Zero migrations should execute on repeat');

      // SCENARIO D: Partial failure, abort, and complete transaction rollback
      await assert.rejects(
        async () => {
          await runMigrations({
            client: isolatedClient,
            schema: migSchema,
            files: ['999_fail_test.sql'],
            virtualMigrations: {
              '999_fail_test.sql': 'CREATE TABLE fail_rollback_probe (id int); SELECT * FROM non_existent_table_probe_err;'
            }
          });
        },
        (err) => {
          assert.ok(err, 'Migration runner must throw on statement failure');
          return true;
        }
      );

      // Verify fail_rollback_probe table was rolled back (0 rows in information_schema)
      const probeRes = await isolatedClient.query(
        "SELECT 1 FROM information_schema.tables WHERE table_schema = $1 AND table_name = 'fail_rollback_probe';",
        [migSchema]
      );
      assert.strictEqual(probeRes.rows.length, 0, 'Failed migration must roll back completely');

      // Verify failed migration is NOT recorded in schema_migrations
      const trackFailCheck = await isolatedClient.query(
        "SELECT 1 FROM schema_migrations WHERE name = '999_fail_test.sql';"
      );
      assert.strictEqual(trackFailCheck.rows.length, 0, 'Failed migration must not be tracked in schema_migrations');

      // SCENARIO E: Corrected migration succeeds
      const resE = await runMigrations({
        client: isolatedClient,
        schema: migSchema,
        files: ['999_fail_test.sql'],
        virtualMigrations: {
          '999_fail_test.sql': 'CREATE TABLE fail_rollback_probe (id int);'
        }
      });
      assert.strictEqual(resE.completed, 1, 'Fixed migration must execute and complete');

      const probeSuccessRes = await isolatedClient.query(
        "SELECT 1 FROM information_schema.tables WHERE table_schema = $1 AND table_name = 'fail_rollback_probe';",
        [migSchema]
      );
      assert.strictEqual(probeSuccessRes.rows.length, 1, 'Table must exist after fixed migration');

      // SCENARIO F: Rerun skips already-applied migration
      const resF = await runMigrations({
        client: isolatedClient,
        schema: migSchema,
        files: ['999_fail_test.sql'],
        virtualMigrations: {
          '999_fail_test.sql': 'CREATE TABLE fail_rollback_probe (id int);'
        }
      });
      assert.strictEqual(resF.skipped, 1, 'Rerun must skip already applied migration');
      assert.strictEqual(resF.completed, 0, 'Rerun must execute 0 migrations');
    } finally {
      await isolatedClient.query(`DROP SCHEMA IF EXISTS "${migSchema}" CASCADE;`);
      // Restore search path to primary isolatedSchema
      await isolatedClient.query(`SET search_path TO "${isolatedSchema}", public;`);
    }
  });

  test('8. Bulk Transaction Rollback: Mixed-tenant batch is rejected and all changes roll back', async () => {
    const nomCountBefore = await isolatedClient.query(
      'SELECT COUNT(*)::int as count FROM student_nominations;'
    );
    const initialNomCount = nomCountBefore.rows[0].count;

    // College A attempts bulk nominate with mixed-tenant batch [studentA.id, studentB.id]
    await assert.rejects(
      async () => {
        await bulkNominateStudentsService({
          student_ids: [studentA.id, studentB.id],
          college_id: collegeA.id,
          company_id: testCompanyId,
          company_name: 'Rollback Test Corp',
          role: 'Dev',
          package: 12,
        }, isolatedClient);
      },
      (err) => {
        assert.strictEqual(err.statusCode, 403, 'Must reject mixed tenant batch with 403');
        assert.ok(err.message.includes('belongs to another college'));
        return true;
      }
    );

    const nomCountAfter = await isolatedClient.query(
      'SELECT COUNT(*)::int as count FROM student_nominations;'
    );
    assert.strictEqual(
      nomCountAfter.rows[0].count,
      initialNomCount,
      'Transaction must roll back entirely: no partial inserts permitted'
    );

    const shortCountBefore = await isolatedClient.query(
      'SELECT COUNT(*)::int as count FROM shortlisted_students;'
    );
    const initialShortCount = shortCountBefore.rows[0].count;

    await assert.rejects(
      async () => {
        await bulkShortlistStudentsService({
          student_ids: [studentA.id, studentB.id],
          college_id: collegeA.id,
          company_id: testCompanyId,
          company_name: 'Rollback Test Corp',
          round: 'Round 1',
        }, isolatedClient);
      },
      (err) => {
        assert.strictEqual(err.statusCode, 403, 'Must reject mixed tenant batch with 403');
        assert.ok(err.message.includes('belongs to another college'));
        return true;
      }
    );

    const shortCountAfter = await isolatedClient.query(
      'SELECT COUNT(*)::int as count FROM shortlisted_students;'
    );
    assert.strictEqual(
      shortCountAfter.rows[0].count,
      initialShortCount,
      'Transaction must roll back entirely: no partial shortlists permitted'
    );
  });

  test('9. Bulk ID Normalization & Validation: Rejects invalid, floats, negatives, and duplicates cleanly', () => {
    const valid = normalizeAndValidateIds([10, '11', '12'], 'student_ids');
    assert.deepStrictEqual(valid, [10, 11, 12]);

    assert.throws(
      () => normalizeAndValidateIds([10, '11', 10, '12'], 'student_ids'),
      (err) => {
        assert.strictEqual(err.statusCode, 400);
        assert.ok(err.message.includes('Duplicate student_ids detected'));
        return true;
      }
    );

    assert.throws(
      () => normalizeAndValidateIds(['abc'], 'student_ids'),
      (err) => {
        assert.strictEqual(err.statusCode, 400);
        assert.ok(err.message.includes('valid positive integer'));
        return true;
      }
    );

    assert.throws(
      () => normalizeAndValidateIds([-5], 'student_ids'),
      (err) => {
        assert.strictEqual(err.statusCode, 400);
        return true;
      }
    );

    assert.throws(
      () => normalizeAndValidateIds([3.14], 'student_ids'),
      (err) => {
        assert.strictEqual(err.statusCode, 400);
        return true;
      }
    );

    assert.throws(
      () => normalizeAndValidateIds([], 'student_ids'),
      (err) => {
        assert.strictEqual(err.statusCode, 400);
        return true;
      }
    );
  });

  test('10. Strict College ID Validation: Rejects 1.5, Infinity, NaN, "abc", 0, null, negatives & accepts valid safe integer IDs', () => {
    const invalidInputs = [1.5, '1.5', Infinity, -Infinity, NaN, 'abc', 0, '0', -1, -5, '', '   ', null, undefined, true, false, Number.MAX_SAFE_INTEGER + 10];

    for (const input of invalidInputs) {
      assert.throws(
        () => validateNominationCollegeId(input, 'testOperation'),
        (err) => {
          assert.strictEqual(err.statusCode, 403, `Input ${String(input)} must throw 403`);
          assert.ok(err.message.includes('college_id) is strictly required'));
          return true;
        }
      );

      assert.throws(
        () => validateShortlistCollegeId(input, 'testOperation'),
        (err) => {
          assert.strictEqual(err.statusCode, 403, `Input ${String(input)} must throw 403`);
          assert.ok(err.message.includes('college_id) is strictly required'));
          return true;
        }
      );
    }

    assert.strictEqual(validateNominationCollegeId(1), 1);
    assert.strictEqual(validateNominationCollegeId(2), 2);
    assert.strictEqual(validateNominationCollegeId('5'), 5);
    assert.strictEqual(validateNominationCollegeId(100), 100);

    assert.strictEqual(validateShortlistCollegeId(1), 1);
    assert.strictEqual(validateShortlistCollegeId(2), 2);
    assert.strictEqual(validateShortlistCollegeId('5'), 5);
    assert.strictEqual(validateShortlistCollegeId(100), 100);
  });

  test('11. Model Mutation Security: Calling nomination model mutations without college_id throws 403 & executes 0 SQL', async () => {
    const beforeRes = await isolatedClient.query('SELECT status, remarks FROM student_nominations WHERE id = $1', [nominationA.id]);
    const originalStatus = beforeRes.rows[0].status;
    const originalRemarks = beforeRes.rows[0].remarks;

    await assert.rejects(
      async () => {
        await updateNomination(nominationA.id, { status: 'Selected', remarks: 'Should not apply' }, undefined, isolatedClient);
      },
      (err) => {
        assert.strictEqual(err.statusCode, 403, 'Must throw 403 when college_id is omitted');
        assert.ok(err.message.includes('college_id) is strictly required'));
        return true;
      }
    );

    const invalidCollegeIds = [1.5, Infinity, NaN, 'abc', 0, -1];
    for (const invalidId of invalidCollegeIds) {
      await assert.rejects(
        async () => {
          await updateNomination(nominationA.id, { status: 'Selected', remarks: 'Should not apply' }, invalidId, isolatedClient);
        },
        (err) => {
          assert.strictEqual(err.statusCode, 403, `Invalid college_id ${invalidId} must throw 403`);
          return true;
        }
      );
    }

    await assert.rejects(
      async () => {
        await updateNominationWithShortlist(nominationA.id, { status: 'Approved', remarks: 'Should not shortlist' }, null, isolatedClient);
      },
      (err) => {
        assert.strictEqual(err.statusCode, 403);
        assert.ok(err.message.includes('college_id) is strictly required'));
        return true;
      }
    );

    await assert.rejects(
      async () => {
        await deleteNomination(nominationA.id, null, isolatedClient);
      },
      (err) => {
        assert.strictEqual(err.statusCode, 403);
        assert.ok(err.message.includes('college_id) is strictly required'));
        return true;
      }
    );

    const afterRes = await isolatedClient.query('SELECT status, remarks FROM student_nominations WHERE id = $1', [nominationA.id]);
    assert.strictEqual(afterRes.rows.length, 1);
    assert.strictEqual(afterRes.rows[0].status, originalStatus);
    assert.strictEqual(afterRes.rows[0].remarks, originalRemarks);
  });

  test('12. Model Mutation Security: Calling shortlist model mutations without college_id throws 403 & executes 0 SQL', async () => {
    const beforeRes = await isolatedClient.query('SELECT round, status FROM shortlisted_students WHERE id = $1', [shortlistA.id]);
    const originalRound = beforeRes.rows[0].round;
    const originalStatus = beforeRes.rows[0].status;

    await assert.rejects(
      async () => {
        await updateShortlist(shortlistA.id, { round: 'Round 99' }, undefined, isolatedClient);
      },
      (err) => {
        assert.strictEqual(err.statusCode, 403);
        assert.ok(err.message.includes('college_id) is strictly required'));
        return true;
      }
    );

    const invalidCollegeIds = [1.5, Infinity, NaN, 'abc', 0, -1];
    for (const invalidId of invalidCollegeIds) {
      await assert.rejects(
        async () => {
          await updateShortlist(shortlistA.id, { round: 'Round 99' }, invalidId, isolatedClient);
        },
        (err) => {
          assert.strictEqual(err.statusCode, 403);
          return true;
        }
      );
    }

    await assert.rejects(
      async () => {
        await removeShortlistedStudent(shortlistA.id, null, isolatedClient);
      },
      (err) => {
        assert.strictEqual(err.statusCode, 403);
        assert.ok(err.message.includes('college_id) is strictly required'));
        return true;
      }
    );

    const afterRes = await isolatedClient.query('SELECT round, status FROM shortlisted_students WHERE id = $1', [shortlistA.id]);
    assert.strictEqual(afterRes.rows.length, 1);
    assert.strictEqual(afterRes.rows[0].round, originalRound);
    assert.strictEqual(afterRes.rows[0].status, originalStatus);
  });

  test('13. Model Mutation Security: Calling bulkCreateShortlists without college_id throws 403', async () => {
    const invalidCollegeIds = [undefined, null, '', 1.5, Infinity, NaN, 'abc', 0, -5];
    for (const invalidId of invalidCollegeIds) {
      await assert.rejects(
        async () => {
          await bulkCreateShortlists({
            nomination_ids: [nominationA.id],
            round: 'Interview Round',
            remarks: 'Bulk test',
            college_id: invalidId,
          }, isolatedClient);
        },
        (err) => {
          assert.strictEqual(err.statusCode, 403);
          assert.ok(err.message.includes('college_id) is strictly required'));
          return true;
        }
      );
    }

    // Valid positive integer succeeds
    const validRes = await bulkCreateShortlists({
      nomination_ids: [],
      student_ids: [],
      college_id: collegeA.id,
    }, isolatedClient);
    assert.deepStrictEqual(validRes, []);
  });

  test('14. Legacy NULL college_id Scoping: Preserves ownership resolution through student relationship', async () => {
    const stuLegRes = await isolatedClient.query(
      `INSERT INTO students (name, email, college_id, course, batch, status)
       VALUES ('Legacy Test Student', 'legacy_${Date.now()}@test.edu', $1, 'B.Tech', '2026', 'verified')
       RETURNING id, name, college_id;`,
      [collegeA.id]
    );
    const legacyStudent = stuLegRes.rows[0];

    const legNomRes = await isolatedClient.query(
      `INSERT INTO student_nominations (student_id, college_id, company_id, company_name, role, status, remarks)
       VALUES ($1, NULL, $2, $3, 'Legacy Developer', 'Nominated', 'Initial Legacy Remarks')
       RETURNING id, student_id, college_id;`,
      [legacyStudent.id, testCompanyId, testCompanyName]
    );
    const legacyNom = legNomRes.rows[0];
    assert.strictEqual(legacyNom.college_id, null, 'Nomination college_id must be NULL to simulate legacy record');

    const legShortRes = await isolatedClient.query(
      `INSERT INTO shortlisted_students (student_id, college_id, nomination_id, company_id, company_name, round, status)
       VALUES ($1, NULL, $2, $3, $4, 'Legacy Round', 'Shortlisted')
       RETURNING id, student_id, college_id;`,
      [legacyStudent.id, legacyNom.id, testCompanyId, testCompanyName]
    );
    const legacyShort = legShortRes.rows[0];
    assert.strictEqual(legacyShort.college_id, null, 'Shortlist college_id must be NULL to simulate legacy record');

    // College B (unauthorized) attempts to update College A's legacy nomination -> returns null
    const updatedByB = await updateNomination(
      legacyNom.id,
      { status: 'Shortlisted', remarks: 'Hacked by College B' },
      collegeB.id,
      isolatedClient
    );
    assert.strictEqual(updatedByB, null, 'College B must not update College A legacy record');

    // College A (authorized via student) updates legacy nomination -> succeeds!
    const updatedByA = await updateNomination(
      legacyNom.id,
      { status: 'Selected', remarks: 'Updated by College A' },
      collegeA.id,
      isolatedClient
    );
    assert.ok(updatedByA, 'College A must be able to update its legacy nomination via student relationship');
    assert.strictEqual(updatedByA.status, 'Selected');
    assert.strictEqual(updatedByA.remarks, 'Updated by College A');

    // College B attempts to update College A's legacy shortlist -> returns null
    const shortUpdatedByB = await updateShortlist(
      legacyShort.id,
      { round: 'College B Round' },
      collegeB.id,
      isolatedClient
    );
    assert.strictEqual(shortUpdatedByB, null, 'College B must not update College A legacy shortlist');

    // College A updates legacy shortlist -> succeeds!
    const shortUpdatedByA = await updateShortlist(
      legacyShort.id,
      { round: 'College A Round' },
      collegeA.id,
      isolatedClient
    );
    assert.ok(shortUpdatedByA, 'College A must be able to update its legacy shortlist via student relationship');
    assert.strictEqual(shortUpdatedByA.round, 'College A Round');

    // College B attempts to delete College A legacy nomination -> returns null
    const delByB = await deleteNomination(legacyNom.id, collegeB.id, isolatedClient);
    assert.strictEqual(delByB, null, 'College B must not delete College A legacy nomination');

    // College A deletes College A legacy nomination & shortlist -> succeeds
    const delShortByA = await removeShortlistedStudent(legacyShort.id, collegeA.id, isolatedClient);
    assert.ok(delShortByA, 'College A should delete its legacy shortlist');

    const delNomByA = await deleteNomination(legacyNom.id, collegeA.id, isolatedClient);
    assert.ok(delNomByA, 'College A should delete its legacy nomination');
  });

  test('15. Regression Test: bulkCreateShortlists eliminates ReferenceError and enforces strict atomicity & tenant scoping', async () => {
    // Create students and nominations for College A and College B
    const sA1 = await isolatedClient.query(
      `INSERT INTO students (name, email, college_id, course, batch, status)
       VALUES ('Bulk Stu A1', 'bulk_a1_${Date.now()}@test.edu', $1, 'B.Tech', '2026', 'verified')
       RETURNING id, college_id;`,
      [collegeA.id]
    );
    const sA2 = await isolatedClient.query(
      `INSERT INTO students (name, email, college_id, course, batch, status)
       VALUES ('Bulk Stu A2', 'bulk_a2_${Date.now()}@test.edu', $1, 'B.Tech', '2026', 'verified')
       RETURNING id, college_id;`,
      [collegeA.id]
    );
    const sB1 = await isolatedClient.query(
      `INSERT INTO students (name, email, college_id, course, batch, status)
       VALUES ('Bulk Stu B1', 'bulk_b1_${Date.now()}@test.edu', $1, 'B.Tech', '2026', 'verified')
       RETURNING id, college_id;`,
      [collegeB.id]
    );

    const nomA1 = await isolatedClient.query(
      `INSERT INTO student_nominations (student_id, college_id, company_id, company_name, role, status, remarks)
       VALUES ($1, $2, $3, $4, 'Dev', 'Nominated', 'A1') RETURNING id;`,
      [sA1.rows[0].id, collegeA.id, testCompanyId, testCompanyName]
    );
    const nomA2 = await isolatedClient.query(
      `INSERT INTO student_nominations (student_id, college_id, company_id, company_name, role, status, remarks)
       VALUES ($1, $2, $3, $4, 'Dev', 'Nominated', 'A2') RETURNING id;`,
      [sA2.rows[0].id, collegeA.id, testCompanyId, testCompanyName]
    );
    const nomB1 = await isolatedClient.query(
      `INSERT INTO student_nominations (student_id, college_id, company_id, company_name, role, status, remarks)
       VALUES ($1, $2, $3, $4, 'Dev', 'Nominated', 'B1') RETURNING id;`,
      [sB1.rows[0].id, collegeB.id, testCompanyId, testCompanyName]
    );

    const idA1 = nomA1.rows[0].id;
    const idA2 = nomA2.rows[0].id;
    const idB1 = nomB1.rows[0].id;

    // Subtest 1: Missing nomination ID -> throws 404
    await assert.rejects(
      async () => {
        await bulkCreateShortlists({
          nomination_ids: [999999],
          college_id: collegeA.id,
          round: 'Round 1',
        }, isolatedClient);
      },
      (err) => {
        assert.strictEqual(err.statusCode, 404);
        assert.ok(err.message.includes('not found'));
        return true;
      }
    );

    // Subtest 2: Foreign-tenant nomination ID -> throws 403
    await assert.rejects(
      async () => {
        await bulkCreateShortlists({
          nomination_ids: [idB1],
          college_id: collegeA.id,
          round: 'Round 1',
        }, isolatedClient);
      },
      (err) => {
        assert.strictEqual(err.statusCode, 403);
        assert.ok(err.message.includes('belongs to another college'));
        return true;
      }
    );

    // Subtest 3: Mixed valid and foreign IDs -> throws 403 and rolls back (atomicity)
    const shortCountBeforeMixed = await isolatedClient.query(
      'SELECT COUNT(*)::int as count FROM shortlisted_students;'
    );
    await assert.rejects(
      async () => {
        await bulkCreateShortlists({
          nomination_ids: [idA1, idB1],
          college_id: collegeA.id,
          round: 'Round 1',
        }, isolatedClient);
      },
      (err) => {
        assert.strictEqual(err.statusCode, 403);
        return true;
      }
    );
    const shortCountAfterMixed = await isolatedClient.query(
      'SELECT COUNT(*)::int as count FROM shortlisted_students;'
    );
    assert.strictEqual(shortCountAfterMixed.rows[0].count, shortCountBeforeMixed.rows[0].count, 'No partial inserts on foreign ID');

    // Subtest 4: Mixed valid and invalid IDs (e.g. invalid positive integer format)
    await assert.rejects(
      async () => {
        await bulkCreateShortlists({
          nomination_ids: [idA1, 'invalid_id'],
          college_id: collegeA.id,
          round: 'Round 1',
        }, isolatedClient);
      },
      (err) => {
        assert.strictEqual(err.statusCode, 400);
        return true;
      }
    );

    // Subtest 5: Multiple valid nomination IDs -> succeeds without ReferenceError and updates status
    const createdShorts = await bulkCreateShortlists({
      nomination_ids: [idA1, idA2],
      college_id: collegeA.id,
      company_id: testCompanyId,
      company_name: testCompanyName,
      round: 'Technical Round',
      remarks: 'Bulk Qualified',
    }, isolatedClient);

    assert.ok(Array.isArray(createdShorts), 'Must return array of created shortlists');
    assert.strictEqual(createdShorts.length, 2, 'Must create 2 shortlists');
    assert.strictEqual(createdShorts[0].nomination_id, idA1);
    assert.strictEqual(createdShorts[1].nomination_id, idA2);
    assert.strictEqual(createdShorts[0].round, 'Technical Round');

    // Verify nominations are now updated to Shortlisted
    const checkNomA1 = await isolatedClient.query('SELECT status FROM student_nominations WHERE id = $1', [idA1]);
    const checkNomA2 = await isolatedClient.query('SELECT status FROM student_nominations WHERE id = $1', [idA2]);
    assert.strictEqual(checkNomA1.rows[0].status, 'Shortlisted');
    assert.strictEqual(checkNomA2.rows[0].status, 'Shortlisted');
  });
});
