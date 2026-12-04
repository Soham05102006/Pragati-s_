import test from 'node:test';
import assert from 'node:assert/strict';

process.env.DISABLE_RATE_LIMIT = 'true';
import express from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { randomUUID } from 'node:crypto';
import { pool } from '../config/db.js';
import authRouter from '../routes/auth.routes.js';
import studentRoutes from '../routes/student.routes.js';
import adminCollegeRoutes from '../routes/admin.college.routes.js';
import adminMentorRoutes from '../routes/admin.mentor.routes.js';
import collegeMentorRoutes from '../routes/college.mentor.routes.js';
import requestRoutes from '../routes/request.routes.js';
import errorMiddleware from '../middleware/errorMiddleware.js';

const app = express();
app.use(express.json());
app.use('/api/auth', authRouter);
app.use('/api/students', studentRoutes);
app.use('/api/v1/admin/colleges', adminCollegeRoutes);
app.use('/api/v1/admin/mentors', adminMentorRoutes);
app.use('/api/college/mentors', collegeMentorRoutes);
app.use('/api/requests', requestRoutes);
app.use(errorMiddleware);

let server;
let baseUrl;
const runId = Date.now();
const createdUserIds = [];
const createdCollegeIds = [];
const createdStudentIds = [];
const createdMentorIds = [];
const createdRequestIds = [];

const makeToken = (user) =>
  jwt.sign(
    { id: user.id, uid: user.id, role: user.role, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: '2h' }
  );

const reqJson = async (method, urlPath, token = null, body = undefined) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text };
  }
  return { status: res.status, data: json };
};

const createTestUser = async (role, tag) => {
  const email = `idtest_${runId}_${tag}@pragati-test.local`;
  const hash = await bcrypt.hash('Test@1234', 10);
  const authRes = await pool.query(
    `INSERT INTO auth_users (email, password_hash, role, uuid_id)
     VALUES ($1, $2, $3, $4) RETURNING id`,
    [email, hash, role, randomUUID()]
  );
  const userRes = await pool.query(
    `INSERT INTO users (full_name, auth_user_id, email, role, username, created_at)
     VALUES ($1, $2, $3, $4, $5, NOW()) RETURNING id, email, role`,
    [`Test ${tag}`, authRes.rows[0].id, email, role, `idtest_${runId}_${tag}`]
  );
  const u = userRes.rows[0];
  createdUserIds.push(u.id);
  u.token = makeToken(u);
  return u;
};

let admin1;
let admin2;
let collegeUserA;
let collegeUserB;
let collegeA;
let collegeB;
let pendingCollege;

test.before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;

  // Clean up any leftovers from interrupted runs
  await pool.query(`DELETE FROM requests WHERE title LIKE 'View Count Test %' OR title LIKE 'Stu to Col %'`);
  await pool.query(`DELETE FROM students WHERE email LIKE 'idtest_%'`);
  await pool.query(`DELETE FROM mentors WHERE email LIKE 'idtest_%'`);
  await pool.query(`DELETE FROM colleges WHERE email LIKE 'idtest_%' OR email LIKE 'pending_%@pragati-test.local'`);
  await pool.query(`DELETE FROM users WHERE email LIKE 'idtest_%'`);
  await pool.query(`DELETE FROM auth_users WHERE email LIKE 'idtest_%'`);

  admin1 = await createTestUser('admin', 'admin1');
  admin2 = await createTestUser('admin', 'admin2');
  collegeUserA = await createTestUser('college', 'colA');
  collegeUserB = await createTestUser('college', 'colB');

  const colARes = await pool.query(
    `INSERT INTO colleges (user_id, name, email, profile_code, status, verified_at)
     VALUES ($1, $2, $3, $4, 'approved', NOW()) RETURNING *`,
    [collegeUserA.id, `College A ${runId}`, collegeUserA.email, `PRG-COLA-${String(runId).slice(-5)}`]
  );
  collegeA = colARes.rows[0];
  createdCollegeIds.push(collegeA.id);

  const colBRes = await pool.query(
    `INSERT INTO colleges (user_id, name, email, profile_code, status, verified_at)
     VALUES ($1, $2, $3, $4, 'approved', NOW()) RETURNING *`,
    [collegeUserB.id, `College B ${runId}`, collegeUserB.email, `PRG-COLB-${String(runId).slice(-5)}`]
  );
  collegeB = colBRes.rows[0];
  createdCollegeIds.push(collegeB.id);

  const pendRes = await pool.query(
    `INSERT INTO colleges (name, email, profile_code, status)
     VALUES ($1, $2, $3, 'pending') RETURNING *`,
    [`Pending College ${runId}`, `pending_${runId}@pragati-test.local`, `PRG-PEND-${String(runId).slice(-5)}`]
  );
  pendingCollege = pendRes.rows[0];
  createdCollegeIds.push(pendingCollege.id);
});

test.after(async () => {
  try {
    if (createdRequestIds.length) {
      await pool.query(`DELETE FROM requests WHERE id = ANY($1::int[])`, [createdRequestIds]);
    }
    if (createdStudentIds.length) {
      await pool.query(`DELETE FROM students WHERE id = ANY($1::int[])`, [createdStudentIds]);
    }
    if (createdMentorIds.length) {
      await pool.query(`DELETE FROM mentors WHERE id = ANY($1::int[])`, [createdMentorIds]);
    }
    if (createdCollegeIds.length) {
      await pool.query(`DELETE FROM colleges WHERE id = ANY($1::int[])`, [createdCollegeIds]);
    }
    const extraUsers = await pool.query(
      `SELECT id FROM users WHERE email LIKE $1`,
      [`idtest_${runId}_%`]
    );
    const allUserIds = [...new Set([...createdUserIds, ...extraUsers.rows.map((r) => r.id)])];
    if (allUserIds.length) {
      await pool.query(`DELETE FROM users WHERE id = ANY($1::int[])`, [allUserIds]);
    }
    await pool.query(`DELETE FROM auth_users WHERE email LIKE $1`, [`idtest_${runId}_%`]);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  }
});

test('1. Admin College ID generation, assignment, uniqueness, and search', async () => {
  const genRes = await reqJson('POST', '/api/v1/admin/colleges/generate-code', admin1.token, {});
  assert.equal(genRes.status, 200);
  assert.ok(genRes.data.profileCode);

  const customCode = `UPTO-TST-${String(runId).slice(-5)}`;
  const assignRes = await reqJson('PATCH', `/api/v1/admin/colleges/${collegeA.id}/college-code`, admin1.token, {
    profileCode: customCode,
  });
  assert.equal(assignRes.status, 200);
  assert.equal(assignRes.data.college.profileCode, customCode);
  collegeA.profile_code = customCode;

  // Duplicate College ID rejected
  const dupRes = await reqJson('PATCH', `/api/v1/admin/colleges/${collegeB.id}/college-code`, admin1.token, {
    profileCode: customCode,
  });
  assert.equal(dupRes.status, 409);

  // Search by College ID returns matching college
  const searchRes = await reqJson('GET', `/api/v1/admin/colleges?search=${encodeURIComponent(customCode)}`, admin1.token);
  assert.equal(searchRes.status, 200);
  assert.ok(searchRes.data.colleges.some((c) => Number(c.id) === Number(collegeA.id)));
});

test('2. College Student creation, cross-college isolation, Student Signup verification & login', async () => {
  const genCode = await reqJson('GET', '/api/students/generate-code', collegeUserA.token);
  assert.equal(genCode.status, 200);
  assert.ok(genCode.data.studentCode);

  const studentEmail = `idtest_${runId}_stu1@pragati-test.local`;
  const stuCode = `STU-${String(runId).slice(-6)}`;
  const createRes = await reqJson('POST', '/api/students', collegeUserA.token, {
    name: 'Aarav Test Student',
    studentCode: stuCode,
    enrollmentNo: stuCode,
    email: studentEmail,
    phone: '9876543210',
    department: 'Computer Science',
    course: 'B.Tech',
    batch: '2026',
    semester: 6,
    cgpa: 8.5,
  });
  assert.equal(createRes.status, 201);
  const stu = createRes.data.data;
  createdStudentIds.push(stu.id);
  assert.equal(stu.studentCode, stuCode);
  assert.equal(stu.registrationStatus, 'Not Registered');

  // Cross-college access forbidden
  const crossRes = await reqJson('GET', `/api/students/${stu.id}`, collegeUserB.token);
  assert.equal(crossRes.status, 403);

  // Disabled student setup
  const disEmail = `idtest_${runId}_studis@pragati-test.local`;
  const disCode = `STUD-${String(runId).slice(-5)}`;
  const disCreate = await reqJson('POST', '/api/students', collegeUserA.token, {
    name: 'Disabled Student',
    studentCode: disCode,
    enrollmentNo: disCode,
    email: disEmail,
    phone: '9876543211',
    registrationStatus: 'Disabled',
  });
  assert.equal(disCreate.status, 201);
  createdStudentIds.push(disCreate.data.data.id);

  // Invalid College ID
  const badCol = await reqJson('POST', '/api/auth/student/register', null, {
    collegeCode: 'NON-EXISTENT-999',
    studentCode: stuCode,
    email: studentEmail,
    password: 'Password@123',
  });
  assert.equal(badCol.status, 404);

  // Pending / inactive college
  const pendCol = await reqJson('POST', '/api/auth/student/register', null, {
    collegeCode: pendingCollege.profile_code,
    studentCode: stuCode,
    email: studentEmail,
    password: 'Password@123',
  });
  assert.equal(pendCol.status, 403);

  // Wrong college (College B doesn't own College A's student)
  const wrongCol = await reqJson('POST', '/api/auth/student/register', null, {
    collegeCode: collegeB.profile_code,
    studentCode: stuCode,
    email: studentEmail,
    password: 'Password@123',
  });
  assert.equal(wrongCol.status, 404);

  // Wrong email
  const wrongEmail = await reqJson('POST', '/api/auth/student/register', null, {
    collegeCode: collegeA.profile_code,
    studentCode: stuCode,
    email: `wrong_${runId}@pragati-test.local`,
    password: 'Password@123',
  });
  assert.equal(wrongEmail.status, 400);

  // Disabled student rejected
  const disSignup = await reqJson('POST', '/api/auth/student/register', null, {
    collegeCode: collegeA.profile_code,
    studentCode: disCode,
    email: disEmail,
    password: 'Password@123',
  });
  assert.equal(disSignup.status, 403);

  // Valid student signup activates existing record
  const validSignup = await reqJson('POST', '/api/auth/student/register', null, {
    collegeCode: collegeA.profile_code,
    studentCode: stuCode,
    email: studentEmail,
    password: 'Password@123',
  });
  assert.equal(validSignup.status, 201);
  assert.equal(validSignup.data.studentId, stu.id);
  createdUserIds.push(validSignup.data.userId);

  // Verify DB status updated & student can log in
  const getStu = await reqJson('GET', `/api/students/${stu.id}`, collegeUserA.token);
  assert.equal(getStu.status, 200);
  assert.equal(getStu.data.data.registrationStatus, 'Account Active');

  const loginRes = await reqJson('POST', '/api/auth/login', null, {
    email: studentEmail,
    password: 'Password@123',
  });
  assert.equal(loginRes.status, 200);
  assert.equal(loginRes.data.role || loginRes.data.user?.role, 'student');

  // Duplicate signup blocked
  const dupSignup = await reqJson('POST', '/api/auth/student/register', null, {
    collegeCode: collegeA.profile_code,
    studentCode: stuCode,
    email: studentEmail,
    password: 'Password@123',
  });
  assert.equal(dupSignup.status, 409);
});

test('3. Mentor creation (College, Admin-College, Admin-Platform) & Unified Mentor Signup', async () => {
  // Scenario A: College-created mentor
  const mColCode = `MNT-CA-${String(runId).slice(-5)}`;
  const mColEmail = `idtest_${runId}_mcol@pragati-test.local`;
  const colCreate = await reqJson('POST', '/api/college/mentors', collegeUserA.token, {
    mentorCode: mColCode,
    name: 'College Mentor A',
    email: mColEmail,
    department: 'CSE',
    designation: 'Professor',
    expertise: ['React', 'Node.js'],
  });
  assert.equal(colCreate.status, 201);
  const mCol = colCreate.data.mentor;
  createdMentorIds.push(mCol.id);
  assert.equal(mCol.creation_source, 'college_admin');
  assert.equal(mCol.association_type, 'college');

  // College B cannot modify College A's mentor
  const crossEdit = await reqJson('PATCH', `/api/college/mentors/${mCol.id}/status`, collegeUserB.token);
  assert.equal(crossEdit.status, 403);

  // Signup Scenario A
  const regA = await reqJson('POST', '/api/auth/mentor/register', null, {
    collegeCode: collegeA.profile_code,
    mentorCode: mColCode,
    email: mColEmail,
    password: 'Password@123',
  });
  assert.equal(regA.status, 201);
  assert.equal(regA.data.user.creationSource, 'college_admin');
  createdUserIds.push(regA.data.user.id);

  // Scenario B: Admin-created college-associated mentor
  const mAdmColCode = `MNT-AC-${String(runId).slice(-5)}`;
  const mAdmColEmail = `idtest_${runId}_madmcol@pragati-test.local`;
  const admColCreate = await reqJson('POST', '/api/v1/admin/mentors', admin1.token, {
    mentorCode: mAdmColCode,
    associationType: 'college',
    collegeId: collegeA.id,
    name: 'Admin College Mentor',
    email: mAdmColEmail,
    department: 'AI/ML',
    designation: 'Visiting Faculty',
    expertise: ['Python'],
  });
  assert.equal(admColCreate.status, 201);
  createdMentorIds.push(admColCreate.data.mentor.id);

  // Missing College ID rejected for college-associated mentor
  const regBMissingCol = await reqJson('POST', '/api/auth/mentor/register', null, {
    mentorCode: mAdmColCode,
    email: mAdmColEmail,
    password: 'Password@123',
  });
  assert.equal(regBMissingCol.status, 400);

  // Valid Scenario B signup
  const regB = await reqJson('POST', '/api/auth/mentor/register', null, {
    collegeCode: collegeA.profile_code,
    mentorCode: mAdmColCode,
    email: mAdmColEmail,
    password: 'Password@123',
  });
  assert.equal(regB.status, 201);
  assert.equal(regB.data.user.associationType, 'college');
  assert.equal(Number(regB.data.user.collegeId), Number(collegeA.id));
  createdUserIds.push(regB.data.user.id);

  // Scenario C: Admin-created platform-level mentor
  const mPltCode = `MNT-PL-${String(runId).slice(-5)}`;
  const mPltEmail = `idtest_${runId}_mplt@pragati-test.local`;
  const pltCreate = await reqJson('POST', '/api/v1/admin/mentors', admin1.token, {
    mentorCode: mPltCode,
    associationType: 'platform',
    name: 'Platform Mentor',
    email: mPltEmail,
    expertise: ['System Design'],
  });
  assert.equal(pltCreate.status, 201);
  createdMentorIds.push(pltCreate.data.mentor.id);

  // Path-switching (supplying College ID for platform-level mentor) rejected
  const spoofSwitch = await reqJson('POST', '/api/auth/mentor/register', null, {
    collegeCode: collegeA.profile_code,
    mentorCode: mPltCode,
    email: mPltEmail,
    password: 'Password@123',
  });
  assert.equal(spoofSwitch.status, 400);

  // Valid Scenario C signup without College ID
  const regC = await reqJson('POST', '/api/auth/mentor/register', null, {
    mentorCode: mPltCode,
    email: mPltEmail,
    password: 'Password@123',
  });
  assert.equal(regC.status, 201);
  assert.equal(regC.data.user.associationType, 'platform');
  assert.equal(regC.data.user.collegeId, null);
  createdUserIds.push(regC.data.user.id);

  // Platform mentor logs in cleanly
  const loginPlt = await reqJson('POST', '/api/auth/login', null, {
    email: mPltEmail,
    password: 'Password@123',
  });
  assert.equal(loginPlt.status, 200);
  assert.equal(loginPlt.data.role || loginPlt.data.user?.role, 'mentor');
});

test('4. Request Views Tracking: unique recipient views, idempotency, multi-admin, and monitoring isolation', async () => {
  // College A sends request to Admin
  const reqRes = await reqJson('POST', '/api/requests', collegeUserA.token, {
    title: `View Count Test ${runId}`,
    category: 'Technical Support',
    receiverRole: 'admin',
    receiverUserId: admin1.id,
    subject: 'Testing View (0) -> View (1) -> View (2)',
    description: 'Testing persistent distinct view tracking.',
    priority: 'High',
  });
  assert.equal(reqRes.status, 201);
  const request = reqRes.data.data?.request || reqRes.data.request || reqRes.data.data;
  createdRequestIds.push(request.id);
  assert.equal(request.viewCount, 0);

  // Sender opening own sent request must NOT increment recipient views
  const senderOpen = await reqJson('GET', `/api/requests/${request.id}`, collegeUserA.token);
  assert.equal(senderOpen.status, 200);
  assert.equal((senderOpen.data.data?.request || senderOpen.data.request).viewCount, 0);

  // Admin 1 opens request -> View (1)
  const a1Open1 = await reqJson('GET', `/api/requests/${request.id}`, admin1.token);
  assert.equal(a1Open1.status, 200);
  assert.equal((a1Open1.data.data?.request || a1Open1.data.request).viewCount, 1);

  // Admin 1 opens request again -> remains View (1)
  const a1Open2 = await reqJson('GET', `/api/requests/${request.id}`, admin1.token);
  assert.equal(a1Open2.status, 200);
  assert.equal((a1Open2.data.data?.request || a1Open2.data.request).viewCount, 1);

  // Admin 2 opens same Admin-directed request -> View (2)
  const a2Open = await reqJson('GET', `/api/requests/${request.id}`, admin2.token);
  assert.equal(a2Open.status, 200);
  assert.equal((a2Open.data.data?.request || a2Open.data.request).viewCount, 2);

  // List endpoint persists viewCount = 2
  const listAdmin = await reqJson('GET', `/api/requests?search=${encodeURIComponent(request.requestCode)}`, admin1.token);
  assert.equal(listAdmin.status, 200);
  const adminReqs = listAdmin.data.data?.requests || listAdmin.data.requests || [];
  const listed = adminReqs.find((r) => Number(r.id) === Number(request.id));
  assert.equal(listed.viewCount, 2);

  // Admin monitoring a College-to-College/Student request must NOT increment viewCount or mark seen
  const stuUser = await createTestUser('student', 'reqstu');
  const sRow = await pool.query(
    `INSERT INTO students (user_id, college_id, college, student_code, enrollment_no, name, email, status, registration_status)
     VALUES ($1, $2, $3, $4, $4, 'Req Student', $5, 'verified', 'Account Active') RETURNING id`,
    [stuUser.id, collegeA.id, collegeA.name, `RSTU-${String(runId).slice(-5)}`, stuUser.email]
  );
  createdStudentIds.push(sRow.rows[0].id);

  const stuToCol = await reqJson('POST', '/api/requests', stuUser.token, {
    title: `Stu to Col ${runId}`,
    category: 'Academic Issue',
    receiverRole: 'college',
    receiverUserId: collegeUserA.id,
    subject: 'Monitoring check',
    description: 'Admin inspection should not mark seen or count as recipient view.',
    priority: 'Medium',
  });
  assert.equal(stuToCol.status, 201);
  const scReq = stuToCol.data.data?.request || stuToCol.data.request || stuToCol.data.data;
  createdRequestIds.push(scReq.id);

  const monOpen = await reqJson('GET', `/api/requests/${scReq.id}`, admin1.token);
  assert.equal(monOpen.status, 200);
  assert.equal((monOpen.data.data?.request || monOpen.data.request).viewCount, 0);
  assert.equal((monOpen.data.data?.request || monOpen.data.request).seenAt, null);

  // Now College A (intended recipient) opens -> viewCount = 1 and seenAt set
  const colOpen = await reqJson('GET', `/api/requests/${scReq.id}`, collegeUserA.token);
  assert.equal(colOpen.status, 200);
  assert.equal((colOpen.data.data?.request || colOpen.data.request).viewCount, 1);
  assert.ok((colOpen.data.data?.request || colOpen.data.request).seenAt);
});

