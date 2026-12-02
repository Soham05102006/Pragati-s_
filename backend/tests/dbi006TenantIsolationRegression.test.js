import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import { pool } from '../config/db.js';
import { resolveCollegeId } from '../services/collegeContext.service.js';
import { getCollegeId, requireCollegeId } from '../utils/userResolver.js';
import { resolveCollegeId as resolveSupportCollegeId } from '../controllers/college.support.controller.js';
import { getCollegeByUser } from '../services/college.dashboard.service.js';
import { getProfile } from '../services/college.profile.service.js';
import collegeProfileRoutes from '../routes/collage.profile.routes.js';
import collegeDepartmentRoutes from '../routes/college.department.routes.js';
import collegeSupportRoutes from '../routes/college.support.routes.js';
import collegeNominationRoutes from '../routes/collegeStudentNominations.routes.js';
import collegeAnalyticsRoutes from '../routes/collegeAnalyticsDashboard.routes.js';
import collegeReportRoutes from '../routes/collegeReportsGeneration.routes.js';
import studentRoutes from '../routes/student.routes.js';
import { verifyStudentProfile, registerStudentRoster } from '../controllers/admin.college.js';
import { resolveDepartmentId, updateStudent } from '../models/studentModel.js';

const JWT_SECRET = process.env.JWT_SECRET || 'isolated_test_secret_dbi006_batch1';
process.env.JWT_SECRET = JWT_SECRET;

const signToken = (payload) => jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' });

/**
 * Isolated in-memory fixture directory for pool.query stubbing.
 * Zero writes or connections are made to shared/production databases.
 *
 * Fixture topology:
 * - User 1   (role: 'college', auth_user_id: 1,   email: 'c1@edu.test')   -> College 1
 * - User 229 (role: 'college', auth_user_id: 231, email: 'c113@edu.test') -> College 113 (colleges.user_id = 231)
 * - User 231 (role: 'college', auth_user_id: 233, email: 'c112@edu.test') -> College 112 (colleges.user_id = 233)
 * - User 174 (role: 'college', auth_user_id: 171, email: 'amb@edu.test')  -> Colleges 96 & 97 (AMBIGUOUS: user_id = 171)
 * - User 300 (role: 'college', auth_user_id: 300, email: 'unlinked@edu.test') -> No college row (UNLINKED)
 * - User 227 (role: 'mentor',  auth_user_id: 225, email: 'mentor@edu.test') -> Mentor whose id=227 collides if unvalidated
 * - User 10  (role: 'student', auth_user_id: 10,  email: 'student@edu.test')
 * - User 20  (role: 'company', auth_user_id: 20,  email: 'company@edu.test')
 * - User 14  (role: 'admin',   auth_user_id: 14,  email: 'admin@edu.test')
 */
const FIXTURE_USERS = [
  { id: 1, auth_user_id: 1, role: 'college', email: 'c1@edu.test', uuid_id: '11111111-1111-4111-8111-111111111111' },
  { id: 229, auth_user_id: 231, role: 'college', email: 'c113@edu.test', uuid_id: '22222222-2222-4222-8222-222222222222' },
  { id: 231, auth_user_id: 233, role: 'college', email: 'c112@edu.test', uuid_id: '33333333-3333-4333-8333-333333333333' },
  { id: 174, auth_user_id: 171, role: 'college', email: 'amb@edu.test', uuid_id: null },
  { id: 300, auth_user_id: 300, role: 'college', email: 'unlinked@edu.test', uuid_id: null },
  { id: 227, auth_user_id: 225, role: 'mentor', email: 'mentor@edu.test', uuid_id: null },
  { id: 10, auth_user_id: 10, role: 'student', email: 'student@edu.test', uuid_id: null },
  { id: 20, auth_user_id: 20, role: 'company', email: 'company@edu.test', uuid_id: null },
  { id: 14, auth_user_id: 14, role: 'admin', email: 'admin@edu.test', uuid_id: null },
];

const FIXTURE_COLLEGES = [
  { id: 1, name: 'College Alpha', user_id: 1, email: 'c1@edu.test', departments: ['CSE'], social_links: {} },
  { id: 96, name: 'Ambiguous College 96', user_id: 171, email: 'c96@edu.test', departments: ['IT'], social_links: {} },
  { id: 97, name: 'Ambiguous College 97', user_id: 171, email: 'c97@edu.test', departments: ['ECE'], social_links: {} },
  { id: 112, name: 'College 112', user_id: 233, email: 'c112@edu.test', departments: ['CSE'], social_links: {} },
  { id: 113, name: 'College 113', user_id: 231, email: 'c113@edu.test', departments: ['CSE'], social_links: {} },
];

const FIXTURE_STUDENTS = [
  { id: 501, user_id: 10, name: 'Student Alpha', email: 'sa@edu.test', college_id: 1, college: 'College Alpha', profile_verified: false },
  { id: 502, user_id: 11, name: 'Student Beta', email: 'sb@edu.test', college_id: 113, college: 'College 113', profile_verified: false },
];

const FIXTURE_DEPARTMENTS = [
  { id: 10, name: 'Computer Science', code: 'CSE', hod: 'Dr. Alpha', college_id: 1, is_active: true },
  { id: 20, name: 'Information Tech', code: 'IT', hod: 'Dr. Beta', college_id: 113, is_active: true },
];

function createIsolatedQueryStub() {
  return async (sql, params = []) => {
    const normalized = String(sql).replace(/\s+/g, ' ').trim();

    // authMiddleware activity touch
    if (/^UPDATE users SET last_active_at/i.test(normalized)) {
      return { rows: [], rowCount: 0 };
    }
    if (/^SELECT id FROM companies WHERE user_id/i.test(normalized)) {
      return { rows: [{ id: 99 }] };
    }

    // UUID resolution in userResolver
    if (/FROM users JOIN auth_users ON auth_users\.id = users\.auth_user_id WHERE auth_users\.uuid_id = \$1/i.test(normalized)) {
      const uuid = params[0];
      const u = FIXTURE_USERS.find((x) => x.uuid_id === uuid);
      return { rows: u ? [{ id: u.id }] : [] };
    }

    // Step 1 college join: c.user_id::text = u.auth_user_id::text WHERE u.id = $1 AND u.role = 'college'
    if (/FROM colleges c JOIN users u ON (?:c\.user_id::text = u\.auth_user_id::text|u\.auth_user_id::text = c\.user_id::text) WHERE u\.id = \$1 AND u\.role = 'college'/i.test(normalized)) {
      const uid = Number(params[0]);
      const user = FIXTURE_USERS.find((u) => u.id === uid && u.role === 'college');
      if (!user) return { rows: [] };
      const rows = FIXTURE_COLLEGES.filter((c) => String(c.user_id) === String(user.auth_user_id));
      return { rows };
    }

    // Step 2 college join: c.user_id = u.id / u.id = c.user_id WHERE u.id = $1 AND u.role = 'college'
    if (/FROM colleges c JOIN users u ON (?:c\.user_id = u\.id|u\.id = c\.user_id) WHERE u\.id = \$1 AND u\.role = 'college'/i.test(normalized)) {
      const uid = Number(params[0]);
      const user = FIXTURE_USERS.find((u) => u.id === uid && u.role === 'college');
      if (!user) return { rows: [] };
      const rows = FIXTURE_COLLEGES.filter((c) => c.user_id === user.id);
      return { rows };
    }

    // Guard: ensure legacy fallback findSingleCollegeId / unvalidated email lookup is never executed
    if (/SELECT id FROM colleges ORDER BY id ASC LIMIT 1/i.test(normalized)) {
      throw new Error('SECURITY REGRESSION: findSingleCollegeId() fallback was executed!');
    }
    if (/SELECT id FROM colleges WHERE email = \$1/i.test(normalized)) {
      throw new Error('SECURITY REGRESSION: unvalidated email lookup was executed!');
    }

    // College lookup by id (student.controller / dashboard)
    if (/SELECT id, name FROM colleges WHERE id = \$1/i.test(normalized)) {
      const c = FIXTURE_COLLEGES.find((x) => x.id === Number(params[0]));
      return { rows: c ? [{ id: c.id, name: c.name }] : [] };
    }

    // Support tickets
    if (/INSERT INTO support_tickets/i.test(normalized)) {
      return {
        rows: [{
          id: 700,
          name: params[0],
          email: params[1],
          category: params[2],
          message: params[3],
          status: 'open',
          college_id: params[4],
          user_id: params[5],
        }],
      };
    }
    if (/FROM support_tickets WHERE college_id = \$1/i.test(normalized)) {
      const cid = Number(params[0]);
      if (/COUNT\(\*\)/i.test(normalized)) return { rows: [{ total: 1 }] };
      return { rows: [{ id: 701, college_id: cid, subject: 'Ticket', status: 'open' }] };
    }

    // Departments
    if (/FROM \(\s*WITH configured AS/i.test(normalized)) {
      const cid = Number(params[0]);
      const depts = FIXTURE_DEPARTMENTS.filter((d) => d.college_id === cid);
      if (/COUNT\(\*\)::int AS total/i.test(normalized)) return { rows: [{ total: depts.length }] };
      return { rows: depts };
    }
    if (/FROM departments d/i.test(normalized) && /GROUP BY/i.test(normalized)) {
      const id = params[0];
      if (/WHERE d\.id = \$1/i.test(normalized)) {
        const cid = params[1] == null ? null : Number(params[1]);
        const d = FIXTURE_DEPARTMENTS.find(
          (x) => x.id === Number(id) && (cid === null || x.college_id === cid || x.college_id === null)
        );
        return { rows: d ? [d] : [] };
      }
      return { rows: FIXTURE_DEPARTMENTS };
    }
    if (/SELECT COUNT\(\*\)::int AS total FROM departments/i.test(normalized)) {
      return { rows: [{ total: FIXTURE_DEPARTMENTS.length }] };
    }
    if (/FROM college_courses c JOIN departments d/i.test(normalized)) {
      return { rows: [] };
    }

    // Students
    if (/FROM students WHERE id = \$1 OR user_id = \$1/i.test(normalized)) {
      const sid = Number(params[0]);
      const st = FIXTURE_STUDENTS.find((s) => s.id === sid || s.user_id === sid);
      return { rows: st ? [st] : [] };
    }
    if (/UPDATE students SET profile_verified/i.test(normalized)) {
      const st = FIXTURE_STUDENTS.find((s) => s.id === Number(params[1]));
      return { rows: st ? [{ ...st, profile_verified: params[0] }] : [] };
    }
    if (/FROM students WHERE id = \$1/i.test(normalized) || /SELECT \* FROM students/i.test(normalized)) {
      const sid = Number(params[0]);
      const st = FIXTURE_STUDENTS.find((s) => s.id === sid);
      return { rows: st ? [st] : [] };
    }
    if (/FROM students/i.test(normalized) && /COUNT\(\*\)/i.test(normalized)) {
      return { rows: [{ count: '1' }] };
    }
    if (/FROM student_skills/i.test(normalized)) {
      return { rows: [] };
    }

    // Nominations / Shortlists / Reports / Analytics minimal stubs
    if (/FROM student_nominations/i.test(normalized)) {
      return /COUNT/i.test(normalized) ? { rows: [{ total: 0 }] } : { rows: [] };
    }
    if (/FROM analytics_reports/i.test(normalized) || /FROM reports/i.test(normalized)) {
      return { rows: [] };
    }

    return { rows: [], rowCount: 0 };
  };
}

function buildTestApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/college/profile', collegeProfileRoutes);
  app.use('/api/v1/college/profile', collegeProfileRoutes);
  app.use('/api/departments', collegeDepartmentRoutes);
  app.use('/api/college/support-tickets', collegeSupportRoutes);
  app.use('/api/college', collegeNominationRoutes);
  app.use('/api/analytics', collegeAnalyticsRoutes);
  app.use('/api/reports', collegeReportRoutes);
  app.use('/api/students', studentRoutes);
  app.use((err, req, res, next) => {
    res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Internal Server Error',
    });
  });
  return app;
}

async function withIsolatedServer(fn) {
  const origQuery = pool.query;
  pool.query = createIsolatedQueryStub();
  const app = buildTestApp();
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}/api`;
  try {
    await fn(baseUrl);
  } finally {
    pool.query = origQuery;
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
}

after(async () => {
  await pool.end();
});

// ============================================================================
// 1. IDENTITY RESOLVER SECURITY UNIT TESTS (ISOLATED FIXTURES)
// ============================================================================

test('Resolver Security: Valid college users resolve own college (including asymmetric auth_user_id and UUID)', async () => {
  const origQuery = pool.query;
  pool.query = createIsolatedQueryStub();
  try {
    assert.strictEqual(await resolveCollegeId({ id: 1, role: 'college' }), 1);
    assert.strictEqual(await resolveCollegeId({ id: 229, role: 'college' }), 113);
    assert.strictEqual(await resolveCollegeId({ id: 231, role: 'college' }), 112);
    assert.strictEqual(await resolveCollegeId({ userId: '22222222-2222-4222-8222-222222222222', role: 'college' }), 113);
    assert.strictEqual(await getCollegeId({ id: 229, role: 'college' }), 113);
    assert.strictEqual(await requireCollegeId({ id: 231, role: 'college' }), 112);
    assert.strictEqual(await resolveSupportCollegeId({ id: 229, role: 'college' }), 113);
  } finally {
    pool.query = origQuery;
  }
});

test('Resolver Security: Rejects forged collegeId / college_id claims, unvalidated emails, and authUserId collisions', async () => {
  const origQuery = pool.query;
  pool.query = createIsolatedQueryStub();
  try {
    // Forged collegeId claim mismatching authoritative College 113
    assert.strictEqual(await resolveCollegeId({ id: 229, role: 'college', collegeId: 1 }), null);
    assert.strictEqual(await resolveCollegeId({ id: 229, role: 'college', college_id: 96 }), null);
    assert.strictEqual(await getCollegeId({ id: 229, role: 'college', collegeId: 1 }), null);
    assert.strictEqual(await resolveSupportCollegeId({ id: 229, role: 'college', collegeId: 1 }), null);

    // Matching collegeId claim alongside verified DB user succeeds
    assert.strictEqual(await resolveCollegeId({ id: 229, role: 'college', collegeId: 113 }), 113);

    // Student / mentor / company / admin with forged collegeId claim fails closed
    assert.strictEqual(await resolveCollegeId({ id: 10, role: 'student', collegeId: 1 }), null);
    assert.strictEqual(await getCollegeId({ id: 227, role: 'mentor', collegeId: 113 }), null);
    assert.strictEqual(await resolveCollegeId({ id: 14, role: 'admin', collegeId: 1 }), null);

    // Unvalidated email-only object or email belonging to another college must NOT grant access
    assert.strictEqual(await resolveCollegeId({ role: 'college', email: 'c1@edu.test' }), null);
    assert.strictEqual(await resolveCollegeId({ id: 300, role: 'college', email: 'c1@edu.test' }), null);
    assert.strictEqual(await resolveSupportCollegeId({ id: 300, role: 'college', email: 'c1@edu.test' }), null);

    // authUserId colliding with another user's users.id (229) must NOT resolve College 113
    assert.strictEqual(await resolveCollegeId({ id: 300, authUserId: 229, role: 'college' }), null);
  } finally {
    pool.query = origQuery;
  }
});

test('Resolver Security: Fails closed for unlinked college users, ambiguous Colleges 96/97, and non-college roles', async () => {
  const origQuery = pool.query;
  pool.query = createIsolatedQueryStub();
  try {
    // Unlinked college user 300 never falls back to College 1
    assert.strictEqual(await resolveCollegeId({ id: 300, role: 'college' }), null);
    await assert.rejects(() => requireCollegeId({ id: 300, role: 'college' }), { statusCode: 403 });

    // Ambiguous Colleges 96 & 97 for user 174 always fail closed
    assert.strictEqual(await resolveCollegeId({ id: 174, role: 'college' }), null);
    assert.strictEqual(await resolveCollegeId({ id: 174, role: 'college', collegeId: 96 }), null);
    assert.strictEqual(await getCollegeId({ id: 174, role: 'college' }), null);
    assert.strictEqual(await resolveSupportCollegeId({ id: 174, role: 'college' }), null);
    assert.strictEqual(await getCollegeByUser(174), null);
    await assert.rejects(() => requireCollegeId({ id: 174, role: 'college' }), { statusCode: 403 });

    // Role collision: mentor id=227 cannot resolve College 113
    assert.strictEqual(await resolveCollegeId({ id: 227, role: 'mentor' }), null);
    assert.strictEqual(await resolveCollegeId({ id: 227 }), null);
  } finally {
    pool.query = origQuery;
  }
});

// ============================================================================
// 2. ROUTE & CONTROLLER AUTHORIZATION TESTS (ISOLATED EXPRESS + MOCK DB)
// ============================================================================

test('Routes Security: Unauthenticated requests are rejected across college profile, departments, nominations, support read, analytics, and students', async () => {
  await withIsolatedServer(async (baseUrl) => {
    const protectedGets = [
      '/college/profile',
      '/v1/college/profile',
      '/departments',
      '/departments?collegeId=1',
      '/departments/search?q=CS',
      '/departments/10',
      '/departments/10/courses',
      '/college/support-tickets',
      '/college/support-tickets/701',
      '/college/nominations',
      '/college/nominations/eligible',
      '/college/shortlists',
      '/analytics/dashboard',
      '/reports/export/pdf',
      '/students',
    ];

    for (const path of protectedGets) {
      const res = await fetch(`${baseUrl}${path}`);
      assert.strictEqual(res.status, 401, `GET ${path} without token must return 401`);
    }

    // Intentional public help-desk POST remains accessible but attaches college_id = null
    const ticketRes = await fetch(`${baseUrl}/college/support-tickets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Visitor User',
        email: 'visitor@example.com',
        message: 'Need help registering my college account',
      }),
    });
    assert.strictEqual(ticketRes.status, 201);
    const ticketJson = await ticketRes.json();
    assert.strictEqual(ticketJson.data.college_id, null);
  });
});

test('Routes Security: Student, mentor, and company roles are rejected (403) on college-only routes', async () => {
  await withIsolatedServer(async (baseUrl) => {
    const studentToken = signToken({ id: 10, uid: 10, userId: 10, role: 'student', collegeId: 1 });
    const mentorToken = signToken({ id: 227, uid: 227, userId: 227, role: 'mentor', collegeId: 113 });
    const companyToken = signToken({ id: 20, uid: 20, userId: 20, role: 'company', collegeId: 1 });

    const collegeEndpoints = [
      '/college/profile',
      '/v1/college/profile',
      '/departments',
      '/departments?collegeId=113',
      '/departments/20',
      '/departments/20/courses',
      '/college/support-tickets',
      '/college/nominations',
      '/college/nominations/eligible',
      '/college/shortlists',
      '/analytics/dashboard',
      '/reports/generate',
    ];

    for (const [roleName, token] of [['student', studentToken], ['mentor', mentorToken], ['company', companyToken]]) {
      for (const path of collegeEndpoints) {
        const method = path === '/reports/generate' ? 'POST' : 'GET';
        const res = await fetch(`${baseUrl}${path}`, {
          method,
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: method === 'POST' ? JSON.stringify({}) : undefined,
        });
        assert.strictEqual(res.status, 403, `${roleName} must receive 403 on ${method} ${path}`);
      }
    }
  });
});

test('Routes Security: Valid college user succeeds on own tenant; cross-college probing & forged claims fail closed', async () => {
  await withIsolatedServer(async (baseUrl) => {
    const college229Token = signToken({ id: 229, uid: 229, userId: 229, role: 'college' });
    const forgedCollegeToken = signToken({ id: 229, uid: 229, userId: 229, role: 'college', collegeId: 1 });
    const unlinkedCollegeToken = signToken({ id: 300, uid: 300, userId: 300, role: 'college', email: 'c1@edu.test' });
    const ambiguousCollegeToken = signToken({ id: 174, uid: 174, userId: 174, role: 'college' });

    // 1. Legitimate college user 229 (College 113)
    const profRes = await fetch(`${baseUrl}/v1/college/profile`, {
      headers: { Authorization: `Bearer ${college229Token}` },
    });
    assert.strictEqual(profRes.status, 200);
    assert.strictEqual((await profRes.json()).data.id, 113);

    // Passing ?collegeId=1 on /departments is ignored; User 229 only sees College 113 department (id 20)
    const deptRes = await fetch(`${baseUrl}/departments?collegeId=1`, {
      headers: { Authorization: `Bearer ${college229Token}` },
    });
    assert.strictEqual(deptRes.status, 200);
    const deptJson = await deptRes.json();
    assert.strictEqual(deptJson.data.length, 1);
    assert.strictEqual(deptJson.data[0].id, 20);

    // Probing College 1's department id=10 or /10/courses returns 404
    const foreignDeptRes = await fetch(`${baseUrl}/departments/10`, {
      headers: { Authorization: `Bearer ${college229Token}` },
    });
    assert.strictEqual(foreignDeptRes.status, 404);
    const foreignCoursesRes = await fetch(`${baseUrl}/departments/10/courses`, {
      headers: { Authorization: `Bearer ${college229Token}` },
    });
    assert.strictEqual(foreignCoursesRes.status, 404);

    // Probing College 1's student id=501 returns 403 Forbidden
    const foreignStudentRes = await fetch(`${baseUrl}/students/501`, {
      headers: { Authorization: `Bearer ${college229Token}` },
    });
    assert.strictEqual(foreignStudentRes.status, 403);

    // Accessing own College 113 student id=502 succeeds
    const ownStudentRes = await fetch(`${baseUrl}/students/502`, {
      headers: { Authorization: `Bearer ${college229Token}` },
    });
    assert.strictEqual(ownStudentRes.status, 200);

    // Valid nomination & support routes succeed
    const nomRes = await fetch(`${baseUrl}/college/nominations`, {
      headers: { Authorization: `Bearer ${college229Token}` },
    });
    assert.strictEqual(nomRes.status, 200);
    const supRes = await fetch(`${baseUrl}/college/support-tickets`, {
      headers: { Authorization: `Bearer ${college229Token}` },
    });
    assert.strictEqual(supRes.status, 200);
    assert.strictEqual((await supRes.json()).data.tickets[0].college_id, 113);

    // 2. Forged collegeId claim, unlinked user, and ambiguous user (96/97) ALL fail closed
    for (const [label, badToken] of [
      ['forged claim', forgedCollegeToken],
      ['unlinked college', unlinkedCollegeToken],
      ['ambiguous 96/97', ambiguousCollegeToken],
    ]) {
      const rNom = await fetch(`${baseUrl}/college/nominations`, {
        headers: { Authorization: `Bearer ${badToken}` },
      });
      assert.strictEqual(rNom.status, 403, `${label} must get 403 on nominations`);

      const rDept = await fetch(`${baseUrl}/departments`, {
        headers: { Authorization: `Bearer ${badToken}` },
      });
      assert.strictEqual(rDept.status, 403, `${label} must get 403 on departments`);

      const rSup = await fetch(`${baseUrl}/college/support-tickets`, {
        headers: { Authorization: `Bearer ${badToken}` },
      });
      assert.strictEqual(rSup.status, 403, `${label} must get 403 on support tickets`);

      // On /students/:id, unlinked/ambiguous college fails closed with 403
      const rStu = await fetch(`${baseUrl}/students/501`, {
        headers: { Authorization: `Bearer ${badToken}` },
      });
      assert.strictEqual(rStu.status, 403, `${label} must get 403 on foreign student detail`);
    }
  });
});

test('Admin Workflow Preservation & Legacy Onboarding Tenant Check: Admin retains authorized access without impersonating self-service college profile', async () => {
  await withIsolatedServer(async (baseUrl) => {
    const adminToken = signToken({ id: 14, uid: 14, userId: 14, role: 'admin' });

    // Admin can view departments (all or filtered by ?collegeId=113)
    const allDeptRes = await fetch(`${baseUrl}/departments`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(allDeptRes.status, 200);
    assert.strictEqual((await allDeptRes.json()).data.length, 2);

    const filteredDeptRes = await fetch(`${baseUrl}/departments?collegeId=113`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(filteredDeptRes.status, 200);
    assert.strictEqual((await filteredDeptRes.json()).data[0].id, 20);

    // Admin cannot access self-service college profile or college nominations
    const adminProfRes = await fetch(`${baseUrl}/college/profile`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(adminProfRes.status, 403);

    const adminNomRes = await fetch(`${baseUrl}/college/nominations`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(adminNomRes.status, 403);

    // admin.college.js verifyStudentProfile preserves admin cross-college verification and enforces college isolation
    const origQuery = pool.query;
    pool.query = createIsolatedQueryStub();
    try {
      const makeRes = () => ({
        statusCode: 200,
        body: null,
        status(c) { this.statusCode = c; return this; },
        json(b) { this.body = b; return this; },
      });

      const resAdmin = makeRes();
      await verifyStudentProfile(
        { user: { id: 14, role: 'admin' }, body: { studentId: 501, onboardingComplete: true } },
        resAdmin
      );
      assert.strictEqual(resAdmin.statusCode, 200);

      const resCrossCollege = makeRes();
      await verifyStudentProfile(
        { user: { id: 229, role: 'college' }, body: { studentId: 501, onboardingComplete: true } },
        resCrossCollege
      );
      assert.strictEqual(resCrossCollege.statusCode, 403);

      const resAmbiguousCollege = makeRes();
      await verifyStudentProfile(
        { user: { id: 174, role: 'college' }, body: { studentId: 501, onboardingComplete: true } },
        resAmbiguousCollege
      );
      assert.strictEqual(resAmbiguousCollege.statusCode, 403);
    } finally {
      pool.query = origQuery;
    }
  });
});

// ============================================================================
// 4. BATCH 1.1 ADDITIONS: ADMIN ROSTER, HOD FAIL-CLOSED, WRITE ROUTES & DBI-005
// ============================================================================

test('Admin Roster Registration (registerStudentRoster): Preserves explicit admin target collegeId and enforces college isolation', async () => {
  const origQuery = pool.query;
  const origConnect = pool.connect;
  const baseStub = createIsolatedQueryStub();
  const insertedRosterCollegeIds = [];

  const makeRosterStub = () => async (sql, params = []) => {
    const normalized = String(sql).replace(/\s+/g, ' ').trim();
    if (/^SELECT id FROM colleges WHERE id = \$1/i.test(normalized)) {
      const c = FIXTURE_COLLEGES.find((x) => x.id === Number(params[0]));
      return { rows: c ? [{ id: c.id }] : [] };
    }
    if (/^SELECT id FROM users WHERE LOWER\(email\)/i.test(normalized)) {
      return { rows: [{ id: 888 }] };
    }
    if (/^INSERT INTO students/i.test(normalized)) {
      insertedRosterCollegeIds.push(Number(params[3]));
      return {
        rows: [{
          id: 902,
          name: params[0],
          email: params[1],
          user_id: params[2],
          college_id: params[3],
        }],
      };
    }
    if (/^(BEGIN|COMMIT|ROLLBACK)$/i.test(normalized)) {
      return { rows: [] };
    }
    return baseStub(sql, params);
  };

  const queryStub = makeRosterStub();
  pool.query = queryStub;
  pool.connect = async () => ({
    query: queryStub,
    release: () => {},
  });

  const makeRes = () => ({
    statusCode: 200,
    body: null,
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; },
  });

  try {
    // 1. Authorized college user resolves own verified College 113 and ignores body collegeId
    const resCollege = makeRes();
    await registerStudentRoster(
      {
        user: { id: 229, role: 'college' },
        body: { collegeId: 1, students: [{ name: 'Roster Student 1', email: 'r1@college.edu' }] },
      },
      resCollege
    );
    assert.strictEqual(resCollege.statusCode, 200, JSON.stringify(resCollege.body));
    assert.strictEqual(insertedRosterCollegeIds.at(-1), 113);

    // 2. Ambiguous (96/97) and unlinked college users fail closed with 403
    for (const badUserId of [174, 300]) {
      const resBad = makeRes();
      await registerStudentRoster(
        {
          user: { id: badUserId, role: 'college' },
          body: { students: [{ name: 'Blocked Student', email: 'blocked@college.edu' }] },
        },
        resBad
      );
      assert.strictEqual(resBad.statusCode, 403, JSON.stringify(resBad.body));
    }

    // 3. Admin without explicit collegeId receives 400 (never silently defaults to College 1)
    const resAdminMissing = makeRes();
    await registerStudentRoster(
      {
        user: { id: 14, role: 'admin' },
        body: { students: [{ name: 'Admin Missing Target', email: 'am@college.edu' }] },
      },
      resAdminMissing
    );
    assert.strictEqual(resAdminMissing.statusCode, 400, JSON.stringify(resAdminMissing.body));

    // 4. Admin with non-existent collegeId receives 404
    const resAdminNotFound = makeRes();
    await registerStudentRoster(
      {
        user: { id: 14, role: 'admin' },
        body: { collegeId: 9999, students: [{ name: 'Admin Unknown Target', email: 'au@college.edu' }] },
      },
      resAdminNotFound
    );
    assert.strictEqual(resAdminNotFound.statusCode, 404, JSON.stringify(resAdminNotFound.body));

    // 5. Admin with valid explicit collegeId succeeds for that target college
    const resAdminOk = makeRes();
    await registerStudentRoster(
      {
        user: { id: 14, role: 'admin' },
        body: { collegeId: 112, students: [{ name: 'Admin Valid Target', email: 'av@college.edu' }] },
      },
      resAdminOk
    );
    assert.strictEqual(resAdminOk.statusCode, 200, JSON.stringify(resAdminOk.body));
    assert.strictEqual(insertedRosterCollegeIds.at(-1), 112);
  } finally {
    pool.query = origQuery;
    pool.connect = origConnect;
  }
});

test('HOD & Legacy Non-College Role Fail-Closed Coverage: hod rejects college resolution and department tenant access', async () => {
  await withIsolatedServer(async (baseUrl) => {
    const hodToken = signToken({ id: 229, uid: 229, userId: 229, role: 'hod', collegeId: 113 });
    const hodAmbiguousToken = signToken({ id: 174, uid: 174, userId: 174, role: 'hod' });

    // Resolver fails closed even if user id matches a college user or carries collegeId claim
    assert.strictEqual(await resolveCollegeId({ id: 229, role: 'hod', collegeId: 113 }), null);
    assert.strictEqual(await getCollegeId({ id: 174, role: 'hod' }), null);

    // HOD on GET /api/departments fails closed with 403 because no HOD->college DB mapping exists
    for (const token of [hodToken, hodAmbiguousToken]) {
      const deptRes = await fetch(`${baseUrl}/departments`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      assert.strictEqual(deptRes.status, 403);

      // HOD on DELETE /api/departments/:id fails roleMiddleware("admin", "college") -> 403
      const delRes = await fetch(`${baseUrl}/departments/20`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      assert.strictEqual(delRes.status, 403);
    }
  });
});

test('Write Routes Tenant Isolation: /api/departments POST/PUT/DELETE, /api/college/profile PUT, and /api/students/:id PUT/DELETE', async () => {
  const origQuery = pool.query;
  const origConnect = pool.connect;
  const baseStub = createIsolatedQueryStub();
  let departmentsState = [...FIXTURE_DEPARTMENTS];
  const studentsState = FIXTURE_STUDENTS.map((s) => ({ ...s }));
  const collegesState = FIXTURE_COLLEGES.map((c) => ({ ...c }));

  const writeQueryStub = async (sql, params = []) => {
    const normalized = String(sql).replace(/\s+/g, ' ').trim();

    if (/^(BEGIN|COMMIT|ROLLBACK)$/i.test(normalized)) {
      return { rows: [] };
    }
    // college.department.models write queries
    if (/FROM departments/i.test(normalized) && /code = \$1/i.test(normalized)) {
      const code = String(params[0]).toUpperCase();
      const cid = params[1] != null ? Number(params[1]) : null;
      const found = departmentsState.find((d) => d.code === code && (cid === null || d.college_id === cid));
      return { rows: found ? [found] : [] };
    }
    if (/FROM departments/i.test(normalized) && /LOWER\(name\) = LOWER\(\$1\)/i.test(normalized)) {
      const name = String(params[0]).toLowerCase();
      const cid = params[1] != null ? Number(params[1]) : null;
      const found = departmentsState.find((d) => d.name.toLowerCase() === name && (cid === null || d.college_id === cid));
      return { rows: found ? [found] : [] };
    }
    if (/^INSERT INTO departments/i.test(normalized)) {
      const created = {
        id: 30,
        name: params[0],
        code: params[1],
        hod: params[2] || null,
        description: params[3] || null,
        college_id: params[4] ?? null,
        is_active: true,
      };
      departmentsState.push(created);
      return { rows: [created] };
    }
    if (/^UPDATE departments SET/i.test(normalized)) {
      const idIdx = Number(/WHERE id = \$(\d+)/i.exec(normalized)[1]) - 1;
      const targetId = Number(params[idIdx]);
      const match = /college_id = \$(\d+)/i.exec(normalized);
      if (match) {
        const pIdx = Number(match[1]) - 1;
        const targetCid = Number(params[pIdx]);
        const dept = departmentsState.find((d) => d.id === targetId && d.college_id === targetCid);
        if (!dept) return { rows: [] };
        dept.hod = params[0];
        return { rows: [dept] };
      }
      const dept = departmentsState.find((d) => d.id === targetId);
      if (!dept) return { rows: [] };
      dept.hod = params[0];
      return { rows: [dept] };
    }
    if (/^DELETE FROM departments/i.test(normalized)) {
      const id = Number(params[0]);
      const cid = params[1] != null ? Number(params[1]) : null;
      const target = departmentsState.find((d) => d.id === id && (cid === null || d.college_id === cid));
      if (!target) return { rows: [] };
      departmentsState = departmentsState.filter((d) => d.id !== id);
      return { rows: [{ id: target.id }] };
    }
    if (/FROM departments d/i.test(normalized) && /GROUP BY/i.test(normalized)) {
      const id = Number(params[0]);
      const cid = params[1] == null ? null : Number(params[1]);
      const d = departmentsState.find(
        (x) => x.id === id && (cid === null || x.college_id === cid || x.college_id === null)
      );
      return { rows: d ? [d] : [] };
    }
    if (/department_statistics/i.test(normalized) || /FROM student_skills/i.test(normalized)) {
      return { rows: [] };
    }

    // college.profile.service updateProfile
    if (/^UPDATE colleges SET/i.test(normalized)) {
      const targetId = Number(params[params.length - 1]);
      const c = collegesState.find((x) => x.id === targetId);
      if (!c) return { rows: [] };
      c.name = params[0];
      return { rows: [c] };
    }

    // studentModel resolveDepartmentId / updateStudent / deleteStudent
    if (/SELECT college_id, department FROM students WHERE id = \$1/i.test(normalized)) {
      const s = studentsState.find((x) => x.id === Number(params[0]));
      return { rows: s ? [{ college_id: s.college_id, department: s.department || null }] : [] };
    }
    if (/FROM departments WHERE college_id = \$2/i.test(normalized)) {
      return { rows: [] };
    }
    if (/FROM departments WHERE college_id IS NULL/i.test(normalized)) {
      return { rows: [] };
    }
    if (/^UPDATE students SET/i.test(normalized)) {
      const id = Number(params[19]);
      const s = studentsState.find((x) => x.id === id);
      if (!s) return { rows: [] };
      if (params[1]) s.name = params[1];
      return { rows: [s] };
    }
    if (/^DELETE FROM students WHERE id = \$1 RETURNING id/i.test(normalized)) {
      const id = Number(params[0]);
      const found = studentsState.find((x) => x.id === id);
      return { rows: found ? [{ id: found.id }] : [] };
    }

    return baseStub(sql, params);
  };

  pool.query = writeQueryStub;
  pool.connect = async () => ({ query: writeQueryStub, release: () => {} });

  const app = buildTestApp();
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}/api`;

  try {
    const college229Token = signToken({ id: 229, uid: 229, userId: 229, role: 'college' });
    const unlinkedToken = signToken({ id: 300, uid: 300, userId: 300, role: 'college' });
    const ambiguousToken = signToken({ id: 174, uid: 174, userId: 174, role: 'college' });
    const studentToken = signToken({ id: 10, uid: 10, userId: 10, role: 'student' });
    const mentorToken = signToken({ id: 227, uid: 227, userId: 227, role: 'mentor' });
    const adminToken = signToken({ id: 14, uid: 14, userId: 14, role: 'admin' });

    // --- /api/departments write isolation ---
    // Unlinked/ambiguous/student/mentor cannot POST department
    for (const [token, expected] of [
      [unlinkedToken, 403],
      [ambiguousToken, 403],
      [studentToken, 403],
      [mentorToken, 403],
    ]) {
      const r = await fetch(`${baseUrl}/departments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: 'Physics', code: 'PHY' }),
      });
      assert.strictEqual(r.status, expected);
    }

    // College 113 cannot PUT or DELETE College 1's department (id: 10) -> 404 scoped not found
    const crossDeptPut = await fetch(`${baseUrl}/departments/10`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${college229Token}` },
      body: JSON.stringify({ hod: 'Attacker' }),
    });
    assert.strictEqual(crossDeptPut.status, 404);

    const crossDeptDel = await fetch(`${baseUrl}/departments/10`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${college229Token}` },
    });
    assert.strictEqual(crossDeptDel.status, 404);

    // College 113 can POST, PUT, and DELETE within its own college (id: 20 -> 30)
    const createDeptRes = await fetch(`${baseUrl}/departments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${college229Token}` },
      body: JSON.stringify({ name: 'Physics', code: 'PHY', hod: 'Dr. C' }),
    });
    assert.strictEqual(createDeptRes.status, 201);
    assert.strictEqual((await createDeptRes.json()).data.id, 30);
    assert.strictEqual(departmentsState.find((d) => d.id === 30)?.college_id, 113);

    const ownDeptPut = await fetch(`${baseUrl}/departments/30`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${college229Token}` },
      body: JSON.stringify({ hod: 'Dr. Updated' }),
    });
    assert.strictEqual(ownDeptPut.status, 200);

    const ownDeptDel = await fetch(`${baseUrl}/departments/30`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${college229Token}` },
    });
    assert.strictEqual(ownDeptDel.status, 200);

    // --- /api/college/profile PUT isolation ---
    for (const badToken of [studentToken, mentorToken, adminToken, ambiguousToken]) {
      const r = await fetch(`${baseUrl}/college/profile`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${badToken}` },
        body: JSON.stringify({ name: 'Hijacked Name' }),
      });
      assert.strictEqual(r.status, badToken === ambiguousToken ? 404 : 403);
    }

    const ownProfilePut = await fetch(`${baseUrl}/college/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${college229Token}` },
      body: JSON.stringify({ name: 'College 113 Updated' }),
    });
    assert.strictEqual(ownProfilePut.status, 200);
    assert.strictEqual((await ownProfilePut.json()).data.id, 113);

    // --- /api/students/:id PUT & DELETE isolation ---
    // College 113 cannot PUT or DELETE Student 501 (belongs to College 1)
    const crossStuPut = await fetch(`${baseUrl}/students/501`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${college229Token}` },
      body: JSON.stringify({ name: 'Tampered' }),
    });
    assert.strictEqual(crossStuPut.status, 403);

    const crossStuDel = await fetch(`${baseUrl}/students/501`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${college229Token}` },
    });
    assert.strictEqual(crossStuDel.status, 403);

    // College 113 can PUT and DELETE own Student 502
    const ownStuPut = await fetch(`${baseUrl}/students/502`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${college229Token}` },
      body: JSON.stringify({ name: 'Student Beta Updated' }),
    });
    assert.strictEqual(ownStuPut.status, 200);

    const ownStuDel = await fetch(`${baseUrl}/students/502`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${college229Token}` },
    });
    assert.strictEqual(ownStuDel.status, 200);
  } finally {
    pool.query = origQuery;
    pool.connect = origConnect;
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
});

test('DBI-005 Student Department Tenant Guard: resolveDepartmentId and updateStudent prevent cross-college department leakage', async () => {
  const fixtureDepts = [
    { id: 2, name: 'Information Technology', code: 'IT', college_id: 1 },
    { id: 120, name: 'Computer Science', code: 'CSE23101', college_id: 2 },
    { id: 200, name: 'General Studies', code: 'GEN', college_id: null },
  ];

  // 1. resolveDepartmentId(null) must only match shared (college_id IS NULL) rows, never another college's dept 2
  const capturedQueries = [];
  const fakeClient = {
    async query(sql, params = []) {
      const normalized = String(sql).replace(/\s+/g, ' ').trim();
      capturedQueries.push({ sql: normalized, params });

      if (/^(BEGIN|COMMIT|ROLLBACK)$/i.test(normalized)) return { rows: [] };

      if (/FROM departments WHERE \(college_id = \$2 OR college_id IS NULL\)/i.test(normalized)) {
        const term = String(params[0]).trim().toLowerCase();
        const cid = Number(params[1]);
        const matches = fixtureDepts
          .filter((d) => (d.college_id === cid || d.college_id === null) && (d.name.trim().toLowerCase() === term || d.code === params[0]))
          .sort((a, b) => (a.college_id === cid ? 0 : 1) - (b.college_id === cid ? 0 : 1));
        return { rows: matches.length ? [{ id: matches[0].id }] : [] };
      }

      if (/FROM departments WHERE college_id IS NULL/i.test(normalized)) {
        const term = String(params[0]).trim().toLowerCase();
        const match = fixtureDepts.find(
          (d) => d.college_id === null && (d.name.trim().toLowerCase() === term || d.code === params[0])
        );
        return { rows: match ? [{ id: match.id }] : [] };
      }

      if (/SELECT college_id, department FROM students WHERE id = \$1/i.test(normalized)) {
        return { rows: [{ college_id: 1, department: 'Information Technology' }] };
      }

      if (/^UPDATE students SET/i.test(normalized)) {
        return {
          rows: [{
            id: 354,
            college_id: params[18] ?? 1,
            department: params[4] ?? 'Information Technology',
            department_id: params[20] ? params[5] : 2,
          }],
        };
      }

      return { rows: [] };
    },
    release() {},
  };

  assert.strictEqual(await resolveDepartmentId(fakeClient, 'Information Technology', null), null);
  assert.strictEqual(await resolveDepartmentId(fakeClient, 'General Studies', null), 200);
  assert.strictEqual(await resolveDepartmentId(fakeClient, 'Information Technology', 2), null);
  assert.strictEqual(await resolveDepartmentId(fakeClient, 'Information Technology', 1), 2);
  assert.ok(
    capturedQueries.every((q) => !/SELECT id FROM departments WHERE LOWER\(TRIM\(name\)\)/.test(q.sql)),
    'Unscoped resolveDepartmentId query must never run without college_id predicate'
  );

  // 2. updateStudent moving student from college 1 (IT, dept 2) to college 2 (no IT) must clear department_id to NULL
  const origConnect = pool.connect;
  const origQuery = pool.query;
  pool.connect = async () => fakeClient;
  pool.query = async () => ({ rows: [] });
  try {
    const updated = await updateStudent(354, { collegeId: 2 });
    const updateCall = capturedQueries.find((q) => /^UPDATE students SET/i.test(q.sql));
    assert.ok(updateCall, 'updateStudent should execute UPDATE students');
    assert.strictEqual(updateCall.params[20], true, 'shouldReconcileDepartment must be true when collegeId changes');
    assert.strictEqual(updateCall.params[5], null, 'department_id must be cleared to null, not left stale as 2');
    assert.strictEqual(updated.departmentId, null);
  } finally {
    pool.connect = origConnect;
    pool.query = origQuery;
  }
});
