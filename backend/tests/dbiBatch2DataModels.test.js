import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { pool } from '../config/db.js';
import { listMentorProjectsFromDb, insertMentorProjectToDb } from '../models/mentorProject.model.js';
import { getNotifications as getDashboardNotifications } from '../src/models/dashboardModel.js';
import { getStudentProfile, updateStudentProfile } from '../controllers/studentController.js';

after(async () => {
  await pool.end();
});

test('DBI-002: courses vs training_courses synchronization', async () => {
  let dbAccessible = true;
  try {
    await pool.query('SELECT 1');
  } catch {
    dbAccessible = false;
  }

  if (!dbAccessible) {
    console.log('Skipping live DB checks for DBI-002 (no database access)');
    return;
  }

  // 1. Verify 100% of courses in courses table have a training_courses entry
  const missingCourses = await pool.query(`
    SELECT c.id, c.title, c.status
    FROM courses c
    LEFT JOIN training_courses tc ON tc.source_mentor_course_id = c.id
    WHERE tc.id IS NULL
  `);
  assert.strictEqual(
    missingCourses.rows.length,
    0,
    `All courses must have a training_courses projection (unbridged: ${JSON.stringify(missingCourses.rows)})`
  );

  // 2. Verify an inserted course automatically bridges into training_courses via DB trigger
  const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const au = (await pool.query(`INSERT INTO auth_users (email, password_hash, role) VALUES ($1, 'x', 'mentor') RETURNING id`, [`dbi002_${suffix}@pragati.test`])).rows[0].id;
  const u = (await pool.query(`INSERT INTO users (auth_user_id, email, role, full_name) VALUES ($1, $2, 'mentor', 'Bridge Mentor') RETURNING id`, [au, `dbi002_${suffix}@pragati.test`])).rows[0].id;
  const m = (await pool.query(`INSERT INTO mentors (user_id, verified, status) VALUES ($1, true, 'approved') RETURNING id`, [u])).rows[0].id;
  const c = (await pool.query(`INSERT INTO courses (title, description, mentor_id, status) VALUES ($1, 'desc', $2, 'published') RETURNING id`, [`Bridge Course ${suffix}`, m])).rows[0].id;
  try {
    const cTc = await pool.query(
      `SELECT id, title, source_mentor_course_id, status FROM training_courses WHERE source_mentor_course_id = $1`,
      [c]
    );
    assert.strictEqual(cTc.rows.length, 1, 'Inserted course must be bridged to training_courses');
    assert.strictEqual(cTc.rows[0].source_mentor_course_id, c);
  } finally {
    await pool.query(`DELETE FROM training_courses WHERE source_mentor_course_id = $1`, [c]);
    await pool.query(`DELETE FROM courses WHERE id = $1`, [c]);
    await pool.query(`DELETE FROM mentors WHERE id = $1`, [m]);
    await pool.query(`DELETE FROM users WHERE id = $1`, [u]);
    await pool.query(`DELETE FROM auth_users WHERE id = $1`, [au]);
  }

  // 3. Verify that original unlinked seed courses (1, 2, 3) preserve source_mentor_course_id IS NULL
  const seedCourses = await pool.query(`
    SELECT id, title, source_mentor_course_id
    FROM training_courses
    WHERE id IN (1, 2, 3)
    ORDER BY id
  `);
  assert.strictEqual(seedCourses.rows.length, 3);
  for (const row of seedCourses.rows) {
    assert.strictEqual(
      row.source_mentor_course_id,
      null,
      `Seed course ${row.id} must preserve unlinked source_mentor_course_id`
    );
  }
});

test('DBI-003: interviews vs placement_interviews domain isolation', async () => {
  let dbAccessible = true;
  try {
    await pool.query('SELECT 1');
  } catch {
    dbAccessible = false;
  }

  if (!dbAccessible) {
    console.log('Skipping live DB checks for DBI-003 (no database access)');
    return;
  }

  // 1. Verify foreign key constraints on interviews (Company Recruitment domain)
  const ivFks = await pool.query(`
    SELECT tc.constraint_name, kcu.column_name, ccu.table_name AS foreign_table
    FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
    JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = tc.constraint_name
    WHERE tc.table_name = 'interviews' AND tc.constraint_type = 'FOREIGN KEY'
  `);
  const ivForeignTables = ivFks.rows.map(r => r.foreign_table);
  assert.ok(ivForeignTables.includes('recruitment_drives'), 'interviews must reference recruitment_drives');
  assert.ok(ivForeignTables.includes('student_drive_progress'), 'interviews must reference student_drive_progress');
  assert.ok(!ivForeignTables.includes('placement_drives'), 'interviews must NOT reference placement_drives');
  assert.ok(!ivForeignTables.includes('job_applications'), 'interviews must NOT reference job_applications');

  // 2. Verify foreign key constraints on placement_interviews (Student Placement domain)
  const piFks = await pool.query(`
    SELECT tc.constraint_name, kcu.column_name, ccu.table_name AS foreign_table
    FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
    JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = tc.constraint_name
    WHERE tc.table_name = 'placement_interviews' AND tc.constraint_type = 'FOREIGN KEY'
  `);
  const piForeignTables = piFks.rows.map(r => r.foreign_table);
  assert.ok(piForeignTables.includes('job_applications'), 'placement_interviews must reference job_applications');
  assert.ok(piForeignTables.includes('students'), 'placement_interviews must reference students');
  assert.ok(!piForeignTables.includes('recruitment_drives'), 'placement_interviews must NOT reference recruitment_drives');
  assert.ok(!piForeignTables.includes('placement_drives'), 'placement_interviews must NOT reference placement_drives');
});

test('DBI-011: students vs student_profiles relationship and controller safety', async () => {
  let dbAccessible = true;
  try {
    await pool.query('SELECT 1');
  } catch {
    dbAccessible = false;
  }

  if (!dbAccessible) {
    console.log('Skipping live DB checks for DBI-011 (no database access)');
    return;
  }

  // 1. Verify 1:1 integrity: 0 students without student_profiles
  const unlinkedStudents = await pool.query(`
    SELECT count(*) as count
    FROM students s
    LEFT JOIN student_profiles sp ON sp.student_id = s.id
    WHERE sp.student_id IS NULL
  `);
  assert.strictEqual(Number(unlinkedStudents.rows[0].count), 0, 'Every student must have a student_profiles row');

  // 2. Test studentController getStudentProfile returns without missing-column 42703 error
  let statusCode = 200;
  let responseData = null;
  const mockReq = { user: { id: 2 } }; // User 2 is student 4
  const mockRes = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      responseData = payload;
      return this;
    }
  };

  await getStudentProfile(mockReq, mockRes);
  assert.strictEqual(statusCode, 200);
  assert.ok(responseData.success);
  assert.ok(responseData.data);
  assert.ok(responseData.data.name, 'Must return student name from students table');
});

test('DBI-012: mentor_projects relational linkage and ownership', async () => {
  let dbAccessible = true;
  try {
    await pool.query('SELECT 1');
  } catch {
    dbAccessible = false;
  }

  if (!dbAccessible) {
    console.log('Skipping live DB checks for DBI-012 (no database access)');
    return;
  }

  // 1. Verify foreign key fk_mentor_projects_mentor_user exists
  const fkCheck = await pool.query(`
    SELECT tc.constraint_name, ccu.table_name AS foreign_table, ccu.column_name AS foreign_column
    FROM information_schema.table_constraints tc
    JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = tc.constraint_name
    WHERE tc.table_name = 'mentor_projects' AND tc.constraint_name = 'fk_mentor_projects_mentor_user'
  `);
  assert.strictEqual(fkCheck.rows.length, 1, 'fk_mentor_projects_mentor_user must exist');
  assert.strictEqual(fkCheck.rows[0].foreign_table, 'users');
  assert.strictEqual(fkCheck.rows[0].foreign_column, 'id');

  // 2. Verify listMentorProjectsFromDb works for isolated mentor user fixture
  const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const au = (await pool.query(`INSERT INTO auth_users (email, password_hash, role) VALUES ($1, 'x', 'mentor') RETURNING id`, [`dbi012_${suffix}@pragati.test`])).rows[0].id;
  const u = (await pool.query(`INSERT INTO users (auth_user_id, email, role, full_name) VALUES ($1, $2, 'mentor', 'Proj Mentor') RETURNING id`, [au, `dbi012_${suffix}@pragati.test`])).rows[0].id;
  const insertedProj = await insertMentorProjectToDb({
    id: `dbi012_proj_${suffix}`,
    title: `DBI-012 Project ${suffix}`,
    status: 'Active',
    description: 'Verification project',
    createdBy: String(u),
    mentorUserId: u,
  });
  try {
    const projectsForUser = await listMentorProjectsFromDb({ userId: u });
    assert.ok(Array.isArray(projectsForUser));
    assert.ok(projectsForUser.length >= 1, 'Must return projects for created mentor user');
    for (const p of projectsForUser) {
      assert.ok(
        p.createdBy === String(u) || p.mentorUserId === u,
        'Projects must match created mentor user via createdBy or mentorUserId'
      );
    }
  } finally {
    await pool.query(`DELETE FROM mentor_projects WHERE id = $1`, [insertedProj.id]);
    await pool.query(`DELETE FROM users WHERE id = $1`, [u]);
    await pool.query(`DELETE FROM auth_users WHERE id = $1`, [au]);
  }

  // 3. Verify legacy string template projects (e.g. created_by = 'system') are preserved
  const sysProjId = `dbi012_sys_${suffix}`;
  await pool.query(
    `INSERT INTO mentor_projects (id, title, status, description, created_by, mentor_user_id)
     VALUES ($1, $2, 'Active', 'System template project', 'system', NULL)`,
    [sysProjId, `DBI-012 System Project ${suffix}`]
  );
  try {
    const allProjects = await listMentorProjectsFromDb({ isAdmin: true });
    assert.ok(allProjects.some(p => p.id === sysProjId && p.createdBy === 'system'), 'System projects must be preserved');
  } finally {
    await pool.query(`DELETE FROM mentor_projects WHERE id = $1`, [sysProjId]);
  }
});

test('DBI-014: Notification recipient identity unification', async () => {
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

  // 1. Verify all existing notifications have user_id set and zero orphan notifications
  const notifCheck = await pool.query(`
    SELECT
      count(*) as total,
      count(*) FILTER (WHERE user_id IS NULL) as null_users
    FROM notifications
  `);
  assert.strictEqual(Number(notifCheck.rows[0].null_users), 0, 'All notifications must have user_id');

  // 2. Verify index idx_notifications_user_id exists
  const idxCheck = await pool.query(`
    SELECT indexname FROM pg_indexes WHERE tablename = 'notifications' AND indexname = 'idx_notifications_user_id'
  `);
  assert.strictEqual(idxCheck.rows.length, 1, 'idx_notifications_user_id must exist');

  // 3. Verify dashboardModel getNotifications returns results for an isolated user with notification
  const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const au = (await pool.query(`INSERT INTO auth_users (email, password_hash, role) VALUES ($1, 'x', 'student') RETURNING id`, [`dbi014_${suffix}@pragati.test`])).rows[0].id;
  const u = (await pool.query(`INSERT INTO users (auth_user_id, email, role, full_name) VALUES ($1, $2, 'student', 'Notif User') RETURNING id`, [au, `dbi014_${suffix}@pragati.test`])).rows[0].id;
  await pool.query(`INSERT INTO notifications (user_id, title, message, type) VALUES ($1, $2, 'Body', 'announcement')`, [u, `DBI-014 Notice ${suffix}`]);
  try {
    const notifsForUser = await getDashboardNotifications(u);
    assert.ok(Array.isArray(notifsForUser));
    assert.ok(notifsForUser.length > 0, 'User with notifications must retrieve them');
    for (const n of notifsForUser) {
      assert.ok(n.notificationId, 'Must have notificationId');
      assert.ok(n.title, 'Must have title');
    }
  } finally {
    await pool.query(`DELETE FROM notifications WHERE user_id = $1`, [u]);
    await pool.query(`DELETE FROM users WHERE id = $1`, [u]);
    await pool.query(`DELETE FROM auth_users WHERE id = $1`, [au]);
  }
});
