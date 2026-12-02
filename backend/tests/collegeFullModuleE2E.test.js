import { test, describe, before, after } from 'node:test';
import assert from 'node:assert';
import http from 'node:http';
import express from 'express';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import path from 'node:path';
import bcrypt from 'bcrypt';
import { fileURLToPath } from 'node:url';
import { pool } from '../config/db.js';

import collegeProfileRoutes from '../routes/collage.profile.routes.js';
import collegeDashboardRoutes from '../routes/college.dashboard.routes.js';
import studentRoutes from '../routes/student.routes.js';
import departmentRoutes from '../routes/college.department.routes.js';
import courseRoutes from '../routes/college.course.routes.js';
import placementDriveRoutes from '../routes/placementDrives.routes.js';
import companiesRoutes from '../routes/companies.routes.js';
import nominationRoutes from '../routes/collegeStudentNominations.routes.js';
import collegeJobsRoutes from '../routes/college.jobs.routes.js';
import collegeCommunicationAnnouncementsRoutes from '../routes/collegeCommunicationAnnouncements.routes.js';
import collegeAnalyticsDashboardRouter from '../routes/collegeAnalyticsDashboard.routes.js';
import collegeReportsGenerationRoutes from '../routes/collegeReportsGeneration.routes.js';
import collegeSupportRoutes from '../routes/college.support.routes.js';
import authRouter from '../routes/auth.routes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

describe('College Module Full Comprehensive E2E & Security Testing', () => {
  let server;
  let BASE_URL;
  let collegeAToken;
  let collegeBToken;
  let studentToken;

  let authUserAId;
  let authUserBId;
  let authUserSId;
  let userAId;
  let userBId;
  let userSId;
  let collegeAId;
  let collegeBId;
  let deptAId;
  let studentA1Id;
  let studentA2Id;
  let studentB1Id;
  let driveId;
  let supportTicketId;

  const testSuffix = `${Date.now()}_${Math.floor(Math.random() * 100000)}`;
  const emailA = `college_e2e_a_${testSuffix}@pragati.edu`;
  const emailB = `college_e2e_b_${testSuffix}@pragati.edu`;
  const emailStudent = `student_e2e_${testSuffix}@pragati.edu`;
  const initialPassword = 'InitialSecretPass123';

  before(async () => {
    try {
    const secret = process.env.JWT_SECRET || 'test_jwt_secret_pragati_2026';
    assert.ok(secret, 'JWT_SECRET must be present');

    const hashedPassword = await bcrypt.hash(initialPassword, 10);

    // 1. Create dynamic auth_users
    const auARes = await pool.query(
      `INSERT INTO auth_users (email, role, password_hash)
       VALUES ($1, 'college', $2) RETURNING id;`,
      [emailA, hashedPassword]
    );
    authUserAId = auARes.rows[0].id;

    const auBRes = await pool.query(
      `INSERT INTO auth_users (email, role, password_hash)
       VALUES ($1, 'college', $2) RETURNING id;`,
      [emailB, hashedPassword]
    );
    authUserBId = auBRes.rows[0].id;

    const auSRes = await pool.query(
      `INSERT INTO auth_users (email, role, password_hash)
       VALUES ($1, 'student', $2) RETURNING id;`,
      [emailStudent, hashedPassword]
    );
    authUserSId = auSRes.rows[0].id;

    // 2. Create dynamic users
    const uARes = await pool.query(
      `INSERT INTO users (email, role, auth_user_id, full_name)
       VALUES ($1, 'college', $2, 'Dynamic College Admin A') RETURNING id;`,
      [emailA, authUserAId]
    );
    userAId = uARes.rows[0].id;

    const uBRes = await pool.query(
      `INSERT INTO users (email, role, auth_user_id, full_name)
       VALUES ($1, 'college', $2, 'Dynamic College Admin B') RETURNING id;`,
      [emailB, authUserBId]
    );
    userBId = uBRes.rows[0].id;

    const uSRes = await pool.query(
      `INSERT INTO users (email, role, auth_user_id, full_name)
       VALUES ($1, 'student', $2, 'Dynamic Student') RETURNING id;`,
      [emailStudent, authUserSId]
    );
    userSId = uSRes.rows[0].id;

    // 3. Create dynamic colleges
    const cARes = await pool.query(
      `INSERT INTO colleges (name, user_id, email, status, departments, social_links)
       VALUES ($1, $2, $3, 'approved', ARRAY['Information Technology', 'Computer Science'], '{"linkedin": "https://linkedin.com", "website": "https://college-a.edu"}'::jsonb)
       RETURNING id, name;`,
      [`Dyn College Alpha ${testSuffix}`, authUserAId, emailA]
    );
    collegeAId = cARes.rows[0].id;
    const collegeAName = cARes.rows[0].name;

    const cBRes = await pool.query(
      `INSERT INTO colleges (name, user_id, email, status)
       VALUES ($1, $2, $3, 'approved')
       RETURNING id, name;`,
      [`Dyn College Beta ${testSuffix}`, authUserBId, emailB]
    );
    collegeBId = cBRes.rows[0].id;
    const collegeBName = cBRes.rows[0].name;

    // 4. Create dynamic department for College A
    const deptCode = `IT${Math.floor(100000 + Math.random() * 900000)}`;
    const deptRes = await pool.query(
      `INSERT INTO departments (name, code, hod, is_active, college_id)
       VALUES ($1, $2, 'Dr. Alpha HOD', TRUE, $3)
       RETURNING id;`,
      [`Information Technology ${testSuffix}`, deptCode, collegeAId]
    );
    deptAId = deptRes.rows[0].id;

    // 5. Create dynamic students
    // Student A1: Prajwal Tulaskar (Placed at LALA COMPANY, 50 LPA, cgpa 9.0)
    const sA1Res = await pool.query(
      `INSERT INTO students (
         name, email, college_id, college, enrollment_no, department, department_id,
         batch, semester, cgpa, placement_status, placed_at, package, status
       )
       VALUES ($1, $2, $3, $4, $5, 'Information Technology', $6, '2024', 8, 9.0, 'Placed', 'LALA COMPANY', '50 LPA', 'verified')
       RETURNING id;`,
      ['Prajwal Tulaskar', `prajwal_${testSuffix}@test.edu`, collegeAId, collegeAName, `ENR_P_${testSuffix}`, deptAId]
    );
    studentA1Id = sA1Res.rows[0].id;

    // Student A2: Soham Krishna Ghatole (Eligible, cgpa 8.5)
    const sA2Res = await pool.query(
      `INSERT INTO students (
         name, email, college_id, college, enrollment_no, department, department_id,
         batch, semester, cgpa, placement_status, status
       )
       VALUES ($1, $2, $3, $4, $5, 'Information Technology', $6, '2025', 6, 8.5, 'Eligible', 'verified')
       RETURNING id;`,
      ['Soham Krishna Ghatole', `soham_${testSuffix}@test.edu`, collegeAId, collegeAName, `ENR_S_${testSuffix}`, deptAId]
    );
    studentA2Id = sA2Res.rows[0].id;

    // Student B1: Foreign Student B (belongs to College B)
    const sB1Res = await pool.query(
      `INSERT INTO students (
         name, email, college_id, college, enrollment_no, department,
         batch, semester, cgpa, placement_status, status
       )
       VALUES ($1, $2, $3, $4, $5, 'Computer Science', '2024', 8, 8.0, 'Eligible', 'verified')
       RETURNING id;`,
      ['Foreign Student B', `foreign_b_${testSuffix}@test.edu`, collegeBId, collegeBName, `ENR_FB_${testSuffix}`]
    );
    studentB1Id = sB1Res.rows[0].id;

    // 6. Insert student skills for Student A1
    try {
      await pool.query(
        `INSERT INTO student_skills (student_id, skill_name, skill_level, category)
         VALUES ($1, 'JavaScript', 'Advanced', 'Programming')
         ON CONFLICT DO NOTHING;`,
        [studentA1Id]
      );
    } catch (_) {}

    // 7. Create dynamic active placement drive
    const driveRes = await pool.query(
      `INSERT INTO placement_drives (company, role, package, drive_date, deadline, status, location)
       VALUES ($1, 'Software Engineer', '12 LPA', CURRENT_DATE + INTERVAL '10 days', CURRENT_DATE + INTERVAL '5 days', 'Open', 'Bengaluru')
       RETURNING id;`,
      [`Acme Corp ${testSuffix}`]
    );
    driveId = driveRes.rows[0].id;

    await pool.query(
      `INSERT INTO drive_eligibility (drive_id, cgpa_cutoff, allowed_branches)
       VALUES ($1, 7.0, ARRAY['Information Technology', 'IT']);`,
      [driveId]
    );

    // 8. Sign JWT tokens
    collegeAToken = jwt.sign(
      { id: userAId, uid: userAId, userId: userAId, authUserId: authUserAId, collegeId: collegeAId, college_id: collegeAId, role: 'college', email: emailA },
      secret,
      { expiresIn: '1h' }
    );

    collegeBToken = jwt.sign(
      { id: userBId, uid: userBId, userId: userBId, authUserId: authUserBId, collegeId: collegeBId, college_id: collegeBId, role: 'college', email: emailB },
      secret,
      { expiresIn: '1h' }
    );

    studentToken = jwt.sign(
      { id: userSId, uid: userSId, userId: userSId, authUserId: authUserSId, role: 'student', email: emailStudent },
      secret,
      { expiresIn: '1h' }
    );

    // 9. Mount in-process express server
    const app = express();
    app.use(express.json());
    app.use(express.urlencoded({ extended: true }));

    app.use('/api/auth', authRouter);
    app.use('/api/college/profile', collegeProfileRoutes);
    app.use('/api/college/dashboard', collegeDashboardRoutes);
    app.use('/api/students', studentRoutes);
    app.use('/api/departments', departmentRoutes);
    app.use('/api/courses', courseRoutes);
    app.use('/api/placement-drives', placementDriveRoutes);
    app.use('/api/companies', companiesRoutes);
    app.use('/api/college', nominationRoutes);
    app.use('/api/college', collegeJobsRoutes);
    app.use('/api/college/communication', collegeCommunicationAnnouncementsRoutes);
    app.use('/api/analytics', collegeAnalyticsDashboardRouter);
    app.use('/api/reports', collegeReportsGenerationRoutes);
    app.use('/api/college/support-tickets', collegeSupportRoutes);

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    BASE_URL = `http://127.0.0.1:${address.port}/api`;
    } catch (hookErr) {
      console.error('CRITICAL BEFORE HOOK ERROR:', hookErr);
      throw hookErr;
    }
  });

  after(async () => {
    // 1. Shutdown server
    if (server) {
      server.closeAllConnections?.();
      await new Promise((resolve) => server.close(resolve));
    }

    // 2. Clean up dynamic fixtures
    try {
      if (supportTicketId) await pool.query('DELETE FROM support_tickets WHERE id = $1', [supportTicketId]);
      if (driveId) {
        await pool.query('DELETE FROM drive_eligibility WHERE drive_id = $1', [driveId]);
        await pool.query('DELETE FROM placement_drives WHERE id = $1', [driveId]);
      }
      if (studentA1Id) {
        await pool.query('DELETE FROM student_skills WHERE student_id = $1', [studentA1Id]);
        await pool.query('DELETE FROM students WHERE id = $1', [studentA1Id]);
      }
      if (studentA2Id) await pool.query('DELETE FROM students WHERE id = $1', [studentA2Id]);
      if (studentB1Id) await pool.query('DELETE FROM students WHERE id = $1', [studentB1Id]);
      if (deptAId) await pool.query('DELETE FROM departments WHERE id = $1', [deptAId]);
      if (collegeAId) await pool.query('DELETE FROM colleges WHERE id = $1', [collegeAId]);
      if (collegeBId) await pool.query('DELETE FROM colleges WHERE id = $1', [collegeBId]);
      if (userAId) await pool.query('DELETE FROM users WHERE id = $1', [userAId]);
      if (userBId) await pool.query('DELETE FROM users WHERE id = $1', [userBId]);
      if (userSId) await pool.query('DELETE FROM users WHERE id = $1', [userSId]);
      if (authUserAId) await pool.query('DELETE FROM auth_users WHERE id = $1', [authUserAId]);
      if (authUserBId) await pool.query('DELETE FROM auth_users WHERE id = $1', [authUserBId]);
      if (authUserSId) await pool.query('DELETE FROM auth_users WHERE id = $1', [authUserSId]);
    } catch (cleanErr) {
      console.error('Fixture cleanup error:', cleanErr.message);
    }
  });

  /* ══════════════════════════════════════════════════════════════════════════
     GROUP 1: Security, Authentication & Tenant Boundary Enforcement
     ══════════════════════════════════════════════════════════════════════════ */

  test('SEC-01: Unauthorized access without token is rejected with 401', async () => {
    const res = await fetch(`${BASE_URL}/college/dashboard`);
    assert.strictEqual(res.status, 401, 'Endpoint must reject missing Authorization header with 401');
  });

  test('SEC-02: Tampered/invalid JWT signature is rejected with 401/403', async () => {
    const res = await fetch(`${BASE_URL}/college/dashboard`, {
      headers: { Authorization: `Bearer invalid.tampered.token` },
    });
    assert.ok([401, 403].includes(res.status), `Tampered token must return 401 or 403, got ${res.status}`);
  });

  test('SEC-03: Student role accessing College Dashboard is rejected with 403 Forbidden', async () => {
    const res = await fetch(`${BASE_URL}/college/dashboard`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(res.status, 403, 'Role boundary must forbid student role with 403');
  });

  test('SEC-04: IDOR Protection: College A attempting to view College B student detail returns 403 Forbidden', async () => {
    const res = await fetch(`${BASE_URL}/students/${studentB1Id}`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    assert.strictEqual(res.status, 403, 'Cross-tenant student detail access must be forbidden with 403');
    const json = await res.json();
    assert.strictEqual(json.success, false);
    assert.ok(json.message.includes('Forbidden') || json.message.includes('another college'));
  });

  test('SEC-05: IDOR Protection: College A attempting to view College B student academic records returns 403', async () => {
    const res = await fetch(`${BASE_URL}/students/${studentB1Id}/academic`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    assert.strictEqual(res.status, 403, 'Cross-tenant academic records access must be forbidden with 403');
  });

  test('SEC-06: IDOR Protection: College A attempting to view College B student skills returns 403', async () => {
    const res = await fetch(`${BASE_URL}/students/${studentB1Id}/skills`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    assert.strictEqual(res.status, 403, 'Cross-tenant skills access must be forbidden with 403');
  });

  test('SEC-07: IDOR Protection: College A attempting to update College B student returns 403', async () => {
    const res = await fetch(`${BASE_URL}/students/${studentB1Id}`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${collegeAToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: 'Malicious Update' }),
    });
    assert.strictEqual(res.status, 403, 'Cross-tenant student update must be forbidden with 403');
  });

  test('SEC-08: Non-existent student ID returns 404 Not Found', async () => {
    const res = await fetch(`${BASE_URL}/students/99999999`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    assert.strictEqual(res.status, 404, 'Non-existent student must return 404');
  });

  /* ══════════════════════════════════════════════════════════════════════════
     GROUP 2: College Profile & Social Links API
     ══════════════════════════════════════════════════════════════════════════ */

  test('API-01: GET /api/college/profile returns authorized college profile with social links', async () => {
    const res = await fetch(`${BASE_URL}/college/profile`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(json.data, 'profile data must exist');
    assert.strictEqual(json.data.email, emailA);
    assert.ok(typeof (json.data.social_links || json.data.socialLinks) === 'object', 'social_links must be an object');
  });

  /* ══════════════════════════════════════════════════════════════════════════
     GROUP 3: Dashboard Overview & Stats
     ══════════════════════════════════════════════════════════════════════════ */

  test('API-02: GET /api/college/dashboard returns overview matching College A dynamic data', async () => {
    const res = await fetch(`${BASE_URL}/college/dashboard`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(json.data?.overview, 'overview must exist');
    assert.strictEqual(json.data.overview.totalStudents, 2, 'Total students must be 2');
    assert.strictEqual(json.data.overview.placementRate, '50%', 'Placement rate must be 50%');
    assert.ok(json.data.overview.activeDrives >= 1, 'Active drives must be at least 1');
  });

  test('API-03: GET /api/college/dashboard stats returns computed metrics without dummy numbers', async () => {
    const res = await fetch(`${BASE_URL}/college/dashboard`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(Array.isArray(json.data?.stats), 'stats must be an array');
    const statsMap = Object.fromEntries(json.data.stats.map((s) => [s.title, s.value]));
    assert.strictEqual(statsMap['Total Students'], '2');
    assert.strictEqual(statsMap['Placements'], '1');
    assert.strictEqual(statsMap['Placement Rate'], '50%');
  });

  /* ══════════════════════════════════════════════════════════════════════════
     GROUP 4: Departments & Courses API
     ══════════════════════════════════════════════════════════════════════════ */

  test('API-04: GET /api/departments returns departments for College A', async () => {
    const res = await fetch(`${BASE_URL}/departments`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(Array.isArray(json.data), 'departments must be an array');
  });

  test('API-05: GET /api/courses returns course catalog', async () => {
    const res = await fetch(`${BASE_URL}/courses`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(Array.isArray(json.data), 'courses must be an array');
  });

  /* ══════════════════════════════════════════════════════════════════════════
     GROUP 5: Student Database & Student Performance Details
     ══════════════════════════════════════════════════════════════════════════ */

  test('API-06: GET /api/students returns only College A students (2 total)', async () => {
    const res = await fetch(`${BASE_URL}/students`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.strictEqual(json.data.length, 2);
    const names = json.data.map((s) => s.name);
    assert.ok(names.includes('Soham Krishna Ghatole'));
    assert.ok(names.includes('Prajwal Tulaskar'));
  });

  test('API-07: GET /api/students?search=Prajwal filters correctly', async () => {
    const res = await fetch(`${BASE_URL}/students?search=Prajwal`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.strictEqual(json.data.length, 1);
    assert.strictEqual(json.data[0].name, 'Prajwal Tulaskar');
  });

  test('API-08: GET /api/students/:id returns Prajwal full profile with real placement offer', async () => {
    const res = await fetch(`${BASE_URL}/students/${studentA1Id}`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.strictEqual(json.data.name, 'Prajwal Tulaskar');
    assert.strictEqual(Number(json.data.cgpa), 9.0);
    assert.strictEqual(json.data.placementStatus, 'Placed');
    assert.strictEqual(json.data.placedAt, 'LALA COMPANY');
    assert.strictEqual(json.data.package, '50 LPA');
  });

  test('API-09: GET /api/students/:id/skills returns skills array', async () => {
    const res = await fetch(`${BASE_URL}/students/${studentA1Id}/skills`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(Array.isArray(json.data), 'skills must be an array');
  });

  test('API-10: GET /api/students/:id/academic returns academic records with honest empty state', async () => {
    const res = await fetch(`${BASE_URL}/students/${studentA1Id}/academic`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(json.data === null || typeof json.data === 'object', 'academic details must be null or object');
  });

  /* ══════════════════════════════════════════════════════════════════════════
     GROUP 6: Placement Drives & Company Jobs
     ══════════════════════════════════════════════════════════════════════════ */

  test('API-11: GET /api/placement-drives returns active placement drives', async () => {
    const res = await fetch(`${BASE_URL}/placement-drives`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.ok(Array.isArray(json) || Array.isArray(json.data), 'placement drives must be an array');
  });

  test('API-12: GET /api/college/companies returns company listings', async () => {
    const res = await fetch(`${BASE_URL}/college/companies`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.ok(Array.isArray(json) || Array.isArray(json.data), 'companies must return an array');
  });

  test('API-13: POST /api/college/companies validates company email strictly', async () => {
    const res = await fetch(`${BASE_URL}/college/companies`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${collegeAToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: 'Test Corp', email: 'invalid-email', location: 'Pune' }),
    });
    assert.strictEqual(res.status, 400, 'Invalid company email must return 400');
    const json = await res.json();
    assert.strictEqual(json.success, false);
    assert.strictEqual(json.message, 'A valid company email address is required');
  });

  /* ══════════════════════════════════════════════════════════════════════════
     GROUP 7: Student Nominations & Shortlists
     ══════════════════════════════════════════════════════════════════════════ */

  test('API-14: GET /api/college/nominations/statistics returns scoped numbers', async () => {
    const res = await fetch(`${BASE_URL}/college/nominations/statistics`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(json.data, 'statistics data must exist');
  });

  test('API-15: GET /api/college/nominations/eligible returns candidate list', async () => {
    const res = await fetch(`${BASE_URL}/college/nominations/eligible`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(Array.isArray(json.data), 'eligible students must be an array');
  });

  test('API-16: GET /api/college/nominations returns nominations for College A', async () => {
    const res = await fetch(`${BASE_URL}/college/nominations`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(Array.isArray(json.data), 'nominations must be an array');
  });

  test('API-17: GET /api/college/shortlists returns shortlists array', async () => {
    const res = await fetch(`${BASE_URL}/college/shortlists`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(Array.isArray(json.data), 'shortlists must be an array');
  });

  /* ══════════════════════════════════════════════════════════════════════════
     GROUP 8: Analytics & Reports
     ══════════════════════════════════════════════════════════════════════════ */

  test('API-18: GET /api/analytics/overview returns real dynamically computed statistics', async () => {
    const res = await fetch(`${BASE_URL}/analytics/overview`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.strictEqual(Number(json.data.total_students || json.data.totalStudents), 2);
    assert.strictEqual(Number(json.data.total_placed ?? json.data.placed_students ?? 0), 1);
  });

  test('API-19: GET /api/reports returns reports generation list', async () => {
    const res = await fetch(`${BASE_URL}/reports`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.ok(json.success === true || Array.isArray(json.data) || Array.isArray(json));
  });

  test('API-20: GET /api/college/communication/announcements returns announcements list', async () => {
    const res = await fetch(`${BASE_URL}/college/communication/announcements`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(Array.isArray(json.data?.data || json.data), 'announcements must be an array');
  });

  /* ══════════════════════════════════════════════════════════════════════════
     GROUP 9: Support Ticket Persistence & Password Change Verification
     ══════════════════════════════════════════════════════════════════════════ */

  test('API-21: POST /api/college/support-tickets persists ticket with college association', async () => {
    const res = await fetch(`${BASE_URL}/college/support-tickets`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${collegeAToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: 'Dean Support',
        email: emailA,
        category: 'Placement Drive',
        message: 'Need assistance configuring placement drive eligibility for upcoming batch.',
      }),
    });

    assert.strictEqual(res.status, 201, 'Support ticket creation must return 201 Created');
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(json.data?.id, 'Returned ticket must include a generated ID');
    assert.strictEqual(json.data.college_id, collegeAId, 'Ticket must be associated with College A');
    assert.strictEqual(json.data.status, 'open', 'Initial ticket status must be open');
    supportTicketId = json.data.id;
  });

  test('API-22: POST /api/auth/change-password validates current password and updates hash', async () => {
    // 1. Wrong current password should be rejected
    const badRes = await fetch(`${BASE_URL}/auth/change-password`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${collegeAToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        currentPassword: 'WrongPassword999',
        newPassword: 'BrandNewSecurePassword123',
        confirmPassword: 'BrandNewSecurePassword123',
      }),
    });
    assert.strictEqual(badRes.status, 401, 'Incorrect current password must return 401');

    // 2. Correct current password should successfully update
    const goodRes = await fetch(`${BASE_URL}/auth/change-password`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${collegeAToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        currentPassword: initialPassword,
        newPassword: 'BrandNewSecurePassword123',
        confirmPassword: 'BrandNewSecurePassword123',
      }),
    });
    assert.strictEqual(goodRes.status, 200, 'Valid password change must return 200');
    const goodJson = await goodRes.json();
    assert.strictEqual(goodJson.success, true);

    // 3. Subsequent login with new password succeeds
    const loginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: emailA,
        password: 'BrandNewSecurePassword123',
      }),
    });
    assert.strictEqual(loginRes.status, 200, 'Login with newly changed password must return 200');
    const loginJson = await loginRes.json();
    assert.strictEqual(loginJson.success, true);
    assert.ok(loginJson.token, 'Login must yield a valid JWT token');
  });
});
