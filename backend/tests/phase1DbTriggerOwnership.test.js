import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { pool } from '../config/db.js';
import { verifyLocalPgTarget } from '../utils/localDbGuard.js';

after(async () => {
  await pool.end();
});

test('Phase 1 DB Triggers (pragati_test transactional fixture with ROLLBACK): DBI-005 & tenant uniqueness', async () => {
  await verifyLocalPgTarget(pool, {
    expectedDatabase: 'pragati_test',
    expectedHost: '127.0.0.1',
    expectedPort: 5001,
  });

  const client = await pool.connect();
  const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const codeTag = `${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36).padStart(2, '0')}`
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(-8);

  try {
    await client.query('BEGIN');

    // Create two test colleges + global & college-owned departments inside rolled-back transaction
    const c1 = (await client.query(
      `INSERT INTO colleges (name, email, status) VALUES ($1, $2, 'approved') RETURNING id`,
      [`Trigger Test College 1 ${suffix}`, `ttc1_${suffix}@college.edu`]
    )).rows[0].id;

    const c2 = (await client.query(
      `INSERT INTO colleges (name, email, status) VALUES ($1, $2, 'approved') RETURNING id`,
      [`Trigger Test College 2 ${suffix}`, `ttc2_${suffix}@college.edu`]
    )).rows[0].id;

    const deptGlobal = (await client.query(
      `INSERT INTO departments (name, code, college_id) VALUES ($1, $2, NULL) RETURNING id`,
      [`Global Dept ${suffix}`, `GD${codeTag}`]
    )).rows[0].id;

    const deptC1 = (await client.query(
      `INSERT INTO departments (name, code, college_id) VALUES ($1, $2, $3) RETURNING id`,
      [`Shared Dept Name ${suffix}`, `C1${codeTag}`, c1]
    )).rows[0].id;

    // Two different colleges CAN have the same department name under uq_departments_college_name
    const deptC2 = (await client.query(
      `INSERT INTO departments (name, code, college_id) VALUES ($1, $2, $3) RETURNING id`,
      [`Shared Dept Name ${suffix}`, `C2${codeTag}`, c2]
    )).rows[0].id;

    // Same college CANNOT duplicate department name
    await client.query('SAVEPOINT sp_dup_dept');
    await assert.rejects(
      client.query(
        `INSERT INTO departments (name, code, college_id) VALUES ($1, $2, $3)`,
        [`Shared Dept Name ${suffix}`, `D1${codeTag}`, c1]
      ),
      (err) => err.code === '23505'
    );
    await client.query('ROLLBACK TO SAVEPOINT sp_dup_dept');

    // 1. PERMITTED: Student without college_id linked to global department (college_id IS NULL)
    const stuNoCollege = (await client.query(
      `INSERT INTO students (name, email, college_id, department_id, status)
       VALUES ('Global Student', $1, NULL, $2, 'pending') RETURNING id`,
      [`gs_${suffix}@college.edu`, deptGlobal]
    )).rows[0].id;
    assert.ok(stuNoCollege > 0);

    // 2. REJECTED (23514): Student without college_id cannot reference college-owned department
    await client.query('SAVEPOINT sp_no_college_owned_dept');
    await assert.rejects(
      client.query(
        `INSERT INTO students (name, email, college_id, department_id, status)
         VALUES ('Invalid No College Student', $1, NULL, $2, 'pending')`,
        [`badgs_${suffix}@college.edu`, deptC1]
      ),
      (err) => err.code === '23514'
    );
    await client.query('ROLLBACK TO SAVEPOINT sp_no_college_owned_dept');

    // 3. PERMITTED: Student in C1 referencing C1's department
    const stuC1 = (await client.query(
      `INSERT INTO students (name, email, college_id, department_id, status)
       VALUES ('C1 Student', $1, $2, $3, 'pending') RETURNING id`,
      [`c1s_${suffix}@college.edu`, c1, deptC1]
    )).rows[0].id;

    // 4. REJECTED (23514): Cross-college assignment (student in C1 -> dept in C2)
    await client.query('SAVEPOINT sp_cross_dept');
    await assert.rejects(
      client.query(
        `UPDATE students SET department_id = $1 WHERE id = $2`,
        [deptC2, stuC1]
      ),
      (err) => err.code === '23514'
    );
    await client.query('ROLLBACK TO SAVEPOINT sp_cross_dept');

    // 5. REJECTED (23514): Moving student from C1 -> C2 without clearing C1 department_id
    await client.query('SAVEPOINT sp_college_move_stale_dept');
    await assert.rejects(
      client.query(
        `UPDATE students SET college_id = $1 WHERE id = $2`,
        [c2, stuC1]
      ),
      (err) => err.code === '23514'
    );
    await client.query('ROLLBACK TO SAVEPOINT sp_college_move_stale_dept');

    // 6. PERMITTED: Moving student from C1 -> C2 while updating department_id to deptC2 or global deptGlobal
    await client.query(
      `UPDATE students SET college_id = $1, department_id = $2 WHERE id = $3`,
      [c2, deptGlobal, stuC1]
    );
    await client.query(
      `UPDATE students SET college_id = $1, department_id = $2 WHERE id = $3`,
      [c1, deptC1, stuC1]
    );

    // 7. REJECTED (23514): trg_departments_college_change_guard prevents reassigning deptC1 to C2 while C1 students depend on it
    await client.query('SAVEPOINT sp_dept_owner_change');
    await assert.rejects(
      client.query(
        `UPDATE departments SET college_id = $1 WHERE id = $2`,
        [c2, deptC1]
      ),
      (err) => err.code === '23514'
    );
    await client.query('ROLLBACK TO SAVEPOINT sp_dept_owner_change');
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }
});
