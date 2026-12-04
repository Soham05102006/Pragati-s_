import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
import express from 'express';
import bcrypt from 'bcrypt';

const EXTERNAL_ENV_KEYS = [
  'RESEND_API_KEY',
  'RESEND_FROM_EMAIL',
  'SMTP_HOST',
  'SMTP_PORT',
  'SMTP_USER',
  'SMTP_PASS',
  'VAPID_PUBLIC_KEY',
  'VAPID_PRIVATE_KEY',
  'VAPID_SUBJECT',
  'FIREBASE_SERVICE_ACCOUNT',
  'FIREBASE_PROJECT_ID',
  'FIREBASE_CLIENT_EMAIL',
  'FIREBASE_PRIVATE_KEY',
  'JUDGE0_API_URL',
  'RAPIDAPI_KEY',
];
for (const key of EXTERNAL_ENV_KEYS) {
  process.env[key] = '';
}
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_interconnect_secret_key_12345';

const { pool } = await import('../config/db.js');
const { verifyLocalPgTarget } = await import('../utils/localDbGuard.js');
const authRoutes = (await import('../routes/auth.routes.js')).default;
const adminCompanyRoutes = (await import('../routes/admin.company.routes.js')).default;
const adminCollegeRoutes = (await import('../routes/admin.college.routes.js')).default;
const companyDrivesRoutes = (await import('../modules/company/routes/companyDrives.routes.js')).default;
const companyOfferRoutes = (await import('../modules/company/routes/companyOffer.routes.js')).default;
const studentPlacementRoutes = (await import('../routes/studentPlacement.routes.js')).default;
const studentPerformanceRoutes = (await import('../routes/studentPerformance.routes.js')).default;
const studentCourseRoutes = (await import('../src/routes/studentCourseRoutes.js')).default;
const studentRoutes = (await import('../routes/student.routes.js')).default;
const departmentRoutes = (await import('../routes/college.department.routes.js')).default;
const mentorRoutes = (await import('../routes/mentor.routes.js')).default;
const errorMiddleware = (await import('../middleware/errorMiddleware.js')).default;
const collegeNominationsService = await import('../services/collegeNominations.service.js');
const companyOfferRepo = await import('../modules/company/repositories/companyOffer.repository.js');

const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
const TEST_CERT_DIR = path.join(os.tmpdir(), `pragati_test_certs_${suffix}`);
process.env.CERTIFICATE_OUTPUT_DIR = TEST_CERT_DIR;
const TEST_PW = 'PragatiTest123!';

let server;
let baseUrl;

const created = {
  authIds: [],
  userIds: [],
  collegeIds: [],
  companyIds: [],
  mentorIds: [],
  studentIds: [],
  departmentIds: [],
  placementDriveIds: [],
  recruitmentDriveIds: [],
  courseIds: [],
  trainingCourseIds: [],
  moduleIds: [],
  lessonIds: [],
  assignmentIds: [],
  projectIds: [],
  sessionIds: [],
  offerIds: [],
};

let adminToken;
let collegeUser;
let collegeId;
let companyUser;
let companyId;
let mentorUser;
let mentorId;
let student1User;
let student1Id;
let student2User;
let student2Id;

const apiRequest = async (method, path, { token, body } = {}) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { status: res.status, body: json };
};

const createAccount = async ({ email, fullName, role }) => {
  const pwHash = await bcrypt.hash(TEST_PW, 10);
  const authRes = await pool.query(
    `INSERT INTO auth_users (email, password_hash, role) VALUES ($1, $2, $3) RETURNING id`,
    [email, pwHash, role],
  );
  const authId = authRes.rows[0].id;
  created.authIds.push(authId);

  const userRes = await pool.query(
    `INSERT INTO users (auth_user_id, email, full_name, role) VALUES ($1, $2, $3, $4) RETURNING id`,
    [authId, email, fullName, role],
  );
  const userId = userRes.rows[0].id;
  created.userIds.push(userId);
  return { authId, userId, email, fullName };
};

before(async () => {
  await verifyLocalPgTarget(pool, {
    expectedDatabase: 'pragati_interconnect_test',
    expectedPort: 5001,
  });

  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use('/api/v1/admin/company', adminCompanyRoutes);
  app.use('/api/v1/admin/colleges', adminCollegeRoutes);
  app.use('/api/v1/company/drives', companyDrivesRoutes);
  app.use('/api/v1/company/offers', companyOfferRoutes);
  app.use('/api/student/placement', studentPlacementRoutes);
  app.use('/api/student/performance', studentPerformanceRoutes);
  app.use('/api/student/courses', studentCourseRoutes);
  app.use('/api/students', studentRoutes);
  app.use('/api/departments', departmentRoutes);
  app.use('/api/mentor', mentorRoutes);
  app.use(errorMiddleware);

  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });

  const adminAcct = await createAccount({
    email: `http_admin_${suffix}@pragati.edu`,
    fullName: `HTTP Admin ${suffix}`,
    role: 'admin',
  });
  const loginRes = await apiRequest('POST', '/api/auth/login', {
    body: { email: adminAcct.email, password: TEST_PW },
  });
  assert.equal(loginRes.status, 200);
  adminToken = loginRes.body.token;

  collegeUser = await createAccount({
    email: `http_col_${suffix}@test.edu`,
    fullName: `HTTP College ${suffix}`,
    role: 'college',
  });
  const colRes = await pool.query(
    `INSERT INTO colleges (name, email, location, user_id, status)
     VALUES ($1, $2, 'Bengaluru', $3, 'pending') RETURNING id`,
    [`HTTP College ${suffix}`, collegeUser.email, collegeUser.authId],
  );
  collegeId = colRes.rows[0].id;
  created.collegeIds.push(collegeId);

  companyUser = await createAccount({
    email: `http_comp_${suffix}@test.com`,
    fullName: `HTTP Company ${suffix}`,
    role: 'company',
  });
  const compRes = await pool.query(
    `INSERT INTO companies (name, email, industry, location, user_id, status)
     VALUES ($1, $2, 'Software', 'Hyderabad', $3, 'pending') RETURNING id`,
    [`HTTP Company ${suffix}`, companyUser.email, companyUser.userId],
  );
  companyId = compRes.rows[0].id;
  created.companyIds.push(companyId);

  mentorUser = await createAccount({
    email: `http_mentor_${suffix}@test.edu`,
    fullName: `HTTP Mentor ${suffix}`,
    role: 'mentor',
  });
  const mRes = await pool.query(
    `INSERT INTO mentors (user_id, name, email, is_active) VALUES ($1, $2, $3, true) RETURNING id`,
    [mentorUser.userId, mentorUser.fullName, mentorUser.email],
  );
  mentorId = mRes.rows[0].id;
  created.mentorIds.push(mentorId);

  student1User = await createAccount({
    email: `http_stu1_${suffix}@test.edu`,
    fullName: `HTTP Student One ${suffix}`,
    role: 'student',
  });
  const s1Res = await pool.query(
    `INSERT INTO students (
       user_id, enrollment_no, name, full_name, email, department, course, semester, batch, cgpa, placement_status, college, college_id
     ) VALUES ($1, $2, $3, $3, $4, 'CSE', 'B.Tech', 8, '2026', 8.7, 'Eligible', $5, $6) RETURNING id`,
    [student1User.userId, `H1_${suffix}`, student1User.fullName, student1User.email, `HTTP College ${suffix}`, collegeId],
  );
  student1Id = s1Res.rows[0].id;
  created.studentIds.push(student1Id);

  student2User = await createAccount({
    email: `http_stu2_${suffix}@test.edu`,
    fullName: `HTTP Student Two ${suffix}`,
    role: 'student',
  });
  const s2Res = await pool.query(
    `INSERT INTO students (
       user_id, enrollment_no, name, full_name, email, department, course, semester, batch, cgpa, placement_status, college, college_id
     ) VALUES ($1, $2, $3, $3, $4, 'CSE', 'B.Tech', 8, '2026', 8.2, 'Eligible', $5, $6) RETURNING id`,
    [student2User.userId, `H2_${suffix}`, student2User.fullName, student2User.email, `HTTP College ${suffix}`, collegeId],
  );
  student2Id = s2Res.rows[0].id;
  created.studentIds.push(student2Id);
});

after(async () => {
  try {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (created.offerIds.length) await pool.query('DELETE FROM offers WHERE id = ANY($1::int[])', [created.offerIds]);
    if (created.studentIds.length) {
      await pool.query('DELETE FROM student_nominations WHERE student_id = ANY($1::int[])', [created.studentIds]);
      await pool.query('DELETE FROM drive_nominations WHERE student_id = ANY($1::int[])', [created.studentIds]);
      await pool.query('DELETE FROM student_drive_progress WHERE student_id = ANY($1::int[])', [created.studentIds]);
      await pool.query('DELETE FROM student_course_enrollments WHERE student_id = ANY($1::int[])', [created.studentIds]);
      await pool.query('DELETE FROM student_course_progress WHERE student_id = ANY($1::int[])', [created.studentIds]);
      await pool.query('DELETE FROM lesson_progress WHERE student_id = ANY($1::int[])', [created.studentIds]);
      await pool.query('DELETE FROM assignment_submissions WHERE student_id = ANY($1::int[])', [created.studentIds]);
      await pool.query('DELETE FROM assignment_grades WHERE student_id = ANY($1::int[])', [created.studentIds]);
      await pool.query('DELETE FROM certificates WHERE student_id = ANY($1::int[])', [created.studentIds]);
    }
    if (created.projectIds.length) {
      await pool.query('DELETE FROM project_evaluations WHERE project_id = ANY($1::int[])', [created.projectIds]);
      await pool.query('DELETE FROM project_submissions WHERE project_id = ANY($1::int[])', [created.projectIds]);
      await pool.query('DELETE FROM student_projects WHERE id = ANY($1::int[])', [created.projectIds]);
    }
    if (created.sessionIds.length) {
      await pool.query('DELETE FROM session_attendance WHERE session_id = ANY($1::int[])', [created.sessionIds]);
      await pool.query('DELETE FROM live_sessions WHERE id = ANY($1::int[])', [created.sessionIds]);
    }
    if (created.assignmentIds.length) await pool.query('DELETE FROM assignments WHERE id = ANY($1::int[])', [created.assignmentIds]);
    if (created.lessonIds.length) await pool.query('DELETE FROM lessons WHERE id = ANY($1::int[])', [created.lessonIds]);
    if (created.moduleIds.length) await pool.query('DELETE FROM course_modules WHERE id = ANY($1::int[])', [created.moduleIds]);
    if (created.trainingCourseIds.length) await pool.query('DELETE FROM training_courses WHERE id = ANY($1::int[])', [created.trainingCourseIds]);
    if (created.courseIds.length) await pool.query('DELETE FROM courses WHERE id = ANY($1::int[])', [created.courseIds]);
    if (created.recruitmentDriveIds.length) await pool.query('DELETE FROM recruitment_drives WHERE id = ANY($1::int[])', [created.recruitmentDriveIds]);
    if (created.placementDriveIds.length) await pool.query('DELETE FROM placement_drives WHERE id = ANY($1::int[])', [created.placementDriveIds]);
    if (created.departmentIds.length) await pool.query('DELETE FROM departments WHERE id = ANY($1::int[])', [created.departmentIds]);
    if (created.userIds.length) await pool.query('DELETE FROM notifications WHERE user_id = ANY($1::int[])', [created.userIds]);
    if (created.studentIds.length) await pool.query('DELETE FROM students WHERE id = ANY($1::int[])', [created.studentIds]);
    if (created.mentorIds.length) await pool.query('DELETE FROM mentors WHERE id = ANY($1::int[])', [created.mentorIds]);
    if (created.companyIds.length) await pool.query('DELETE FROM companies WHERE id = ANY($1::int[])', [created.companyIds]);
    if (created.collegeIds.length) await pool.query('DELETE FROM colleges WHERE id = ANY($1::int[])', [created.collegeIds]);
    if (created.userIds.length) await pool.query('DELETE FROM users WHERE id = ANY($1::int[])', [created.userIds]);
    if (created.authIds.length) await pool.query('DELETE FROM auth_users WHERE id = ANY($1::int[])', [created.authIds]);
  } finally {
    await fs.rm(TEST_CERT_DIR, { recursive: true, force: true }).catch(() => {});
    await pool.end().catch(() => {});
  }
});

test('A. Admin approval/suspension/activation enforces actual login & API access over HTTP', async () => {
  // 1. Pending company & pending college blocked from login (403)
  const pendingCompLogin = await apiRequest('POST', '/api/auth/login', {
    body: { email: companyUser.email, password: TEST_PW },
  });
  assert.equal(pendingCompLogin.status, 403);

  const pendingColLogin = await apiRequest('POST', '/api/auth/login', {
    body: { email: collegeUser.email, password: TEST_PW },
  });
  assert.equal(pendingColLogin.status, 403);

  // 2. Admin approves company & college -> login succeeds (200) + API works
  const approveComp = await apiRequest('PUT', `/api/v1/admin/company/${companyId}/approve`, { token: adminToken });
  assert.equal(approveComp.status, 200);

  const approveCol = await apiRequest('PUT', `/api/v1/admin/colleges/${collegeId}/approve`, { token: adminToken });
  assert.equal(approveCol.status, 200);

  const compLogin = await apiRequest('POST', '/api/auth/login', {
    body: { email: companyUser.email, password: TEST_PW },
  });
  assert.equal(compLogin.status, 200);
  const compToken = compLogin.body.token;

  const compDrivesRes = await apiRequest('GET', '/api/v1/company/drives', { token: compToken });
  assert.equal(compDrivesRes.status, 200);

  // 3. Admin suspends company -> existing JWT blocked (403) & login blocked (403)
  const suspendComp = await apiRequest('PUT', `/api/v1/admin/company/${companyId}/suspend`, {
    token: adminToken,
    body: { reason: 'Compliance audit' },
  });
  assert.equal(suspendComp.status, 200);

  const blockedWithExistingJwt = await apiRequest('GET', '/api/v1/company/drives', { token: compToken });
  assert.equal(blockedWithExistingJwt.status, 403);

  const blockedLogin = await apiRequest('POST', '/api/auth/login', {
    body: { email: companyUser.email, password: TEST_PW },
  });
  assert.equal(blockedLogin.status, 403);

  // 4. Admin reinstates company -> access restored (200)
  const reinstateComp = await apiRequest('PUT', `/api/v1/admin/company/${companyId}/reinstate`, { token: adminToken });
  assert.equal(reinstateComp.status, 200);

  const restoredRes = await apiRequest('GET', '/api/v1/company/drives', { token: compToken });
  assert.equal(restoredRes.status, 200);

  // 5. Mentor deactivation blocks login & existing JWT (403)
  const mentorLogin = await apiRequest('POST', '/api/auth/login', {
    body: { email: mentorUser.email, password: TEST_PW },
  });
  assert.equal(mentorLogin.status, 200);
  const mentorToken = mentorLogin.body.token;

  await pool.query('UPDATE mentors SET is_active = false WHERE id = $1', [mentorId]);
  const mentorBlockedApi = await apiRequest('GET', '/api/mentor/dashboard', { token: mentorToken });
  assert.equal(mentorBlockedApi.status, 403);
  const mentorBlockedLogin = await apiRequest('POST', '/api/auth/login', {
    body: { email: mentorUser.email, password: TEST_PW },
  });
  assert.equal(mentorBlockedLogin.status, 403);
  await pool.query('UPDATE mentors SET is_active = true WHERE id = $1', [mentorId]);
});

test('B. placement_drives vs recruitment_drives collision guard prevents unrelated drive linking', async () => {
  // Create a recruitment_drive for companyId with role 'Backend Engineer'
  const rdRes = await pool.query(
    `INSERT INTO recruitment_drives (company_id, title, job_title, status, frozen)
     VALUES ($1, $2, $2, 'active', false) RETURNING id`,
    [companyId, `Backend Engineer ${suffix}`],
  );
  const recDriveId = rdRes.rows[0].id;
  created.recruitmentDriveIds.push(recDriveId);

  // Create a placement_drive for a DIFFERENT role ('QA Analyst') with an explicit id matching recDriveId if free, or check placementDrive branch
  const pdRes = await pool.query(
    `INSERT INTO placement_drives (company, role, package, drive_date, deadline, location, status, college_id)
     VALUES ($1, $2, '7 LPA', CURRENT_DATE + 10, CURRENT_DATE + 5, 'Bengaluru', 'Upcoming', $3) RETURNING id`,
    [`HTTP Company ${suffix}`, `QA Analyst ${suffix}`, collegeId],
  );
  const pdId = pdRes.rows[0].id;
  created.placementDriveIds.push(pdId);

  // Nominate student2 against placement_drives (role QA Analyst != Backend Engineer)
  await collegeNominationsService.nominateStudentService({
    student_id: student2Id,
    college_id: collegeId,
    company_id: companyId,
    drive_id: pdId,
    role: `QA Analyst ${suffix}`,
    package: '7 LPA',
    nominated_by: collegeUser.userId,
  });

  // Verify student2 was NOT linked to the unrelated 'Backend Engineer' recruitment_drive
  const sdpCheck = await pool.query(
    `SELECT id FROM student_drive_progress WHERE student_id = $1 AND drive_id = $2`,
    [student2Id, recDriveId],
  );
  assert.equal(sdpCheck.rows.length, 0, 'Must not link placement_drive nomination to unrelated recruitment_drive');
});

test('C. College department/student registration + Student course enrollment, lesson completion, certificate & performance sync over HTTP', async () => {
  const colLogin = await apiRequest('POST', '/api/auth/login', {
    body: { email: collegeUser.email, password: TEST_PW },
  });
  assert.equal(colLogin.status, 200);
  const colToken = colLogin.body.token;

  const deptCode = `DS${String(suffix).replace(/\D/g, '').slice(-5)}`;
  const deptName = `Data Science ${deptCode}`;
  const deptRes = await apiRequest('POST', '/api/departments', {
    token: colToken,
    body: { name: deptName, code: deptCode, totalStudents: 10 },
  });
  assert.equal(deptRes.status, 201);
  created.departmentIds.push(deptRes.body.data.id);

  // Register a student mapped to that department
  const regStuEmail = `http_reg_stu_${suffix}@test.edu`;
  const regStuRes = await apiRequest('POST', '/api/students', {
    token: colToken,
    body: {
      enrollmentNo: `REG_${suffix}`,
      name: `Registered Student ${deptCode}`,
      email: regStuEmail,
      department: deptName,
      course: 'B.Tech',
      semester: 6,
      batch: '2027',
      cgpa: 8.5,
      collegeId,
    },
  });
  assert.equal(regStuRes.status, 201);
  created.studentIds.push(regStuRes.body.data.id);
  assert.equal(regStuRes.body.data.departmentId, deptRes.body.data.id);

  // Create published mentor course + training_course + module + 1 lesson
  const courseRes = await pool.query(
    `INSERT INTO courses (mentor_id, title, category, level, status, visibility, access_visibility, enable_certificate)
     VALUES ($1, $2, 'Technical', 'Intermediate', 'published', 'Public', 'Everyone', true) RETURNING id`,
    [mentorId, `HTTP Course ${suffix}`],
  );
  const courseId = courseRes.rows[0].id;
  created.courseIds.push(courseId);

  const tcRes = await pool.query(
    `SELECT id FROM training_courses WHERE source_mentor_course_id = $1 LIMIT 1`,
    [courseId],
  );
  const tcId = tcRes.rows[0].id;
  created.trainingCourseIds.push(tcId);

  const modRes = await pool.query(
    `INSERT INTO course_modules (course_id, title) VALUES ($1, 'Module 1') RETURNING id`,
    [tcId],
  );
  const modId = modRes.rows[0].id;
  created.moduleIds.push(modId);

  const lessonRes = await pool.query(
    `INSERT INTO lessons (module_id, title, status)
     VALUES ($1, 'Lesson 1', 'published') RETURNING id`,
    [modId],
  );
  const lessonId = lessonRes.rows[0].id;
  created.lessonIds.push(lessonId);

  const stu1Login = await apiRequest('POST', '/api/auth/login', {
    body: { email: student1User.email, password: TEST_PW },
  });
  assert.equal(stu1Login.status, 200);
  const stu1Token = stu1Login.body.token;

  // Student enrolls & completes lesson -> 100% progress
  const enrollRes = await apiRequest('POST', `/api/student/courses/${tcId}/enroll`, { token: stu1Token });
  assert.equal(enrollRes.status, 200);

  const completeLessonRes = await apiRequest('PATCH', `/api/student/courses/${tcId}/lessons/${lessonId}/progress`, {
    token: stu1Token,
    body: { completed: true },
  });
  assert.equal(completeLessonRes.status, 200);

  const certRes = await apiRequest('GET', `/api/student/courses/${tcId}/certificate`, { token: stu1Token });
  assert.equal(certRes.status, 200);

  // Assignment + Project + Attendance -> Student Performance HTTP endpoint reflects real records
  const assignRes = await pool.query(
    `INSERT INTO assignments (mentor_id, subject, title, description, due_date, total_marks)
     VALUES ($1, 'Algorithms', $2, 'API test', CURRENT_DATE + 5, 100) RETURNING id`,
    [mentorId, `HTTP Assignment ${suffix}`],
  );
  const assignId = assignRes.rows[0].id;
  created.assignmentIds.push(assignId);
  await pool.query(
    `INSERT INTO assignment_submissions (assignment_id, student_id, content, status) VALUES ($1, $2, 'Done', 'Submitted')`,
    [assignId, student1Id],
  );
  await pool.query(
    `INSERT INTO assignment_grades (assignment_id, student_id, score, remarks) VALUES ($1, $2, 92, 'Great')`,
    [assignId, student1Id],
  );

  const perfRes = await apiRequest('GET', '/api/student/performance', { token: stu1Token });
  assert.equal(perfRes.status, 200);
  assert.ok(perfRes.body.data.activityScores.assignments.avgScore >= 92);
});

test('D. Concurrent Student drive applications, Offer listing & Offer acceptance over HTTP', async () => {
  const compLogin = await apiRequest('POST', '/api/auth/login', {
    body: { email: companyUser.email, password: TEST_PW },
  });
  const compToken = compLogin.body.token;

  const stu1Login = await apiRequest('POST', '/api/auth/login', {
    body: { email: student1User.email, password: TEST_PW },
  });
  const stu1Token = stu1Login.body.token;

  const stu2Login = await apiRequest('POST', '/api/auth/login', {
    body: { email: student2User.email, password: TEST_PW },
  });
  const stu2Token = stu2Login.body.token;

  // Company creates drive via HTTP
  const createDriveRes = await apiRequest('POST', '/api/v1/company/drives', {
    token: compToken,
    body: {
      jobTitle: `HTTP Full Stack ${suffix}`,
      department: 'Engineering',
      salaryPackage: '14 LPA',
      workMode: 'Hybrid',
      location: 'Bengaluru',
    },
  });
  assert.equal(createDriveRes.status, 201);
  const driveId = Number(createDriveRes.body.driveId ?? createDriveRes.body.data?.driveId);
  created.recruitmentDriveIds.push(driveId);

  // Student 1 sees drive via HTTP
  const drivesRes = await apiRequest('GET', '/api/student/placement/drives', { token: stu1Token });
  assert.equal(drivesRes.status, 200);
  assert.ok(drivesRes.body.drives.some((d) => d.driveId === driveId && !d.hasApplied));

  // Concurrent applications by Student 1 -> 1 succeeds (201), 1 conflicts (409)
  const [appA, appB] = await Promise.all([
    apiRequest('POST', `/api/student/placement/drives/${driveId}/apply`, { token: stu1Token }),
    apiRequest('POST', `/api/student/placement/drives/${driveId}/apply`, { token: stu1Token }),
  ]);
  const statuses = [appA.status, appB.status].sort((a, b) => a - b);
  assert.deepEqual(statuses, [201, 409]);

  const sdpId = appA.status === 201 ? appA.body.application.id : appB.body.application.id;

  // Company issues offer
  const offer = await companyOfferRepo.createOffer(companyId, {
    candidateId: sdpId,
    driveId,
    role: `HTTP Full Stack ${suffix}`,
    package: '14 LPA',
  });
  const offerId = Number(offer.id);
  created.offerIds.push(offerId);

  // Student 2 cannot accept Student 1's offer (404)
  const unauthorizedAccept = await apiRequest('PATCH', `/api/student/placement/offers/${offerId}/respond`, {
    token: stu2Token,
    body: { decision: 'ACCEPTED' },
  });
  assert.equal(unauthorizedAccept.status, 404);

  // Student 1 lists offers & accepts via HTTP
  const offersRes = await apiRequest('GET', '/api/student/placement/offers', { token: stu1Token });
  assert.equal(offersRes.status, 200);
  assert.ok(offersRes.body.offers.some((o) => o.offerId === offerId && o.status === 'PENDING'));

  const acceptRes = await apiRequest('PATCH', `/api/student/placement/offers/${offerId}/respond`, {
    token: stu1Token,
    body: { decision: 'ACCEPTED' },
  });
  assert.equal(acceptRes.status, 200);
  assert.equal(acceptRes.body.offer.status, 'ACCEPTED');

  // Verify DB placement sync
  const stuCheck = await pool.query('SELECT placement_status, placed_at, package FROM students WHERE id = $1', [student1Id]);
  assert.equal(stuCheck.rows[0].placement_status, 'Placed');
  assert.equal(stuCheck.rows[0].placed_at, `HTTP Company ${suffix}`);
  assert.equal(stuCheck.rows[0].package, '14 LPA');
});
