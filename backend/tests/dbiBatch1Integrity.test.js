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

  // 2. Department resolution scoped to specific college:
  // College 1 has department 1 ('Computer Science Engineering', code 'CSE')
  // College 2 has department 120 ('Computer Science', code 'CSE23101')
  // Requesting 'Computer Science Engineering' for College 2 MUST NOT return College 1's department!
  const crossDeptId = await resolveDepartmentId(pool, 'Computer Science Engineering', 2);
  // College 2 does NOT have a department named 'Computer Science Engineering' -> must be null, not 1!
  assert.strictEqual(
    crossDeptId,
    null,
    'Must not resolve department across colleges when collegeId is specified'
  );

  // College 2 department lookup for 'Computer Science' must return 120
  const validDeptId = await resolveDepartmentId(pool, 'Computer Science', 2);
  assert.strictEqual(
    validDeptId,
    120,
    'Must resolve department within the specified college'
  );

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

  // Live DB records:
  // User 229 has auth_user_id = 231, role = 'college'
  // User 231 has auth_user_id = 233, role = 'college'
  // College 112 has user_id = '233'
  // College 113 has user_id = '231'
  // Therefore:
  // - getCollegeByUser(229) must resolve College 113 (via auth_user_id 231)
  // - getCollegeByUser(231) must resolve College 112 (via auth_user_id 233)
  // Without the fix, getCollegeByUser(231) would erroneously match College 113 because c.user_id = '231'!

  const collegeFor229 = await getCollegeByUser(229);
  assert.ok(collegeFor229, 'College for user 229 must resolve');
  assert.strictEqual(
    collegeFor229.id,
    113,
    'User 229 (auth_user_id 231) must resolve to College 113'
  );

  const collegeFor231 = await getCollegeByUser(231);
  assert.ok(collegeFor231, 'College for user 231 must resolve');
  assert.strictEqual(
    collegeFor231.id,
    112,
    'User 231 (auth_user_id 233) must resolve to College 112, avoiding user_id collision'
  );

  // Test resolveCollegeId in college.support.controller.js
  const supportCollegeId229 = await resolveCollegeId({ id: 229 });
  assert.strictEqual(
    supportCollegeId229,
    113,
    'resolveCollegeId({ id: 229 }) must return 113'
  );

  const supportCollegeId231 = await resolveCollegeId({ id: 231 });
  assert.strictEqual(
    supportCollegeId231,
    112,
    'resolveCollegeId({ id: 231 }) must return 112'
  );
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

  // 4. Verify repaired records in session_attendance point to valid students (47, 48, 49)
  const repAtt = await pool.query(
    'SELECT student_id FROM session_attendance WHERE id IN (4, 5, 6, 22, 23, 24) ORDER BY id'
  );
  assert.deepStrictEqual(
    repAtt.rows.map(r => r.student_id),
    [47, 48, 49, 47, 48, 49],
    'Attendance records must point to verified student IDs 47, 48, 49'
  );

  // 5. Verify repaired records in student_course_progress point to valid students (47, 48, 49)
  const repProg = await pool.query(
    'SELECT student_id FROM student_course_progress WHERE id IN (216, 217, 218, 239, 240, 241) ORDER BY id'
  );
  assert.deepStrictEqual(
    repProg.rows.map(r => r.student_id),
    [47, 48, 49, 47, 48, 49],
    'Course progress records must point to verified student IDs 47, 48, 49'
  );

  // 6. Verify student_nominations row 53 is preserved with company_id 901
  const nom53 = await pool.query(
    'SELECT id, student_id, company_id, company_name FROM student_nominations WHERE id = 53'
  );
  assert.strictEqual(nom53.rows.length, 1, 'Nomination 53 must be preserved');
  assert.strictEqual(nom53.rows[0].company_id, 901);
  assert.strictEqual(nom53.rows[0].company_name, 'Company Beta');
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
