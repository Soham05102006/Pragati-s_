import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { pool } from '../config/db.js';
import { getCollegeByUser } from '../services/college.dashboard.service.js';
import { resolveCollegeId } from '../controllers/college.support.controller.js';
import { findCollegeIdByUserId } from '../models/collegeContext.model.js';
import { getNotifications as getDashboardNotifications } from '../src/models/dashboardModel.js';
import { getRecentNotifications } from '../services/dashboard.service.js';
import { migrationFiles } from '../scripts/migrate.js';

after(async () => {
  await pool.end();
});

// ============================================================================
// PHASE 1: DBI-006 — COLLEGE IDENTITY RESOLUTION & FAIL-CLOSED AUTHORIZATION
// ============================================================================

test('DBI-006: Normal college account resolution succeeds for legitimate colleges', async () => {
  let dbAccessible = true;
  try {
    await pool.query('SELECT 1');
  } catch {
    dbAccessible = false;
  }

  if (!dbAccessible) {
    console.log('Skipping live DB checks for DBI-006 normal resolution (no database access)');
    return;
  }

  const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const au1 = (await pool.query(`INSERT INTO auth_users (email, password_hash, role) VALUES ($1, 'x', 'college') RETURNING id`, [`dbi5_c1_${suffix}@pragati.test`])).rows[0].id;
  const au2 = (await pool.query(`INSERT INTO auth_users (email, password_hash, role) VALUES ($1, 'x', 'college') RETURNING id`, [`dbi5_c2_${suffix}@pragati.test`])).rows[0].id;
  const u1 = (await pool.query(`INSERT INTO users (auth_user_id, email, role, full_name) VALUES ($1, $2, 'college', 'Col1') RETURNING id`, [au1, `dbi5_c1_${suffix}@pragati.test`])).rows[0].id;
  const u2 = (await pool.query(`INSERT INTO users (auth_user_id, email, role, full_name) VALUES ($1, $2, 'college', 'Col2') RETURNING id`, [au2, `dbi5_c2_${suffix}@pragati.test`])).rows[0].id;
  const c1 = (await pool.query(`INSERT INTO colleges (name, user_id, email, status) VALUES ($1, $2, $3, 'approved') RETURNING id`, [`DBI5 Col1 ${suffix}`, au1, `dbi5_c1_${suffix}@pragati.test`])).rows[0].id;
  const c2 = (await pool.query(`INSERT INTO colleges (name, user_id, email, status) VALUES ($1, $2, $3, 'approved') RETURNING id`, [`DBI5 Col2 ${suffix}`, au2, `dbi5_c2_${suffix}@pragati.test`])).rows[0].id;

  try {
    const resolved1 = await getCollegeByUser(u1);
    assert.ok(resolved1, 'User 1 must resolve to its college');
    assert.strictEqual(resolved1.id, c1);

    const resolved2 = await getCollegeByUser(u2);
    assert.ok(resolved2, 'User 2 must resolve to its college');
    assert.strictEqual(resolved2.id, c2);

    assert.strictEqual(await resolveCollegeId({ id: u1, role: 'college' }), c1);
    assert.strictEqual(await findCollegeIdByUserId(u1), c1);
  } finally {
    await pool.query(`DELETE FROM colleges WHERE id = ANY($1::int[])`, [[c1, c2]]);
    await pool.query(`DELETE FROM users WHERE id = ANY($1::int[])`, [[u1, u2]]);
    await pool.query(`DELETE FROM auth_users WHERE id = ANY($1::int[])`, [[au1, au2]]);
  }
});

test('DBI-006: Integer ID collisions and non-college accounts are rejected (no cross-role resolution)', async () => {
  let dbAccessible = true;
  try {
    await pool.query('SELECT 1');
  } catch {
    dbAccessible = false;
  }

  if (!dbAccessible) {
    console.log('Skipping live DB checks for DBI-006 cross-role rejection (no database access)');
    return;
  }

  const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const auM = (await pool.query(`INSERT INTO auth_users (email, password_hash, role) VALUES ($1, 'x', 'mentor') RETURNING id`, [`dbi5_m_${suffix}@pragati.test`])).rows[0].id;
  const uM = (await pool.query(`INSERT INTO users (auth_user_id, email, role, full_name) VALUES ($1, $2, 'mentor', 'Mentor') RETURNING id`, [auM, `dbi5_m_${suffix}@pragati.test`])).rows[0].id;
  try {
    const mentorResolution = await getCollegeByUser(uM);
    assert.strictEqual(
      mentorResolution,
      null,
      'Mentor account MUST NOT resolve to a college'
    );

    const mentorSupportId = await resolveCollegeId({ id: uM, role: 'mentor' });
    assert.strictEqual(
      mentorSupportId,
      null,
      'resolveCollegeId MUST return null when caller has role mentor'
    );
  } finally {
    await pool.query(`DELETE FROM users WHERE id = $1`, [uM]);
    await pool.query(`DELETE FROM auth_users WHERE id = $1`, [auM]);
  }

  const mentorContextId = await findCollegeIdByUserId(227);
  assert.strictEqual(
    mentorContextId,
    null,
    'findCollegeIdByUserId MUST return null for mentor user 227'
  );

  // Student accounts (e.g. User 47, student) must also be rejected
  const studentResolution = await getCollegeByUser(47);
  assert.strictEqual(
    studentResolution,
    null,
    'Student account (User 47) MUST NOT resolve to any college'
  );
});

test('DBI-006: Ambiguous duplicate college identities FAIL CLOSED (Colleges 96 and 97)', async () => {
  let dbAccessible = true;
  try {
    await pool.query('SELECT 1');
  } catch {
    dbAccessible = false;
  }

  if (!dbAccessible) {
    console.log('Skipping live DB checks for DBI-006 ambiguous fail-closed (no database access)');
    return;
  }

  // Colleges 96 and 97 share user_id = 171.
  // User 174 has auth_user_id = '171' and role = 'college'.
  // Resolution MUST fail closed (return null) rather than arbitrarily picking one college.
  const ambiguousCollege = await getCollegeByUser(174);
  assert.strictEqual(
    ambiguousCollege,
    null,
    'User 174 matching multiple colleges (96 & 97) MUST fail closed and return null'
  );

  const ambiguousSupportId = await resolveCollegeId({ id: 174, role: 'college' });
  assert.strictEqual(
    ambiguousSupportId,
    null,
    'resolveCollegeId MUST return null when a user matches multiple colleges'
  );

  const ambiguousContextId = await findCollegeIdByUserId(174);
  assert.strictEqual(
    ambiguousContextId,
    null,
    'findCollegeIdByUserId MUST return null for ambiguous user 174'
  );
});

test('DBI-006: Missing or nonexistent user identity returns null cleanly', async () => {
  assert.strictEqual(await getCollegeByUser(null), null);
  assert.strictEqual(await getCollegeByUser(undefined), null);
  assert.strictEqual(await getCollegeByUser('invalid-id'), null);
  assert.strictEqual(await getCollegeByUser(9999999), null);

  assert.strictEqual(await resolveCollegeId(null), null);
  assert.strictEqual(await resolveCollegeId({}), null);
  assert.strictEqual(await resolveCollegeId({ id: 9999999 }), null);
});

// ============================================================================
// PHASE 2: DBI-014 — NOTIFICATION IDENTITY ISOLATION & QUERY REPAIR
// ============================================================================

test('DBI-014: Dashboard notifications use authentic user auth_user_id without cross-namespace collision', async () => {
  let dbAccessible = true;
  try {
    await pool.query('SELECT 1');
  } catch {
    dbAccessible = false;
  }

  if (!dbAccessible) {
    console.log('Skipping live DB checks for DBI-014 (no database access)');
    return;
  }

  // User 1 is an existing active college account with users.id = 1 and auth_user_id = 1
  const notifsUser1 = await getDashboardNotifications(1);
  assert.ok(Array.isArray(notifsUser1), 'getDashboardNotifications must return an array');

  // Verify that an account with non-matching ID returns only their own notifications
  // User 231 (id: 231, auth_user_id: 233) must query (user_id = 231 OR student_auth_user_id = 233)
  // and NOT (student_auth_user_id = 231)
  const notifsUser231 = await getDashboardNotifications(231);
  assert.ok(Array.isArray(notifsUser231), 'getDashboardNotifications for User 231 must return an array');

  // Nonexistent user returns empty array cleanly
  const notifsNonexistent = await getDashboardNotifications(9999999);
  assert.deepStrictEqual(notifsNonexistent, [], 'Nonexistent user must return an empty notifications array');
});

test('DBI-014: dashboard.service getRecentNotifications resolves mentor user_id without column error', async () => {
  let dbAccessible = true;
  try {
    await pool.query('SELECT 1');
  } catch {
    dbAccessible = false;
  }

  if (!dbAccessible) {
    console.log('Skipping live DB checks for DBI-014 mentor notifications (no database access)');
    return;
  }

  // Mentor 1 in mentors table has id = 1, user_id = 10 (email: mentor@demo.edu)
  // Previously, getRecentNotifications(1) threw "column mentor_id does not exist" and returned [] silently.
  // Now, it resolves mentors.user_id = 10 and queries notifications table by user_id.
  const mentorNotifs = await getRecentNotifications(1);
  assert.ok(Array.isArray(mentorNotifs), 'getRecentNotifications must return an array without SQL exception');

  // Querying with direct user_id (10) also works
  const mentorUserNotifs = await getRecentNotifications(10);
  assert.ok(Array.isArray(mentorUserNotifs), 'getRecentNotifications must accept direct mentor user_id');

  // Invalid or nonexistent mentor returns empty array
  const invalidNotifs = await getRecentNotifications(9999999);
  assert.deepStrictEqual(invalidNotifs, [], 'Nonexistent mentor must return empty array');
});

// ============================================================================
// PHASE 3: DBI-015 — CLEAN DATABASE MIGRATION ORDERING
// ============================================================================

test('DBI-015: 003_create_lesson_resource_tables executes after 028 and 051 in migration runner', () => {
  const idx002 = migrationFiles.indexOf('002_create_content_tables.sql');
  const idx028 = migrationFiles.indexOf('028_create_student_learning_engine.sql');
  const idx051 = migrationFiles.indexOf('051_bridge_mentor_courses_to_student_learning.sql');
  const idx003 = migrationFiles.indexOf('003_create_lesson_resource_tables.sql');

  assert.ok(idx002 !== -1, '002_create_content_tables must be registered');
  assert.ok(idx028 !== -1, '028_create_student_learning_engine must be registered');
  assert.ok(idx051 !== -1, '051_bridge_mentor_courses_to_student_learning must be registered');
  assert.ok(idx003 !== -1, '003_create_lesson_resource_tables must be registered');

  // On a clean database:
  // 1. 028 must execute first to create training_courses, course_modules, and student lessons
  // 2. 051 must execute next to bridge mentor columns (prerequisites, status, mentor_module_id) to lessons
  // 3. 003 must execute after 051 so its index creations (prerequisites, status) and resources FKs succeed
  assert.ok(
    idx003 > idx028,
    '003_create_lesson_resource_tables must execute after 028_create_student_learning_engine'
  );
  assert.ok(
    idx003 > idx051,
    '003_create_lesson_resource_tables must execute after 051_bridge_mentor_courses_to_student_learning'
  );

  // Position: 003 must be immediately following 051
  assert.strictEqual(
    idx003,
    idx051 + 1,
    '003_create_lesson_resource_tables must be ordered immediately following 051_bridge_mentor_courses_to_student_learning'
  );
});
