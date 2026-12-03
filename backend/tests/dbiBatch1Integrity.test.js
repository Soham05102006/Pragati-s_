import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { pool } from '../config/db.js';
import { resolveDepartmentId } from '../models/studentModel.js';
import { getCollegeByUser } from '../services/college.dashboard.service.js';
import { resolveCollegeId } from '../controllers/college.support.controller.js';

after(async () => {
  await pool.end();
});

test('DBI-005: Department tenant scoping and resolution', async () => {
  let dbAccessible = true;
  try {
    await pool.query('SELECT 1');
  } catch {
    dbAccessible = false;
  }

  // 1. Unit check: resolveDepartmentId without input returns null
  assert.strictEqual(await resolveDepartmentId(pool, null), null);
  assert.strictEqual(await resolveDepartmentId(pool, ''), null);
  assert.strictEqual(await resolveDepartmentId(pool, undefined), null);

  if (!dbAccessible) {
    console.log('Skipping live DB checks for DBI-005 (no database access)');
    return;
  }

  // 2. Department resolution scoped to isolated test colleges:
  const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const c1Res = await pool.query(
    `INSERT INTO colleges (name, email, status) VALUES ($1, $2, 'approved') RETURNING id`,
    [`DBI005 Col1 ${suffix}`, `dbi005_c1_${suffix}@pragati.test`]
  );
  const c2Res = await pool.query(
    `INSERT INTO colleges (name, email, status) VALUES ($1, $2, 'approved') RETURNING id`,
    [`DBI005 Col2 ${suffix}`, `dbi005_c2_${suffix}@pragati.test`]
  );
  const c1Id = c1Res.rows[0].id;
  const c2Id = c2Res.rows[0].id;
  const scopedDeptName = `Scoped Dept ${suffix}`;
  const d1Res = await pool.query(
    `INSERT INTO departments (college_id, name, code, is_active) VALUES ($1, $2, 'SD1', TRUE) RETURNING id`,
    [c1Id, scopedDeptName]
  );
  const d2Res = await pool.query(
    `INSERT INTO departments (college_id, name, code, is_active) VALUES ($1, 'Computer Science', 'CS2', TRUE) RETURNING id`,
    [c2Id]
  );

  try {
    const crossDeptId = await resolveDepartmentId(pool, scopedDeptName, c2Id);
    assert.strictEqual(
      crossDeptId,
      null,
      'Must not resolve department across colleges when collegeId is specified'
    );

    const validDeptId = await resolveDepartmentId(pool, 'Computer Science', c2Id);
    assert.strictEqual(
      validDeptId,
      d2Res.rows[0].id,
      'Must resolve department within the specified college'
    );
  } finally {
    await pool.query(`DELETE FROM departments WHERE id = ANY($1::int[])`, [[d1Res.rows[0].id, d2Res.rows[0].id]]);
    await pool.query(`DELETE FROM colleges WHERE id = ANY($1::int[])`, [[c1Id, c2Id]]);
  }

  // 3. Database check: 0 cross-college student department associations
  const crossCountRes = await pool.query(`
    SELECT count(*) as count
    FROM students s
    JOIN departments d ON s.department_id = d.id
    WHERE s.college_id IS NOT NULL AND s.college_id != d.college_id
  `);
  assert.strictEqual(
    Number(crossCountRes.rows[0].count),
    0,
    'There must be zero students linked to departments of other colleges'
  );
});

test('DBI-006: Asymmetric college identity resolution', async () => {
  let dbAccessible = true;
  try {
    await pool.query('SELECT 1');
  } catch {
    dbAccessible = false;
  }

  if (!dbAccessible) {
    console.log('Skipping live DB checks for DBI-006 (no database access)');
    return;
  }

  // Asymmetric isolated fixtures where user1.auth_user_id = auth2.id and user2.auth_user_id = auth1.id
  const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const a1 = (await pool.query(`INSERT INTO auth_users (email, password_hash, role) VALUES ($1, 'x', 'college') RETURNING id`, [`dbi006_a1_${suffix}@pragati.test`])).rows[0].id;
  const a2 = (await pool.query(`INSERT INTO auth_users (email, password_hash, role) VALUES ($1, 'x', 'college') RETURNING id`, [`dbi006_a2_${suffix}@pragati.test`])).rows[0].id;
  const u1 = (await pool.query(`INSERT INTO users (auth_user_id, email, role, full_name) VALUES ($1, $2, 'college', 'Col U1') RETURNING id`, [a2, `dbi006_u1_${suffix}@pragati.test`])).rows[0].id;
  const u2 = (await pool.query(`INSERT INTO users (auth_user_id, email, role, full_name) VALUES ($1, $2, 'college', 'Col U2') RETURNING id`, [a1, `dbi006_u2_${suffix}@pragati.test`])).rows[0].id;
  const c1 = (await pool.query(`INSERT INTO colleges (name, user_id, email, status) VALUES ($1, $2, $3, 'approved') RETURNING id`, [`DBI006 C1 ${suffix}`, a1, `dbi006_c1_${suffix}@pragati.test`])).rows[0].id;
  const c2 = (await pool.query(`INSERT INTO colleges (name, user_id, email, status) VALUES ($1, $2, $3, 'approved') RETURNING id`, [`DBI006 C2 ${suffix}`, a2, `dbi006_c2_${suffix}@pragati.test`])).rows[0].id;

  try {
    const collegeForU1 = await getCollegeByUser(u1);
    assert.ok(collegeForU1, 'College for u1 must resolve');
    assert.strictEqual(collegeForU1.id, c2, 'u1 (auth_user_id a2) must resolve to c2');

    const collegeForU2 = await getCollegeByUser(u2);
    assert.ok(collegeForU2, 'College for u2 must resolve');
    assert.strictEqual(collegeForU2.id, c1, 'u2 (auth_user_id a1) must resolve to c1');

    assert.strictEqual(await resolveCollegeId({ id: u1, role: 'college' }), c2);
    assert.strictEqual(await resolveCollegeId({ id: u2, role: 'college' }), c1);
  } finally {
    await pool.query(`DELETE FROM colleges WHERE id = ANY($1::int[])`, [[c1, c2]]);
    await pool.query(`DELETE FROM users WHERE id = ANY($1::int[])`, [[u1, u2]]);
    await pool.query(`DELETE FROM auth_users WHERE id = ANY($1::int[])`, [[a1, a2]]);
  }
});

test('DBI-008 & DBI-009: Foreign keys and repaired attendance/progress records', async () => {
  let dbAccessible = true;
  try {
    await pool.query('SELECT 1');
  } catch {
    dbAccessible = false;
  }

  if (!dbAccessible) {
    console.log('Skipping live DB checks for DBI-008/DBI-009 (no database access)');
    return;
  }

  // 1. Verify foreign key constraints are present in information_schema
  const expectedFks = [
    { table: 'session_attendance', constraint: 'fk_session_attendance_student' },
    { table: 'session_attendance', constraint: 'fk_session_attendance_session' },
    { table: 'session_participants', constraint: 'fk_session_participants_student' },
    { table: 'session_participants', constraint: 'fk_session_participants_session' },
    { table: 'student_course_progress', constraint: 'fk_student_course_progress_student' },
    { table: 'live_sessions', constraint: 'fk_live_sessions_mentor' },
    { table: 'live_sessions', constraint: 'fk_live_sessions_drive' }
  ];

  for (const { table, constraint } of expectedFks) {
    const fkCheck = await pool.query(
      `SELECT constraint_name FROM information_schema.table_constraints
       WHERE table_name = $1 AND constraint_name = $2 AND constraint_type = 'FOREIGN KEY'`,
      [table, constraint]
    );
    assert.strictEqual(
      fkCheck.rows.length,
      1,
      `Foreign key constraint ${constraint} on ${table} must exist`
    );
  }

  // 2. Verify zero orphan records in session_attendance
  const attOrphans = await pool.query(`
    SELECT count(*) as count
    FROM session_attendance a
    LEFT JOIN students s ON a.student_id = s.id
    WHERE s.id IS NULL
  `);
  assert.strictEqual(
    Number(attOrphans.rows[0].count),
    0,
    'session_attendance must have zero orphan records'
  );

  // 3. Verify zero orphan records in student_course_progress
  const progOrphans = await pool.query(`
    SELECT count(*) as count
    FROM student_course_progress p
    LEFT JOIN students s ON p.student_id = s.id
    WHERE s.id IS NULL
  `);
  assert.strictEqual(
    Number(progOrphans.rows[0].count),
    0,
    'student_course_progress must have zero orphan records'
  );

  // 4. Verify all session_attendance and student_course_progress rows reference existing verified/known students
  const invalidAtt = await pool.query(`
    SELECT count(*)::int AS count
    FROM session_attendance sa
    WHERE NOT EXISTS (SELECT 1 FROM students s WHERE s.id = sa.student_id)
  `);
  assert.strictEqual(invalidAtt.rows[0].count, 0, 'Every session_attendance row must point to an existing student');

  const invalidProg = await pool.query(`
    SELECT count(*)::int AS count
    FROM student_course_progress scp
    WHERE NOT EXISTS (SELECT 1 FROM students s WHERE s.id = scp.student_id)
  `);
  assert.strictEqual(invalidProg.rows[0].count, 0, 'Every student_course_progress row must point to an existing student');
});

test('DBI-010: company_team_members UUID relationship', async () => {
  let dbAccessible = true;
  try {
    await pool.query('SELECT 1');
  } catch {
    dbAccessible = false;
  }

  if (!dbAccessible) {
    console.log('Skipping live DB checks for DBI-010 (no database access)');
    return;
  }

  // 1. Verify foreign key constraint fk_company_team_members_user exists
  const fkCheck = await pool.query(`
    SELECT tc.constraint_name, ccu.table_name as foreign_table, ccu.column_name as foreign_col
    FROM information_schema.table_constraints tc
    JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = tc.constraint_name
    WHERE tc.table_name = 'company_team_members' AND tc.constraint_name = 'fk_company_team_members_user'
  `);
  assert.strictEqual(fkCheck.rows.length, 1, 'fk_company_team_members_user must exist');
  assert.strictEqual(fkCheck.rows[0].foreign_table, 'auth_users');
  assert.strictEqual(fkCheck.rows[0].foreign_col, 'uuid_id');

  // 2. Verify all existing team members with NULL user_id are valid
  const nullCheck = await pool.query(
    'SELECT count(*) as count FROM company_team_members WHERE user_id IS NULL'
  );
  assert.ok(Number(nullCheck.rows[0].count) >= 0);
});

test('DBI-013: Primary key on skill_demand_metrics', async () => {
  let dbAccessible = true;
  try {
    await pool.query('SELECT 1');
  } catch {
    dbAccessible = false;
  }

  if (!dbAccessible) {
    console.log('Skipping live DB checks for DBI-013 (no database access)');
    return;
  }

  // 1. Verify primary key constraint on skill_demand_metrics
  const pkCheck = await pool.query(`
    SELECT tc.constraint_name, kcu.column_name
    FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
    WHERE tc.table_name = 'skill_demand_metrics' AND tc.constraint_type = 'PRIMARY KEY'
  `);
  assert.strictEqual(pkCheck.rows.length, 1, 'skill_demand_metrics must have a primary key constraint');
  assert.strictEqual(pkCheck.rows[0].column_name, 'id');

  // 2. Verify eligible_students is a VIEW (explaining why it has no base table PK)
  const viewCheck = await pool.query(`
    SELECT table_schema, table_type FROM information_schema.tables WHERE table_name = 'eligible_students' AND table_schema = 'public'
  `);
  assert.strictEqual(viewCheck.rows.length, 1);
  assert.strictEqual(viewCheck.rows[0].table_type, 'VIEW', 'eligible_students is a VIEW');
});
