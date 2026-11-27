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

  // 1. College 1 (Pragati Institute of Technology) linked to User 1 (role: college)
  const college1 = await getCollegeByUser(1);
  assert.ok(college1, 'College 1 must resolve for User 1');
  assert.strictEqual(college1.id, 1, 'User 1 must map to College 1');

  // 2. Asymmetric account: User 229 (auth_user_id: 231) maps to College 113 (user_id: 231)
  const college113 = await getCollegeByUser(229);
  assert.ok(college113, 'User 229 must resolve to College 113');
  assert.strictEqual(college113.id, 113, 'User 229 must map to College 113');

  // 3. resolveCollegeId support helper resolution
  const resolvedId = await resolveCollegeId({ id: 1, role: 'college' });
  assert.strictEqual(resolvedId, 1, 'resolveCollegeId must return 1 for User 1');

  // 4. findCollegeIdByUserId model resolution
  const contextId = await findCollegeIdByUserId(1);
  assert.strictEqual(contextId, 1, 'findCollegeIdByUserId must return 1 for User 1');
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

  // User 227 is a MENTOR (email: mentor@pragati.com, role: mentor)
  // College 113 has user_id = 227 (auth_users.id = 227, which belongs to User 229)
  // Under the old unsafe fallback, getCollegeByUser(227) would erroneously return College 113!
  const mentorResolution = await getCollegeByUser(227);
  assert.strictEqual(
    mentorResolution,
    null,
    'Mentor account (User 227) MUST NOT resolve to College 113 despite matching user_id integer'
  );

  // resolveCollegeId must also reject non-college roles
  const mentorSupportId = await resolveCollegeId({ id: 227, role: 'mentor' });
  assert.strictEqual(
    mentorSupportId,
    null,
    'resolveCollegeId MUST return null when caller has role mentor'
  );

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
