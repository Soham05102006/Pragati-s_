import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import dotenv from 'dotenv';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { pool } from '../config/db.js';
import { runMigrations } from '../scripts/migrate.js';
import {
  updateNomination,
  updateNominationWithShortlist,
  deleteNomination,
  createNomination,
  validateCollegeId as validateNominationCollegeId
} from '../models/collegeNominations.model.js';
import {
  updateShortlist,
  removeShortlistedStudent,
  createShortlist,
  bulkCreateShortlists,
  validateCollegeId as validateShortlistCollegeId
} from '../models/collegeShortlists.model.js';
import {
  bulkNominateStudentsService,
  updateNominationService,
  removeNominationService
} from '../services/collegeNominations.service.js';
import {
  bulkShortlistStudentsService,
  updateShortlistService,
  removeShortlistedStudentService
} from '../services/collegeShortlists.service.js';
import { normalizeAndValidateIds } from '../utils/idValidator.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

describe('College Module — Seeded Fixture Tenant Isolation & Mutation Security', () => {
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
    // 1. Establish or find isolated test college fixtures
    const colA_res = await pool.query(
      `INSERT INTO colleges (name, email, profile_code, status)
       VALUES ('Security Test College A', 'sec_a_${Date.now()}@test.edu', 'TESTA_${Date.now().toString().slice(-4)}', 'approved')
       RETURNING id, name;`
    );
    collegeA = colA_res.rows[0];

    const colB_res = await pool.query(
      `INSERT INTO colleges (name, email, profile_code, status)
       VALUES ('Security Test College B', 'sec_b_${Date.now()}@test.edu', 'TESTB_${Date.now().toString().slice(-4)}', 'approved')
       RETURNING id, name;`
    );
    collegeB = colB_res.rows[0];

    // 2. Seed student fixtures
    const stuA_res = await pool.query(
      `INSERT INTO students (name, email, college_id, course, batch, status)
       VALUES ('Alice Test Student', 'alice_${Date.now()}@test.edu', $1, 'B.Tech', '2026', 'verified')
       RETURNING id, name, college_id;`,
      [collegeA.id]
    );
    studentA = stuA_res.rows[0];

    const stuB_res = await pool.query(
      `INSERT INTO students (name, email, college_id, course, batch, status)
       VALUES ('Bob Test Student', 'bob_${Date.now()}@test.edu', $1, 'B.Tech', '2026', 'verified')
       RETURNING id, name, college_id;`,
      [collegeB.id]
    );
    studentB = stuB_res.rows[0];

    // Query or fallback valid company_id
    const compRes = await pool.query('SELECT id, name FROM companies LIMIT 1;');
    testCompanyId = compRes.rows[0]?.id || 1;
    testCompanyName = compRes.rows[0]?.name || 'Acme Corp';

    // 3. Seed nominations
    const nomA_res = await pool.query(
      `INSERT INTO student_nominations (student_id, college_id, company_id, company_name, role, status, remarks)
       VALUES ($1, $2, $3, $4, 'Engineer', 'Nominated', 'Original Remarks A')
       RETURNING id, student_id, college_id, status, remarks;`,
      [studentA.id, collegeA.id, testCompanyId, testCompanyName]
    );
    nominationA = nomA_res.rows[0];

    const nomB_res = await pool.query(
      `INSERT INTO student_nominations (student_id, college_id, company_id, company_name, role, status, remarks)
       VALUES ($1, $2, $3, $4, 'Analyst', 'Nominated', 'Original Remarks B')
       RETURNING id, student_id, college_id, status, remarks;`,
      [studentB.id, collegeB.id, testCompanyId, testCompanyName]
    );
    nominationB = nomB_res.rows[0];

    // 4. Seed shortlists
    const shortA_res = await pool.query(
      `INSERT INTO shortlisted_students (student_id, college_id, nomination_id, company_id, company_name, round, status)
       VALUES ($1, $2, $3, $4, $5, 'Round 1', 'Shortlisted')
       RETURNING id, student_id, college_id, round, status;`,
      [studentA.id, collegeA.id, nominationA.id, testCompanyId, testCompanyName]
    );
    shortlistA = shortA_res.rows[0];

    const shortB_res = await pool.query(
      `INSERT INTO shortlisted_students (student_id, college_id, nomination_id, company_id, company_name, round, status)
       VALUES ($1, $2, $3, $4, $5, 'Round 1', 'Shortlisted')
       RETURNING id, student_id, college_id, round, status;`,
      [studentB.id, collegeB.id, nominationB.id, testCompanyId, testCompanyName]
    );
    shortlistB = shortB_res.rows[0];
  });

  after(async () => {
    // Clean up all seeded test fixtures cleanly without terminating the shared pool
    try {
      if (shortlistA?.id || shortlistB?.id) {
        await pool.query(`DELETE FROM shortlisted_students WHERE id IN ($1, $2);`, [
          shortlistA?.id || 0,
          shortlistB?.id || 0,
        ]);
      }
      if (nominationA?.id || nominationB?.id) {
        await pool.query(`DELETE FROM student_nominations WHERE id IN ($1, $2);`, [
          nominationA?.id || 0,
          nominationB?.id || 0,
        ]);
      }
      if (studentA?.id || studentB?.id) {
        await pool.query(`DELETE FROM students WHERE id IN ($1, $2);`, [
          studentA?.id || 0,
          studentB?.id || 0,
        ]);
      }
      if (collegeA?.id || collegeB?.id) {
        await pool.query(`DELETE FROM colleges WHERE id IN ($1, $2);`, [
          collegeA?.id || 0,
          collegeB?.id || 0,
        ]);
      }
    } catch (cleanupErr) {
      console.warn('Cleanup warning:', cleanupErr.message);
    }
  });

  test('1. Mutation Ownership: College A cannot update College B nomination (SQL WHERE college_id)', async () => {
    // Record DB state before
    const beforeCheck = await pool.query(
      'SELECT status, remarks FROM student_nominations WHERE id = $1;',
      [nominationB.id]
    );
    assert.strictEqual(beforeCheck.rows[0].status, 'Nominated');
    assert.strictEqual(beforeCheck.rows[0].remarks, 'Original Remarks B');

    // Attempt mutation: College A tries to update College B nomination
    const updated = await updateNomination(
      nominationB.id,
      { status: 'Shortlisted', remarks: 'Hacked by College A' },
      collegeA.id
    );
    assert.strictEqual(updated, null, 'Model mutation must return null when college_id does not match');

    // Verify service throws 403 / rejects
    await assert.rejects(
      async () => {
        await updateNominationService(
          nominationB.id,
          { status: 'Shortlisted', remarks: 'Hacked' },
          collegeA.id
        );
      },
      (err) => {
        assert.ok(
          err.statusCode === 403 || err.statusCode === 404,
          `Expected 403/404, got ${err.statusCode}`
        );
        return true;
      }
    );

    // Verify DB state after: record is unchanged!
    const afterCheck = await pool.query(
      'SELECT status, remarks FROM student_nominations WHERE id = $1;',
      [nominationB.id]
    );
    assert.strictEqual(afterCheck.rows[0].status, 'Nominated');
    assert.strictEqual(afterCheck.rows[0].remarks, 'Original Remarks B');
  });

  test('2. Mutation Ownership: College A cannot delete College B nomination (SQL WHERE college_id)', async () => {
    // Attempt deletion: College A tries to delete College B nomination
    const deleted = await deleteNomination(nominationB.id, collegeA.id);
    assert.strictEqual(deleted, null, 'Model deleteNomination must return null for foreign college_id');

    // Verify service throws 403 / rejects
    await assert.rejects(
      async () => {
        await removeNominationService(nominationB.id, collegeA.id);
      },
      (err) => {
        assert.ok(
          err.statusCode === 403 || err.statusCode === 404,
          `Expected 403/404, got ${err.statusCode}`
        );
        return true;
      }
    );

    // Verify DB state after: nominationB still exists in student_nominations!
    const checkRow = await pool.query(
      'SELECT id FROM student_nominations WHERE id = $1;',
      [nominationB.id]
    );
    assert.strictEqual(checkRow.rows.length, 1, 'Nomination must not be deleted');
  });

  test('3. Mutation Ownership: College A cannot update College B shortlist (SQL WHERE college_id)', async () => {
    // Record DB state before
    const beforeCheck = await pool.query(
      'SELECT round, status FROM shortlisted_students WHERE id = $1;',
      [shortlistB.id]
    );
    assert.strictEqual(beforeCheck.rows[0].round, 'Round 1');

    // Attempt mutation: College A tries to update College B shortlist
    const updated = await updateShortlist(
      shortlistB.id,
      { round: 'Final Round Hacked' },
      collegeA.id
    );
    assert.strictEqual(updated, null, 'Model updateShortlist must return null for foreign college_id');

    // Verify service throws 403 / rejects
    await assert.rejects(
      async () => {
        await updateShortlistService(
          shortlistB.id,
          { round: 'Final Round' },
          collegeA.id
        );
      },
      (err) => {
        assert.ok(
          err.statusCode === 403 || err.statusCode === 404,
          `Expected 403/404, got ${err.statusCode}`
        );
        return true;
      }
    );

    // Verify DB state after: record is unchanged!
    const afterCheck = await pool.query(
      'SELECT round FROM shortlisted_students WHERE id = $1;',
      [shortlistB.id]
    );
    assert.strictEqual(afterCheck.rows[0].round, 'Round 1');
  });

  test('4. Mutation Ownership: College A cannot delete College B shortlist (SQL WHERE college_id)', async () => {
    // Attempt deletion: College A tries to delete College B shortlist
    const deleted = await removeShortlistedStudent(shortlistB.id, collegeA.id);
    assert.strictEqual(deleted, null, 'Model removeShortlistedStudent must return null for foreign college_id');

    // Verify service throws 403 / rejects
    await assert.rejects(
      async () => {
        await removeShortlistedStudentService(shortlistB.id, collegeA.id);
      },
      (err) => {
        assert.ok(
          err.statusCode === 403 || err.statusCode === 404,
          `Expected 403/404, got ${err.statusCode}`
        );
        return true;
      }
    );

    // Verify DB state after: shortlistB still exists!
    const checkRow = await pool.query(
      'SELECT id FROM shortlisted_students WHERE id = $1;',
      [shortlistB.id]
    );
    assert.strictEqual(checkRow.rows.length, 1, 'Shortlist record must remain intact');
  });

  test('5. Multi-Tenant Department Scoping & Isolated Migration Runner (Scenarios A, B, C in disposable schema)', async () => {
    // 1. Establish separate database connection for migration tests (never use shared pool)
    const isolatedClient = new pg.Client({
      connectionString: process.env.POSTGRESQL_URI,
      ssl: { rejectUnauthorized: false }
    });
    await isolatedClient.connect();

    // 2. Create a dedicated disposable isolated schema
    const isolatedSchema = `test_disposable_mig_${Date.now()}`;
    await isolatedClient.query(`CREATE SCHEMA "${isolatedSchema}";`);
    await isolatedClient.query(`SET search_path TO "${isolatedSchema}", public;`);

    try {
      // 3. Create fresh base schema tables in isolated disposable schema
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

      // 4. Seed two colleges with identical department names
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

      // ======================================================================
      // SCENARIO A: Fresh database/schema execution
      // ======================================================================
      const resA = await runMigrations({
        client: isolatedClient,
        schema: isolatedSchema,
        files: ['063_link_student_departments.sql', '064_fix_student_department_tenant_scoping.sql']
      });
      assert.strictEqual(resA.completed, 2, 'Scenario A: Both 063 and 064 must execute on fresh schema');

      // Verify 063 and 064 recorded in schema_migrations
      const trackedA = await isolatedClient.query('SELECT name FROM schema_migrations ORDER BY name;');
      assert.deepStrictEqual(
        trackedA.rows.map(r => r.name),
        ['063_link_student_departments.sql', '064_fix_student_department_tenant_scoping.sql'],
        'Scenario A: Both migrations must be recorded in schema_migrations'
      );

      // Verify correct department ownership: Student A -> Dept A (1), Student B -> Dept B (2)
      const studentsA = await isolatedClient.query(`
        SELECT s.id, s.name, s.college_id, s.department_id, d.college_id AS dept_college_id
        FROM students s
        JOIN departments d ON s.department_id = d.id
        ORDER BY s.id;
      `);
      assert.strictEqual(studentsA.rows.length, 2);
      assert.strictEqual(studentsA.rows[0].college_id, 1, 'Student A belongs to College Alpha');
      assert.strictEqual(studentsA.rows[0].dept_college_id, 1, 'Student A department belongs to College Alpha');
      assert.strictEqual(studentsA.rows[0].department_id, 1);

      assert.strictEqual(studentsA.rows[1].college_id, 2, 'Student B belongs to College Beta');
      assert.strictEqual(studentsA.rows[1].dept_college_id, 2, 'Student B department belongs to College Beta');
      assert.strictEqual(studentsA.rows[1].department_id, 2);
      assert.notStrictEqual(studentsA.rows[0].department_id, studentsA.rows[1].department_id, 'Departments must be separate IDs');

      // ======================================================================
      // SCENARIO B: Database where 063 is already recorded & repair cross-tenant link
      // ======================================================================
      // Deliberately inject invalid cross-tenant link: Alice (College 1) linked to Dept 2 (College 2)
      await isolatedClient.query('UPDATE students SET department_id = 2 WHERE id = 1;');
      // Remove 064 from tracking so 063 is already recorded, but 064 is pending
      await isolatedClient.query("DELETE FROM schema_migrations WHERE name = '064_fix_student_department_tenant_scoping.sql';");

      // Verify pre-condition: cross-tenant link exists
      const preCheckB = await isolatedClient.query(
        'SELECT s.college_id, d.college_id AS dept_college_id FROM students s JOIN departments d ON s.department_id = d.id WHERE s.id = 1;'
      );
      assert.strictEqual(preCheckB.rows[0].college_id, 1);
      assert.strictEqual(preCheckB.rows[0].dept_college_id, 2, 'Student A must be intentionally cross-linked to College B department before 064');

      // Execute runner
      const resB = await runMigrations({
        client: isolatedClient,
        schema: isolatedSchema,
        files: ['063_link_student_departments.sql', '064_fix_student_department_tenant_scoping.sql']
      });
      assert.strictEqual(resB.skipped, 1, 'Scenario B: 063 must be skipped because it is already recorded');
      assert.strictEqual(resB.completed, 1, 'Scenario B: 064 must execute');

      // Verify 064 is recorded exactly once
      const count064 = await isolatedClient.query(
        "SELECT COUNT(*)::int as count FROM schema_migrations WHERE name = '064_fix_student_department_tenant_scoping.sql';"
      );
      assert.strictEqual(count064.rows[0].count, 1, '064 must be recorded exactly once');

      // Verify deliberate cross-tenant link is repaired!
      const postCheckB = await isolatedClient.query(`
        SELECT s.id, s.college_id, s.department_id, d.college_id AS dept_college_id
        FROM students s
        JOIN departments d ON s.department_id = d.id
        ORDER BY s.id;
      `);
      assert.strictEqual(postCheckB.rows[0].department_id, 1, 'Student A cross-link must be repaired back to Dept 1 (College Alpha)');
      assert.strictEqual(postCheckB.rows[0].dept_college_id, 1);
      assert.strictEqual(postCheckB.rows[1].department_id, 2, 'Student B must remain linked to Dept 2 (College Beta)');
      assert.strictEqual(postCheckB.rows[1].dept_college_id, 2);

      // Verify system-wide that zero cross-tenant links remain in the isolated schema
      const mismatchCheck = await isolatedClient.query(`
        SELECT COUNT(*)::int AS count
        FROM students s
        JOIN departments d ON s.department_id = d.id
        WHERE s.college_id != d.college_id;
      `);
      assert.strictEqual(mismatchCheck.rows[0].count, 0, 'No cross-tenant links remain');

      // ======================================================================
      // SCENARIO C: Repeated migration execution (idempotency)
      // ======================================================================
      const resC = await runMigrations({
        client: isolatedClient,
        schema: isolatedSchema,
        files: ['063_link_student_departments.sql', '064_fix_student_department_tenant_scoping.sql']
      });
      assert.strictEqual(resC.skipped, 2, 'Scenario C: Both 063 and 064 must be skipped');
      assert.strictEqual(resC.completed, 0, 'Scenario C: Zero migrations should execute on repeat');

      // Verify no duplicate records in schema_migrations
      const countAll = await isolatedClient.query('SELECT COUNT(*)::int as count FROM schema_migrations;');
      assert.strictEqual(countAll.rows[0].count, 2, 'Total recorded migrations must remain exactly 2');

      // Verify no unintended data changes
      const checkRerun = await isolatedClient.query('SELECT id, department_id FROM students ORDER BY id;');
      assert.strictEqual(checkRerun.rows[0].department_id, 1);
      assert.strictEqual(checkRerun.rows[1].department_id, 2);
    } finally {
      // 5. Ensure cleanup drops ONLY the disposable isolated test schema
      try {
        await isolatedClient.query(`DROP SCHEMA IF EXISTS "${isolatedSchema}" CASCADE;`);
      } finally {
        await isolatedClient.end();
      }
    }
  });

  test('6. Bulk Transaction Rollback: Mixed-tenant batch is rejected and all changes roll back', async () => {
    // Count nominations before
    const nomCountBefore = await pool.query(
      'SELECT COUNT(*)::int as count FROM student_nominations;'
    );
    const initialNomCount = nomCountBefore.rows[0].count;

    // College A attempts bulk nominate with mixed-tenant batch [studentA.id, studentB.id]
    await assert.rejects(
      async () => {
        await bulkNominateStudentsService({
          student_ids: [studentA.id, studentB.id], // mixed tenant
          college_id: collegeA.id,
          company_id: testCompanyId,
          company_name: 'Rollback Test Corp',
          role: 'Dev',
          package: 12,
        });
      },
      (err) => {
        assert.strictEqual(err.statusCode, 403, 'Must reject mixed tenant batch with 403');
        assert.ok(err.message.includes('belongs to another college'));
        return true;
      }
    );

    // Verify database state: exact same count, 0 rows inserted
    const nomCountAfter = await pool.query(
      'SELECT COUNT(*)::int as count FROM student_nominations;'
    );
    assert.strictEqual(
      nomCountAfter.rows[0].count,
      initialNomCount,
      'Transaction must roll back entirely: no partial inserts permitted'
    );

    // Count shortlists before
    const shortCountBefore = await pool.query(
      'SELECT COUNT(*)::int as count FROM shortlisted_students;'
    );
    const initialShortCount = shortCountBefore.rows[0].count;

    // College A attempts bulk shortlist with mixed-tenant batch
    await assert.rejects(
      async () => {
        await bulkShortlistStudentsService({
          student_ids: [studentA.id, studentB.id],
          college_id: collegeA.id,
          company_id: testCompanyId,
          company_name: 'Rollback Test Corp',
          round: 'Round 1',
        });
      },
      (err) => {
        assert.strictEqual(err.statusCode, 403, 'Must reject mixed tenant batch with 403');
        assert.ok(err.message.includes('belongs to another college'));
        return true;
      }
    );

    // Verify database state: exact same count, 0 rows inserted
    const shortCountAfter = await pool.query(
      'SELECT COUNT(*)::int as count FROM shortlisted_students;'
    );
    assert.strictEqual(
      shortCountAfter.rows[0].count,
      initialShortCount,
      'Transaction must roll back entirely: no partial shortlists permitted'
    );
  });

  test('7. Bulk ID Normalization & Validation: Rejects invalid, floats, negatives, and duplicates cleanly', () => {
    // Valid and normalized
    const valid = normalizeAndValidateIds([10, '11', '12'], 'student_ids');
    assert.deepStrictEqual(valid, [10, 11, 12]);

    // Rejects duplicate IDs with 400
    assert.throws(
      () => normalizeAndValidateIds([10, '11', 10, '12'], 'student_ids'),
      (err) => {
        assert.strictEqual(err.statusCode, 400);
        assert.ok(err.message.includes('Duplicate student_ids detected'));
        return true;
      }
    );

    // Invalid non-numeric string
    assert.throws(
      () => normalizeAndValidateIds(['abc'], 'student_ids'),
      (err) => {
        assert.strictEqual(err.statusCode, 400);
        assert.ok(err.message.includes('valid positive integer'));
        return true;
      }
    );

    // Negative ID
    assert.throws(
      () => normalizeAndValidateIds([-5], 'student_ids'),
      (err) => {
        assert.strictEqual(err.statusCode, 400);
        return true;
      }
    );

    // Float ID
    assert.throws(
      () => normalizeAndValidateIds([3.14], 'student_ids'),
      (err) => {
        assert.strictEqual(err.statusCode, 400);
        return true;
      }
    );

    // Empty array
    assert.throws(
      () => normalizeAndValidateIds([], 'student_ids'),
      (err) => {
        assert.strictEqual(err.statusCode, 400);
        return true;
      }
    );
  });

  test('8. Strict College ID Validation: Rejects 1.5, Infinity, NaN, "abc", 0, null, negatives & accepts valid safe integer IDs', () => {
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

    // Valid positive safe integers
    assert.strictEqual(validateNominationCollegeId(1), 1);
    assert.strictEqual(validateNominationCollegeId(2), 2);
    assert.strictEqual(validateNominationCollegeId('5'), 5);
    assert.strictEqual(validateNominationCollegeId(100), 100);

    assert.strictEqual(validateShortlistCollegeId(1), 1);
    assert.strictEqual(validateShortlistCollegeId(2), 2);
    assert.strictEqual(validateShortlistCollegeId('5'), 5);
    assert.strictEqual(validateShortlistCollegeId(100), 100);
  });

  test('9. Model Mutation Security: Calling nomination model mutations without college_id throws 403 & executes 0 SQL', async () => {
    // Check initial state of nominationA
    const beforeRes = await pool.query('SELECT status, remarks FROM student_nominations WHERE id = $1', [nominationA.id]);
    const originalStatus = beforeRes.rows[0].status;
    const originalRemarks = beforeRes.rows[0].remarks;

    // A. updateNomination without college_id throws 403
    await assert.rejects(
      async () => {
        await updateNomination(nominationA.id, { status: 'Selected', remarks: 'Should not apply' });
      },
      (err) => {
        assert.strictEqual(err.statusCode, 403, 'Must throw 403 when college_id is omitted');
        assert.ok(err.message.includes('college_id) is strictly required'));
        return true;
      }
    );

    // B. updateNomination with invalid inputs (1.5, Infinity, NaN, "abc", 0) throws 403
    const invalidCollegeIds = [1.5, Infinity, NaN, 'abc', 0, -1];
    for (const invalidId of invalidCollegeIds) {
      await assert.rejects(
        async () => {
          await updateNomination(nominationA.id, { status: 'Selected', remarks: 'Should not apply' }, invalidId);
        },
        (err) => {
          assert.strictEqual(err.statusCode, 403, `Invalid college_id ${invalidId} must throw 403`);
          return true;
        }
      );
    }

    // C. updateNominationWithShortlist without college_id throws 403
    await assert.rejects(
      async () => {
        await updateNominationWithShortlist(nominationA.id, { status: 'Approved', remarks: 'Should not shortlist' }, null);
      },
      (err) => {
        assert.strictEqual(err.statusCode, 403);
        assert.ok(err.message.includes('college_id) is strictly required'));
        return true;
      }
    );

    // D. deleteNomination without college_id throws 403
    await assert.rejects(
      async () => {
        await deleteNomination(nominationA.id, null);
      },
      (err) => {
        assert.strictEqual(err.statusCode, 403);
        assert.ok(err.message.includes('college_id) is strictly required'));
        return true;
      }
    );

    // Verify 0 SQL mutation executed: nominationA remains completely untouched
    const afterRes = await pool.query('SELECT status, remarks FROM student_nominations WHERE id = $1', [nominationA.id]);
    assert.strictEqual(afterRes.rows.length, 1);
    assert.strictEqual(afterRes.rows[0].status, originalStatus);
    assert.strictEqual(afterRes.rows[0].remarks, originalRemarks);
  });

  test('10. Model Mutation Security: Calling shortlist model mutations without college_id throws 403 & executes 0 SQL', async () => {
    // Check initial state of shortlistA
    const beforeRes = await pool.query('SELECT round, status FROM shortlisted_students WHERE id = $1', [shortlistA.id]);
    const originalRound = beforeRes.rows[0].round;
    const originalStatus = beforeRes.rows[0].status;

    // A. updateShortlist without college_id throws 403
    await assert.rejects(
      async () => {
        await updateShortlist(shortlistA.id, { round: 'Round 99' });
      },
      (err) => {
        assert.strictEqual(err.statusCode, 403);
        assert.ok(err.message.includes('college_id) is strictly required'));
        return true;
      }
    );

    // B. updateShortlist with invalid college_id (1.5, Infinity, NaN, "abc", 0) throws 403
    const invalidCollegeIds = [1.5, Infinity, NaN, 'abc', 0, -1];
    for (const invalidId of invalidCollegeIds) {
      await assert.rejects(
        async () => {
          await updateShortlist(shortlistA.id, { round: 'Round 99' }, invalidId);
        },
        (err) => {
          assert.strictEqual(err.statusCode, 403);
          return true;
        }
      );
    }

    // C. removeShortlistedStudent without college_id throws 403
    await assert.rejects(
      async () => {
        await removeShortlistedStudent(shortlistA.id, null);
      },
      (err) => {
        assert.strictEqual(err.statusCode, 403);
        assert.ok(err.message.includes('college_id) is strictly required'));
        return true;
      }
    );

    // Verify 0 SQL mutation executed: shortlistA remains completely untouched
    const afterRes = await pool.query('SELECT round, status FROM shortlisted_students WHERE id = $1', [shortlistA.id]);
    assert.strictEqual(afterRes.rows.length, 1);
    assert.strictEqual(afterRes.rows[0].round, originalRound);
    assert.strictEqual(afterRes.rows[0].status, originalStatus);
  });

  test('11. Model Mutation Security: Calling bulkCreateShortlists without college_id throws 403', async () => {
    const invalidCollegeIds = [undefined, null, '', 1.5, Infinity, NaN, 'abc', 0, -5];
    for (const invalidId of invalidCollegeIds) {
      await assert.rejects(
        async () => {
          await bulkCreateShortlists({
            nomination_ids: [nominationA.id],
            round: 'Interview Round',
            remarks: 'Bulk test',
            college_id: invalidId,
          });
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
    });
    assert.deepStrictEqual(validRes, []);
  });

  test('12. Legacy NULL college_id Scoping: Preserves ownership resolution through student relationship', async () => {
    // Seed an isolated student under collegeA specifically for legacy testing
    const stuLegRes = await pool.query(
      `INSERT INTO students (name, email, college_id, course, batch, status)
       VALUES ('Legacy Test Student', 'legacy_${Date.now()}@test.edu', $1, 'B.Tech', '2026', 'verified')
       RETURNING id, name, college_id;`,
      [collegeA.id]
    );
    const legacyStudent = stuLegRes.rows[0];

    // 1. Seed legacy nomination with college_id = NULL belonging to legacyStudent (College A)
    const legNomRes = await pool.query(
      `INSERT INTO student_nominations (student_id, college_id, company_id, company_name, role, status, remarks)
       VALUES ($1, NULL, $2, $3, 'Legacy Developer', 'Nominated', 'Initial Legacy Remarks')
       RETURNING id, student_id, college_id;`,
      [legacyStudent.id, testCompanyId, testCompanyName]
    );
    const legacyNom = legNomRes.rows[0];
    assert.strictEqual(legacyNom.college_id, null, 'Nomination college_id must be NULL to simulate legacy record');

    // 2. Seed legacy shortlist with college_id = NULL belonging to legacyStudent (College A)
    const legShortRes = await pool.query(
      `INSERT INTO shortlisted_students (student_id, college_id, nomination_id, company_id, company_name, round, status)
       VALUES ($1, NULL, $2, $3, $4, 'Legacy Round', 'Shortlisted')
       RETURNING id, student_id, college_id;`,
      [legacyStudent.id, legacyNom.id, testCompanyId, testCompanyName]
    );
    const legacyShort = legShortRes.rows[0];
    assert.strictEqual(legacyShort.college_id, null, 'Shortlist college_id must be NULL to simulate legacy record');

    try {
      // 3. College B (unauthorized) attempts to update College A's legacy nomination -> returns null
      const updatedByB = await updateNomination(
        legacyNom.id,
        { status: 'Shortlisted', remarks: 'Hacked by College B' },
        collegeB.id
      );
      assert.strictEqual(updatedByB, null, 'College B must not update College A legacy record');

      // 4. College A (authorized via student) updates legacy nomination -> succeeds!
      const updatedByA = await updateNomination(
        legacyNom.id,
        { status: 'Selected', remarks: 'Updated by College A' },
        collegeA.id
      );
      assert.ok(updatedByA, 'College A must be able to update its legacy nomination via student relationship');
      assert.strictEqual(updatedByA.status, 'Selected');
      assert.strictEqual(updatedByA.remarks, 'Updated by College A');

      // 5. College B attempts to update College A's legacy shortlist -> returns null
      const shortUpdatedByB = await updateShortlist(
        legacyShort.id,
        { round: 'College B Round' },
        collegeB.id
      );
      assert.strictEqual(shortUpdatedByB, null, 'College B must not update College A legacy shortlist');

      // 6. College A updates legacy shortlist -> succeeds!
      const shortUpdatedByA = await updateShortlist(
        legacyShort.id,
        { round: 'College A Round' },
        collegeA.id
      );
      assert.ok(shortUpdatedByA, 'College A must be able to update its legacy shortlist via student relationship');
      assert.strictEqual(shortUpdatedByA.round, 'College A Round');

      // 7. College B attempts to delete College A legacy nomination -> returns null
      const delByB = await deleteNomination(legacyNom.id, collegeB.id);
      assert.strictEqual(delByB, null, 'College B must not delete College A legacy nomination');

      // 8. College A deletes College A legacy nomination & shortlist -> succeeds
      const delShortByA = await removeShortlistedStudent(legacyShort.id, collegeA.id);
      assert.ok(delShortByA, 'College A should delete its legacy shortlist');

      const delNomByA = await deleteNomination(legacyNom.id, collegeA.id);
      assert.ok(delNomByA, 'College A should delete its legacy nomination');
    } finally {
      // Cleanup seeded legacy student, nomination, and shortlist
      try {
        if (legacyShort?.id) await pool.query('DELETE FROM shortlisted_students WHERE id = $1', [legacyShort.id]);
        if (legacyNom?.id) await pool.query('DELETE FROM student_nominations WHERE id = $1', [legacyNom.id]);
        if (legacyStudent?.id) await pool.query('DELETE FROM students WHERE id = $1', [legacyStudent.id]);
      } catch (cleanupErr) {
        // ignore
      }
    }
  });
});
