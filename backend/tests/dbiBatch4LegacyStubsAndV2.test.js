import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { pool } from '../config/db.js';
import { protect, authorize } from '../middleware/auth.middleware.js';
import { getSystemStats } from '../controllers/admin.dashboard.js';
import { verifyStudentProfile, registerStudentRoster, listColleges } from '../controllers/admin.college.js';
import { createCourse, listCourses, submitAssignment } from '../controllers/training.controller.js';

after(async () => {
  await pool.end();
});

// Helper for mock Express req/res
function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    }
  };
}

test('DBI-004: auth.middleware.js real PostgreSQL user authentication', async () => {
  let dbAccessible = true;
  try {
    await pool.query('SELECT 1');
  } catch {
    dbAccessible = false;
  }

  if (!dbAccessible) {
    console.log('Skipping live DB checks for auth.middleware (no database access)');
    return;
  }

  // Find an existing active user
  const userRes = await pool.query('SELECT id, email, role FROM users LIMIT 1');
  assert.ok(userRes.rows.length > 0, 'At least one user must exist in users table');
  const existingUser = userRes.rows[0];

  const jwtSecret = process.env.JWT_SECRET || 'testsecret';

  // 1. Valid token authenticates real user
  const validToken = jwt.sign({ id: existingUser.id, role: existingUser.role }, jwtSecret, { expiresIn: '1h' });
  const reqValid = {
    headers: { authorization: `Bearer ${validToken}` }
  };
  const resValid = createMockRes();
  let nextCalled = false;

  await protect(reqValid, resValid, () => {
    nextCalled = true;
  });

  assert.ok(nextCalled, 'protect middleware should call next() for valid user');
  assert.strictEqual(reqValid.user.id, existingUser.id);
  assert.strictEqual(reqValid.user.email, existingUser.email);
  assert.strictEqual(reqValid.user.role, existingUser.role);

  // 2. Token for non-existent user returns 401
  const phantomToken = jwt.sign({ id: 999999999, role: 'student' }, jwtSecret, { expiresIn: '1h' });
  const reqPhantom = {
    headers: { authorization: `Bearer ${phantomToken}` }
  };
  const resPhantom = createMockRes();

  await protect(reqPhantom, resPhantom, () => {});
  assert.strictEqual(resPhantom.statusCode, 401);
  assert.strictEqual(resPhantom.body.success, false);
  assert.strictEqual(resPhantom.body.error, 'User no longer exists');

  // 3. Missing token returns 401
  const reqNoToken = { headers: {} };
  const resNoToken = createMockRes();
  await protect(reqNoToken, resNoToken, () => {});
  assert.strictEqual(resNoToken.statusCode, 401);
  assert.strictEqual(resNoToken.body.error, 'Not authorized to access this route');

  // 4. Role authorization check
  const authAdmin = authorize('admin');
  const resForbidden = createMockRes();
  let authAdminPassed = false;
  authAdmin({ user: { role: 'student' } }, resForbidden, () => { authAdminPassed = true; });
  assert.strictEqual(authAdminPassed, false);
  assert.strictEqual(resForbidden.statusCode, 403);
});

test('DBI-004: admin.dashboard.js (getSystemStats) PostgreSQL queries and response contract', async () => {
  let dbAccessible = true;
  try {
    await pool.query('SELECT 1');
  } catch {
    dbAccessible = false;
  }

  if (!dbAccessible) {
    console.log('Skipping live DB checks for admin.dashboard (no database access)');
    return;
  }

  const req = { user: { id: 1, role: 'admin' } };
  const res = createMockRes();

  await getSystemStats(req, res);

  assert.strictEqual(res.statusCode, 200);
  assert.strictEqual(res.body.success, true);
  assert.ok(res.body.data, 'Response must have data object');

  const { users, companiesStatus, disputes, drives, systemRevenue } = res.body.data;

  // Validate users counts
  assert.strictEqual(typeof users.students, 'number');
  assert.strictEqual(typeof users.mentors, 'number');
  assert.strictEqual(typeof users.colleges, 'number');
  assert.strictEqual(typeof users.companies, 'number');

  // Validate company status
  assert.strictEqual(typeof companiesStatus.approved, 'number');
  assert.strictEqual(typeof companiesStatus.pending, 'number');

  // Validate disputes counts
  assert.strictEqual(typeof disputes.total, 'number');
  assert.strictEqual(typeof disputes.pending, 'number');
  assert.strictEqual(typeof disputes.resolved, 'number');

  // Validate drives
  assert.strictEqual(typeof drives.totalCount, 'number');
  assert.strictEqual(typeof drives.totalApplicants, 'number');
  assert.strictEqual(typeof systemRevenue, 'number');
});

test('DBI-004: admin.college.js verifyStudentProfile and registerStudentRoster validation & tenant isolation', async () => {
  let dbAccessible = true;
  try {
    await pool.query('SELECT 1');
  } catch {
    dbAccessible = false;
  }

  if (!dbAccessible) {
    console.log('Skipping live DB checks for admin.college (no database access)');
    return;
  }

  // 1. Validation test: missing studentId returns 400
  const resVal = createMockRes();
  await verifyStudentProfile({ body: { onboardingComplete: true } }, resVal);
  assert.strictEqual(resVal.statusCode, 400);

  // 2. 404 test for non-existent student
  const res404 = createMockRes();
  await verifyStudentProfile({
    user: { id: 1, role: 'admin' },
    body: { studentId: 999999999, onboardingComplete: true }
  }, res404);
  assert.strictEqual(res404.statusCode, 404);
  assert.strictEqual(res404.body.error, 'Student profile not found');

  // 3. Tenant isolation test: College A cannot verify student of College B
  const twoStudents = await pool.query(`
    SELECT s.id, s.college_id, c.user_id as college_user_id
    FROM students s
    JOIN colleges c ON s.college_id != c.id
    WHERE s.college_id IS NOT NULL AND c.user_id IS NOT NULL
    LIMIT 1
  `);

  if (twoStudents.rows.length > 0) {
    const row = twoStudents.rows[0];
    const resForbidden = createMockRes();
    await verifyStudentProfile({
      user: { id: row.college_user_id, role: 'college' },
      body: { studentId: row.id, onboardingComplete: true }
    }, resForbidden);
    assert.strictEqual(resForbidden.statusCode, 403);
    assert.strictEqual(resForbidden.body.error, 'Not authorized to verify student from another college');
  }

  // 4. registerStudentRoster validation: empty array returns 400
  const resRosterVal = createMockRes();
  await registerStudentRoster({ user: { id: 1, role: 'college' }, body: { students: [] } }, resRosterVal);
  assert.strictEqual(resRosterVal.statusCode, 400);
});

test('DBI-004: training.controller.js real PostgreSQL operations (create, list, submit)', async () => {
  let dbAccessible = true;
  try {
    await pool.query('SELECT 1');
  } catch {
    dbAccessible = false;
  }

  if (!dbAccessible) {
    console.log('Skipping live DB checks for training.controller (no database access)');
    return;
  }

  // 1. listCourses returns array of courses with createdBy object
  const resList = createMockRes();
  await listCourses({}, resList);
  assert.strictEqual(resList.statusCode, 200);
  assert.strictEqual(resList.body.success, true);
  assert.ok(Array.isArray(resList.body.courses));
  if (resList.body.courses.length > 0) {
    const c0 = resList.body.courses[0];
    assert.ok(c0.createdBy, 'Course should have createdBy details');
    assert.strictEqual(typeof c0.createdBy.name, 'string');
  }

  // 2. createCourse validation
  const resCreateVal = createMockRes();
  await createCourse({ user: { id: 1, role: 'mentor' }, body: {} }, resCreateVal);
  assert.strictEqual(resCreateVal.statusCode, 400);

  // 3. createCourse persists course in PostgreSQL and bridges to training_courses
  const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const au = (await pool.query(`INSERT INTO auth_users (email, password_hash, role) VALUES ($1, 'x', 'mentor') RETURNING id`, [`dbi004_${suffix}@pragati.test`])).rows[0].id;
  const mentorUid = (await pool.query(`INSERT INTO users (auth_user_id, email, role, full_name) VALUES ($1, $2, 'mentor', 'Lead Mentor') RETURNING id`, [au, `dbi004_${suffix}@pragati.test`])).rows[0].id;
  const mentorId = (await pool.query(`INSERT INTO mentors (user_id, verified, status) VALUES ($1, true, 'approved') RETURNING id`, [mentorUid])).rows[0].id;
  const uniqueTitle = `Test DBI-004 Automated Course ${suffix}`;
  const resCreate = createMockRes();
  let createdCourseId;
  try {
    await createCourse({
      user: { id: mentorId, userId: mentorUid, name: 'Lead Mentor', role: 'mentor' },
      body: {
        title: uniqueTitle,
        description: 'Automated test verification course',
        modules: [{ title: 'Module 1', content: 'Introduction' }],
        assignments: [{ title: 'Assignment 1', problemStatement: 'Solve this' }]
      }
    }, resCreate);

    assert.strictEqual(resCreate.statusCode, 201);
    assert.strictEqual(resCreate.body.success, true);
    assert.strictEqual(resCreate.body.course.title, uniqueTitle);
    createdCourseId = resCreate.body.course.id;
    assert.ok(createdCourseId, 'New course should receive a database ID');

    // Verify presence in PostgreSQL courses table
    const checkCourse = await pool.query('SELECT id, title, mentor_id FROM courses WHERE id = $1', [createdCourseId]);
    assert.strictEqual(checkCourse.rows.length, 1);
    assert.strictEqual(checkCourse.rows[0].title, uniqueTitle);

    // Verify bridge in training_courses table
    const checkTc = await pool.query('SELECT id, title, source_mentor_course_id FROM training_courses WHERE source_mentor_course_id = $1', [createdCourseId]);
    assert.strictEqual(checkTc.rows.length, 1);
    assert.strictEqual(checkTc.rows[0].source_mentor_course_id, createdCourseId);

    // 4. submitAssignment validation (404 for non-existent course)
    const resSubmit404 = createMockRes();
    await submitAssignment({
      user: { id: mentorUid, role: 'student' },
      body: { courseId: 999999999, assignmentId: 'assignment-1', submissionContent: 'My solution' }
    }, resSubmit404);
    assert.strictEqual(resSubmit404.statusCode, 404);
    assert.strictEqual(resSubmit404.body.error, 'Course not found');
  } finally {
    if (createdCourseId) {
      await pool.query('DELETE FROM training_courses WHERE source_mentor_course_id = $1', [createdCourseId]);
      await pool.query('DELETE FROM courses WHERE id = $1', [createdCourseId]);
    }
    await pool.query('DELETE FROM mentors WHERE id = $1', [mentorId]);
    await pool.query('DELETE FROM users WHERE id = $1', [mentorUid]);
    await pool.query('DELETE FROM auth_users WHERE id = $1', [au]);
  }
});

test('DBI-016: V2 tables audit, row count, and foreign key dependency integrity', async () => {
  let dbAccessible = true;
  try {
    await pool.query('SELECT 1');
  } catch {
    dbAccessible = false;
  }

  if (!dbAccessible) {
    console.log('Skipping live DB checks for DBI-016 (no database access)');
    return;
  }

  const v2Tables = ['companies_v2', 'recruitment_drives_v2', 'offers_v2', 'interviews_v2'];

  for (const table of v2Tables) {
    // 1. Verify table exists in live PostgreSQL
    const exists = await pool.query(
      "SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = $1)",
      [table]
    );
    assert.strictEqual(exists.rows[0].exists, true, `Table ${table} must exist in PostgreSQL`);

    // 2. Verify table is completely empty (0 rows)
    const count = await pool.query(`SELECT count(*)::int AS cnt FROM ${table}`);
    assert.strictEqual(count.rows[0].cnt, 0, `Table ${table} must have 0 rows`);
  }

  // 3. Verify incoming foreign key dependencies that make dropping unsafe without cascade/decommission approval
  const fksPointing = await pool.query(`
    SELECT
      tc.table_name AS from_table,
      kcu.column_name AS from_column,
      ccu.table_name AS to_table
    FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu
      ON tc.constraint_name = kcu.constraint_name AND tc.table_schema = kcu.table_schema
    JOIN information_schema.constraint_column_usage ccu
      ON ccu.constraint_name = tc.constraint_name AND ccu.table_schema = tc.table_schema
    WHERE tc.constraint_type = 'FOREIGN KEY' AND ccu.table_name = ANY($1::text[])
  `, [v2Tables]);

  const targetingTables = [...new Set(fksPointing.rows.map(r => r.from_table))];
  assert.ok(
    targetingTables.includes('hiring_metrics') || targetingTables.includes('offers_v2'),
    'V2 tables must document active incoming foreign keys preventing safe isolated drops'
  );
});
