import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import { pool, resolveDbSslConfig } from '../config/db.js';
import adminCollegeRoutes from '../routes/admin.college.routes.js';
import adminDashboardRoutes from '../routes/admin.dashboard.routes.js';
import placementDriveRoutes from '../routes/placementDrives.routes.js';
import studentRoutes from '../routes/student.routes.js';
import companyDrivesRoutes from '../modules/company/routes/companyDrives.routes.js';
import { register, login } from '../controllers/auth.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import { updateProfile } from '../services/college.profile.service.js';
import { resolveResourceDownload } from '../src/models/studentCourseModel.js';
import { saveOnboardingStep } from '../services/studentOnboarding.service.js';
import { updateStudentProfile } from '../models/studentProfileModel.js';
import { resolveDepartmentId } from '../models/studentModel.js';

const JWT_SECRET = process.env.JWT_SECRET || 'isolated_phase1_security_secret';
process.env.JWT_SECRET = JWT_SECRET;
const sign = (payload) => jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' });

const makeRes = () => ({
  statusCode: 200,
  body: null,
  status(c) { this.statusCode = c; return this; },
  json(b) { this.body = b; return this; },
});

after(async () => {
  await pool.end();
});

test('Auth & Dev Bypass Lockdown: admin routes reject unauthenticated calls and non-admin/college tokens', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/v1/admin/colleges', adminCollegeRoutes);
  app.use('/api/v1/admin/dashboard', adminDashboardRoutes);
  const server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const prevEnv = process.env.NODE_ENV;
  const prevBypass = process.env.ALLOW_DEV_AUTH_BYPASS;
  const origQuery = pool.query;
  pool.query = async () => ({ rows: [], rowCount: 0 });

  try {
    for (const envVal of ['test', 'staging', 'development']) {
      process.env.NODE_ENV = envVal;
      delete process.env.ALLOW_DEV_AUTH_BYPASS;

      const rCol = await fetch(`${baseUrl}/api/v1/admin/colleges`);
      assert.strictEqual(rCol.status, 401, `Unauthenticated admin colleges must 401 in NODE_ENV=${envVal}`);

      const rDash = await fetch(`${baseUrl}/api/v1/admin/dashboard/stats`);
      assert.strictEqual(rDash.status, 401, `Unauthenticated admin dashboard must 401 in NODE_ENV=${envVal}`);
    }

    const studentToken = sign({ id: 10, role: 'student' });
    const rVerify = await fetch(`${baseUrl}/api/v1/admin/colleges/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify({ studentId: 1, onboardingComplete: true }),
    });
    assert.strictEqual(rVerify.status, 403, 'Student Bearer token must get 403 on collegeOrAdminAuth');
  } finally {
    process.env.NODE_ENV = prevEnv;
    if (prevBypass === undefined) delete process.env.ALLOW_DEV_AUTH_BYPASS;
    else process.env.ALLOW_DEV_AUTH_BYPASS = prevBypass;
    pool.query = origQuery;
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
  }
});

test('Public Auth & Resource Download Safety: blocks admin self-register, studentId=1 fallback, claim override, and length mismatch 500', async () => {
  // 1. Public self-registration rejects role=admin
  const resReg = makeRes();
  await register({ body: { email: 'evil@college.edu', password: 'Password123!', role: 'admin' } }, resReg);
  assert.strictEqual(resReg.statusCode, 400);

  // 2. login never falls back to studentId = 1 when student profile missing
  const origQuery = pool.query;
  const bcrypt = (await import('bcrypt')).default;
  const hash = await bcrypt.hash('ValidPass123!', 4);
  pool.query = async (sql) => {
    if (/FROM auth_users a/i.test(sql)) {
      return {
        rows: [{
          auth_user_id: 99,
          uuid_id: 'uuid-99',
          email: 'unlinkedstudent@college.edu',
          role: 'student',
          password_hash: hash,
          user_id: 99,
          full_name: 'No Profile',
          student_id: null,
        }],
      };
    }
    return { rows: [] };
  };
  try {
    const resLogin = makeRes();
    await login({ body: { email: 'unlinkedstudent@college.edu', password: 'ValidPass123!' } }, resLogin);
    assert.strictEqual(resLogin.statusCode, 200);
    assert.strictEqual(resLogin.body.studentId, null);
  } finally {
    pool.query = origQuery;
  }

  // 3. auth.middleware#protect prevents JWT claims overwriting DB role/id
  pool.query = async () => ({
    rows: [{ id: 50, email: 'stu@college.edu', full_name: 'Real Student', role: 'student' }],
  });
  try {
    const forgedToken = sign({ id: 50, role: 'admin' });
    const req = { headers: { authorization: `Bearer ${forgedToken}` } };
    const res = makeRes();
    let nextCalled = false;
    await protect(req, res, () => { nextCalled = true; });
    assert.strictEqual(nextCalled, true);
    assert.strictEqual(req.user.role, 'student');
    assert.strictEqual(req.user.id, 50);
  } finally {
    pool.query = origQuery;
  }

  // 4. resolveResourceDownload rejects short/malformed signature with 403, not 500 RangeError
  const futureExp = Math.floor(Date.now() / 1000) + 3600;
  await assert.rejects(
    resolveResourceDownload(1, 1, futureExp, 'short'),
    (err) => err.statusCode === 403
  );
});

test('Self-Service College Profile Mass Assignment & Placement Drives Write Auth', async () => {
  const origQuery = pool.query;
  const queries = [];
  pool.query = async (sql, params = []) => {
    const norm = String(sql).replace(/\s+/g, ' ').trim();
    queries.push({ norm, params });
    if (/FROM colleges c JOIN users u/i.test(norm)) {
      return { rows: [{ id: 113, name: 'College 113', status: 'pending', social_links: {} }] };
    }
    if (/^UPDATE colleges SET/i.test(norm)) {
      return { rows: [{ id: 113, name: params[0], status: 'pending', social_links: {} }] };
    }
    return { rows: [] };
  };
  try {
    await updateProfile(229, {
      name: 'College 113 Safe',
      status: 'approved',
      verified_at: '2026-01-01',
      rejection_reason: null,
      suspension_reason: null,
    });
    const upd = queries.find((q) => /^UPDATE colleges SET/i.test(q.norm));
    assert.ok(upd);
    assert.ok(!/status|verified_at|rejection_reason|suspension_reason/i.test(upd.norm));
  } finally {
    pool.query = origQuery;
  }

  // placementDrives write routes require authMiddleware & company/college/admin role
  const app = express();
  app.use(express.json());
  app.use('/api/placement-drives', placementDriveRoutes);
  const server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  try {
    const unauthPost = await fetch(`${baseUrl}/api/placement-drives`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.strictEqual(unauthPost.status, 401);

    const stuToken = sign({ id: 10, role: 'student' });
    const stuPost = await fetch(`${baseUrl}/api/placement-drives`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${stuToken}` },
      body: JSON.stringify({}),
    });
    assert.strictEqual(stuPost.status, 403);

    const stuSched = await fetch(`${baseUrl}/api/placement-drives/1/schedule`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${stuToken}` },
      body: JSON.stringify({}),
    });
    assert.strictEqual(stuSched.status, 403);
  } finally {
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
  }
});

test('/api/students RBAC & IDOR: blocks mentor/company/foreign students while allowing self-read & admin/college', async () => {
  const origQuery = pool.query;
  pool.query = async (sql, params = []) => {
    const norm = String(sql).replace(/\s+/g, ' ').trim();
    if (/FROM students s LEFT JOIN/i.test(norm) || /FROM students WHERE id = \$1/i.test(norm)) {
      const sid = Number(params[0]);
      if (sid === 501) return { rows: [{ id: 501, user_id: 10, name: 'Student Alpha', college_id: 1, college: 'College Alpha' }] };
      if (sid === 502) return { rows: [{ id: 502, user_id: 11, name: 'Student Beta', college_id: 2, college: 'College Beta' }] };
      return { rows: [] };
    }
    if (/FROM student_skills/i.test(norm)) return { rows: [] };
    return { rows: [] };
  };

  const app = express();
  app.use(express.json());
  app.use('/api/students', studentRoutes);
  const server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    const mentorToken = sign({ id: 227, role: 'mentor' });
    const companyToken = sign({ id: 20, role: 'company' });
    const student10Token = sign({ id: 10, role: 'student', studentId: 501 });

    // Mentor & company blocked from /api/students listing, detail, and mutations
    for (const token of [mentorToken, companyToken]) {
      assert.strictEqual((await fetch(`${baseUrl}/api/students`, { headers: { Authorization: `Bearer ${token}` } })).status, 403);
      assert.strictEqual((await fetch(`${baseUrl}/api/students/501`, { headers: { Authorization: `Bearer ${token}` } })).status, 403);
      assert.strictEqual((await fetch(`${baseUrl}/api/students/501`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: 'Hack' }),
      })).status, 403);
      assert.strictEqual((await fetch(`${baseUrl}/api/students/501`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })).status, 403);
    }

    // Student 10 (501) can read own /api/students/501, cannot read 502, cannot list or mutate self/others
    assert.strictEqual((await fetch(`${baseUrl}/api/students/501`, { headers: { Authorization: `Bearer ${student10Token}` } })).status, 200);
    assert.strictEqual((await fetch(`${baseUrl}/api/students/502`, { headers: { Authorization: `Bearer ${student10Token}` } })).status, 403);
    assert.strictEqual((await fetch(`${baseUrl}/api/students`, { headers: { Authorization: `Bearer ${student10Token}` } })).status, 403);
    assert.strictEqual((await fetch(`${baseUrl}/api/students/501`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${student10Token}` },
      body: JSON.stringify({ name: 'Self Escalate' }),
    })).status, 403);
  } finally {
    pool.query = origQuery;
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
  }
});

test('Student Onboarding & Profile Models: college change and department updates stay tenant-scoped (preserving global)', async () => {
  const fixtureDepts = [
    { id: 2, name: 'Information Technology', code: 'IT', college_id: 1 },
    { id: 120, name: 'Computer Science', code: 'CSE23101', college_id: 2 },
    { id: 200, name: 'General Studies', code: 'GEN', college_id: null },
  ];

  // Global allowed even when collegeId=2 or null; cross-college dept 2 denied
  const fakePool = {
    async query(sql, params = []) {
      const norm = String(sql).replace(/\s+/g, ' ').trim();
      if (/FROM departments WHERE \(college_id = \$2 OR college_id IS NULL\)/i.test(norm)) {
        const term = String(params[0]).trim().toLowerCase();
        const cid = Number(params[1]);
        const matches = fixtureDepts
          .filter((d) => (d.college_id === cid || d.college_id === null) && (d.name.toLowerCase() === term || d.code === params[0]))
          .sort((a, b) => (a.college_id === cid ? 0 : 1) - (b.college_id === cid ? 0 : 1));
        return { rows: matches.length ? [{ id: matches[0].id }] : [] };
      }
      if (/FROM departments WHERE college_id IS NULL/i.test(norm)) {
        const term = String(params[0]).trim().toLowerCase();
        const match = fixtureDepts.find((d) => d.college_id === null && (d.name.toLowerCase() === term || d.code === params[0]));
        return { rows: match ? [{ id: match.id }] : [] };
      }
      return { rows: [] };
    },
  };

  assert.strictEqual(await resolveDepartmentId(fakePool, 'General Studies', null), 200);
  assert.strictEqual(await resolveDepartmentId(fakePool, 'General Studies', 2), 200);
  assert.strictEqual(await resolveDepartmentId(fakePool, 'Information Technology', 2), null);
  assert.strictEqual(await resolveDepartmentId(fakePool, 'Information Technology', null), null);

  // studentOnboarding Step 1 & Step 2 reconciliation
  const origQuery = pool.query;
  const origConnect = pool.connect;
  const studentRow = { id: 354, user_id: 88, college_id: 1, department: 'Information Technology', department_id: 2, onboarding_step: 1 };
  const queryStub = async (sql, params = []) => {
    const norm = String(sql).replace(/\s+/g, ' ').trim();
    if (/^(BEGIN|COMMIT|ROLLBACK)$/i.test(norm)) return { rows: [] };
    if (/SELECT s\.id FROM users u INNER JOIN students s ON s\.user_id = u\.id WHERE u\.id = \$1/i.test(norm)) {
      return { rows: [{ id: 354 }] };
    }
    if (/INSERT INTO student_profiles/i.test(norm)) return { rows: [] };
    if (/SELECT id FROM colleges WHERE id = \$1/i.test(norm)) return { rows: [{ id: Number(params[0]) }] };
    if (/SELECT college_id, department, department_id FROM students WHERE id = \$1/i.test(norm)) {
      return { rows: [{ college_id: studentRow.college_id, department: studentRow.department, department_id: studentRow.department_id }] };
    }
    if (/SELECT college_id FROM students WHERE id = \$1/i.test(norm)) {
      return { rows: [{ college_id: studentRow.college_id }] };
    }
    if (/^UPDATE students SET name = \$1/i.test(norm)) {
      studentRow.college_id = params[2] ?? studentRow.college_id;
      if (params[4]) studentRow.department_id = params[3];
      return { rows: [] };
    }
    if (/^UPDATE students SET department = \$1/i.test(norm)) {
      studentRow.department = params[0];
      studentRow.department_id = params[1];
      return { rows: [] };
    }
    if (/FROM departments/i.test(norm)) return fakePool.query(sql, params);
    return { rows: [] };
  };
  pool.query = queryStub;
  pool.connect = async () => ({ query: queryStub, release: () => {} });

  try {
    // Step 1 changing college from 1 -> 2 must clear stale department_id=2 to null
    await saveOnboardingStep(
      { id: 88, role: 'student' },
      1,
      { fullName: 'Test Student', collegeId: 2 }
    );
    assert.strictEqual(studentRow.college_id, 2);
    assert.strictEqual(studentRow.department_id, null);

    // Step 2 saving 'Computer Science' for College 2 links department_id=120
    await saveOnboardingStep(
      { id: 88, role: 'student' },
      2,
      { department: 'Computer Science' }
    );
    assert.strictEqual(studentRow.department, 'Computer Science');
    assert.strictEqual(studentRow.department_id, 120);

    // studentProfileModel academic update attempting 'Information Technology' while in College 2 sets department_id=null
    let profileDeptId = 'not_set';
    const profileClientStub = {
      async query(sql, params = []) {
        const norm = String(sql).replace(/\s+/g, ' ').trim();
        if (/SELECT id FROM students WHERE id = \$1 FOR UPDATE/i.test(norm)) return { rows: [{ id: 354 }] };
        if (/SELECT college_id FROM students WHERE id = \$1/i.test(norm)) return { rows: [{ college_id: 2 }] };
        if (/^UPDATE students SET department =/i.test(norm)) {
          profileDeptId = params[1];
          return { rows: [] };
        }
        return queryStub(sql, params);
      },
      release() {},
    };
    pool.connect = async () => profileClientStub;
    await updateStudentProfile(354, { academic: { department: 'Information Technology' } });
    assert.strictEqual(profileDeptId, null);
  } finally {
    pool.query = origQuery;
    pool.connect = origConnect;
  }
});

test('Database TLS Config: resolves SSL cleanly for local loopback vs cloud vs production', () => {
  assert.strictEqual(resolveDbSslConfig('postgresql://postgres:p@127.0.0.1:5001/pragati_test', { NODE_ENV: 'production' }), false);
  assert.deepStrictEqual(
    resolveDbSslConfig('postgresql://postgres:p@db.example.supabase.co:5432/postgres', { NODE_ENV: 'production' }),
    { rejectUnauthorized: true }
  );
  assert.deepStrictEqual(
    resolveDbSslConfig('postgresql://postgres:p@db.example.supabase.co:5432/postgres', {
      NODE_ENV: 'production',
      DB_SSL_REJECT_UNAUTHORIZED: 'false',
    }),
    { rejectUnauthorized: false }
  );
});

test('Placement Drive Ownership & Public Exposure: cross-company & cross-college read/write boundaries', async () => {
  const origQuery = pool.query;
  const origConnect = pool.connect;

  const fixtureCompanies = [
    { id: 701, user_id: 41, name: 'AlphaCorp' },
    { id: 702, user_id: 42, name: 'BetaCorp' },
  ];
  const fixtureColleges = [
    { id: 1, user_id: 201, auth_user_id: 201, name: 'College One' },
    { id: 2, user_id: 202, auth_user_id: 202, name: 'College Two' },
    { id: 96, user_id: 171, auth_user_id: 171, name: 'Ambiguous 96' },
    { id: 97, user_id: 171, auth_user_id: 171, name: 'Ambiguous 97' },
  ];
  const fixtureUsers = [
    { id: 41, auth_user_id: 41, role: 'company' },
    { id: 42, auth_user_id: 42, role: 'company' },
    { id: 201, auth_user_id: 201, role: 'college' },
    { id: 202, auth_user_id: 202, role: 'college' },
    { id: 174, auth_user_id: 171, role: 'college' },
    { id: 300, auth_user_id: 300, role: 'college' },
    { id: 14, auth_user_id: 14, role: 'admin' },
  ];
  const fixtureDrives = [
    {
      id: 1,
      company: 'AlphaCorp',
      role: 'Backend Intern',
      package: '10 LPA',
      drive_date: '2026-12-20',
      deadline: '2026-12-15',
      location: 'Remote',
      hiring_process: 'Test -> Interview',
      status: 'Open',
      rounds: [],
      total_applied: 5,
      total_selected: 1,
    },
  ];
  const fixtureStudents = [
    { id: 801, college_id: 1, name: 'Stu C1' },
    { id: 802, college_id: 2, name: 'Stu C2' },
  ];

  const capturedEligibleQueries = [];
  const capturedNomineeCollegeFilters = [];

  const stub = async (sql, params = []) => {
    const norm = String(sql).replace(/\s+/g, ' ').trim();
    if (/^(BEGIN|COMMIT|ROLLBACK)$/i.test(norm) || /^UPDATE users SET last_active_at/i.test(norm)) {
      return { rows: [], rowCount: 0 };
    }
    if (/^SELECT id FROM companies WHERE user_id = \$1/i.test(norm)) {
      const c = fixtureCompanies.find((x) => x.user_id === Number(params[0]));
      return { rows: c ? [{ id: c.id }] : [] };
    }
    if (/FROM companies c JOIN users u ON u\.id = c\.user_id/i.test(norm)) {
      const c = fixtureCompanies.find((x) => x.user_id === Number(params[0]));
      return { rows: c ? [c] : [] };
    }
    if (/FROM colleges c JOIN users u ON (?:c\.user_id::text = u\.auth_user_id::text|u\.auth_user_id::text = c\.user_id::text) WHERE u\.id = \$1 AND u\.role = 'college'/i.test(norm)) {
      const u = fixtureUsers.find((x) => x.id === Number(params[0]) && x.role === 'college');
      if (!u) return { rows: [] };
      return { rows: fixtureColleges.filter((c) => c.auth_user_id === u.auth_user_id) };
    }
    if (/FROM colleges c JOIN users u ON (?:c\.user_id = u\.id|u\.id = c\.user_id) WHERE u\.id = \$1 AND u\.role = 'college'/i.test(norm)) {
      const u = fixtureUsers.find((x) => x.id === Number(params[0]) && x.role === 'college');
      if (!u) return { rows: [] };
      return { rows: fixtureColleges.filter((c) => c.user_id === u.id) };
    }
    if (/FROM placement_drives pd/i.test(norm)) {
      if (/WHERE pd\.id = \$1/i.test(norm)) {
        const d = fixtureDrives.find((x) => x.id === Number(params[0]));
        return { rows: d ? [d] : [] };
      }
      return { rows: fixtureDrives };
    }
    if (/INSERT INTO placement_drives/i.test(norm)) {
      return { rows: [{ id: 2 }] };
    }
    if (/UPDATE placement_drives SET/i.test(norm)) {
      return { rows: [fixtureDrives[0]] };
    }
    if (/DELETE FROM drive_eligibility|DELETE FROM interview_rounds|INSERT INTO drive_eligibility|INSERT INTO drive_statistics/i.test(norm)) {
      return { rows: [] };
    }
    if (/SELECT id, college_id FROM students WHERE id = ANY/i.test(norm)) {
      const ids = params[0] || [];
      return { rows: fixtureStudents.filter((s) => ids.includes(s.id)) };
    }
    if (/FROM eligible_students es/i.test(norm)) {
      capturedEligibleQueries.push({ norm, params });
      return { rows: [] };
    }
    if (/FROM drive_nominees dn/i.test(norm) || /FROM drive_nominations dn/i.test(norm)) {
      capturedNomineeCollegeFilters.push({ norm, params });
      if (/COUNT\(\*\)/i.test(norm)) return { rows: [{ count: '0' }] };
      return { rows: [] };
    }
    if (/FROM recruitment_drives WHERE company_id = \$1 AND id = \$2/i.test(norm)) {
      // Simulate drive id 99 owned by company 701 only
      if (Number(params[0]) === 701 && Number(params[1]) === 99) {
        return { rows: [{ driveId: '99', jobTitle: 'Owned Drive' }] };
      }
      return { rows: [] };
    }
    return { rows: [] };
  };

  pool.query = stub;
  pool.connect = async () => ({ query: stub, release: () => {} });

  const app = express();
  app.use(express.json());
  app.use('/api/placement-drives', placementDriveRoutes);
  app.use('/api/v1/company/drives', companyDrivesRoutes);
  app.use((err, req, res, next) => {
    res.status(err.statusCode || 500).json({ success: false, message: err.message });
  });

  const server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    const alphaToken = sign({ id: 41, userId: 41, companyId: 701, role: 'company' });
    const betaToken = sign({ id: 42, userId: 42, companyId: 702, role: 'company' });
    const college1Token = sign({ id: 201, userId: 201, role: 'college' });
    const forgedCollege1Token = sign({ id: 201, userId: 201, collegeId: 2, role: 'college' });
    const unlinkedToken = sign({ id: 300, userId: 300, role: 'college' });
    const ambiguousToken = sign({ id: 174, userId: 174, role: 'college' });

    const validBody = {
      company: 'AlphaCorp',
      role: 'SWE',
      package: '12 LPA',
      drive_date: '2026-12-20',
      deadline: '2026-12-15',
      eligible_departments: 'CSE',
    };

    // 1. Public GET returns public drive metadata with zero PII; sensitive sub-routes require auth
    const pubList = await fetch(`${baseUrl}/api/placement-drives`);
    assert.strictEqual(pubList.status, 200);
    const pubRows = await pubList.json();
    assert.strictEqual(pubRows.length, 1);
    assert.strictEqual('email' in pubRows[0], false);
    assert.strictEqual((await fetch(`${baseUrl}/api/placement-drives/1/nominees`)).status, 401);
    assert.strictEqual((await fetch(`${baseUrl}/api/placement-drives/1/nominations`)).status, 401);
    assert.strictEqual((await fetch(`${baseUrl}/api/placement-drives/1/eligible`)).status, 401);

    // 2. Cross-company ownership checks on /api/placement-drives (BetaCorp vs AlphaCorp drive 1)
    assert.strictEqual((await fetch(`${baseUrl}/api/placement-drives`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${betaToken}` },
      body: JSON.stringify(validBody), // spoofing AlphaCorp
    })).status, 403);

    assert.strictEqual((await fetch(`${baseUrl}/api/placement-drives/1`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${betaToken}` },
      body: JSON.stringify(validBody),
    })).status, 403);

    assert.strictEqual((await fetch(`${baseUrl}/api/placement-drives/1`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${betaToken}` },
    })).status, 403);

    assert.strictEqual((await fetch(`${baseUrl}/api/placement-drives/1/nominees`, {
      headers: { Authorization: `Bearer ${betaToken}` },
    })).status, 403);

    assert.strictEqual((await fetch(`${baseUrl}/api/placement-drives/1/nominations`, {
      headers: { Authorization: `Bearer ${betaToken}` },
    })).status, 403);

    assert.strictEqual((await fetch(`${baseUrl}/api/placement-drives/1/shortlist`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${betaToken}` },
      body: JSON.stringify({ studentIds: [801] }),
    })).status, 403);

    // AlphaCorp succeeds updating own drive 1 and reading own nominees/nominations
    assert.strictEqual((await fetch(`${baseUrl}/api/placement-drives/1`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${alphaToken}` },
      body: JSON.stringify(validBody),
    })).status, 200);
    assert.strictEqual((await fetch(`${baseUrl}/api/placement-drives/1/nominees`, {
      headers: { Authorization: `Bearer ${alphaToken}` },
    })).status, 200);

    // Cross-company boundary on /api/v1/company/drives/:id
    assert.strictEqual((await fetch(`${baseUrl}/api/v1/company/drives/99`, {
      headers: { Authorization: `Bearer ${alphaToken}` },
    })).status, 200);
    assert.strictEqual((await fetch(`${baseUrl}/api/v1/company/drives/99`, {
      headers: { Authorization: `Bearer ${betaToken}` },
    })).status, 404);

    // 3. College isolation & fail-closed boundaries
    for (const badToken of [unlinkedToken, ambiguousToken]) {
      assert.strictEqual((await fetch(`${baseUrl}/api/placement-drives/1/eligible`, {
        headers: { Authorization: `Bearer ${badToken}` },
      })).status, 403);
      assert.strictEqual((await fetch(`${baseUrl}/api/placement-drives/1/nominees`, {
        headers: { Authorization: `Bearer ${badToken}` },
      })).status, 403);
      assert.strictEqual((await fetch(`${baseUrl}/api/placement-drives`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${badToken}` },
        body: JSON.stringify(validBody),
      })).status, 403);
    }

    // Forged collegeId=2 JWT claim fails closed with 403
    assert.strictEqual((await fetch(`${baseUrl}/api/placement-drives/1/eligible`, {
      headers: { Authorization: `Bearer ${forgedCollege1Token}` },
    })).status, 403);

    // Valid College 1 token scopes eligible, nominees & nominations strictly to college 1
    assert.strictEqual((await fetch(`${baseUrl}/api/placement-drives/1/eligible`, {
      headers: { Authorization: `Bearer ${college1Token}` },
    })).status, 200);
    assert.strictEqual(capturedEligibleQueries[0].params[2], 1);

    // Nominees & nominations strictly scoped to college 1
    assert.strictEqual((await fetch(`${baseUrl}/api/placement-drives/1/nominees`, {
      headers: { Authorization: `Bearer ${college1Token}` },
    })).status, 200);
    assert.ok(capturedNomineeCollegeFilters.some((q) => q.norm.includes('es.college_id = $') && q.params.includes(1)));

    // College 1 cannot nominate/shortlist/approve student 802 (owned by College 2)
    assert.strictEqual((await fetch(`${baseUrl}/api/placement-drives/1/nominate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${college1Token}` },
      body: JSON.stringify({ studentIds: [801, 802] }),
    })).status, 403);

    assert.strictEqual((await fetch(`${baseUrl}/api/placement-drives/1/eligibility/802`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${college1Token}` },
      body: JSON.stringify({ approved: true }),
    })).status, 403);

    assert.strictEqual((await fetch(`${baseUrl}/api/placement-drives/1/shortlist`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${college1Token}` },
      body: JSON.stringify({ studentIds: [802] }),
    })).status, 403);
  } finally {
    pool.query = origQuery;
    pool.connect = origConnect;
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
  }
});
