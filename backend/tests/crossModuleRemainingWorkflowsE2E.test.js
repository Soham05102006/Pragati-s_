import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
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
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_remaining_workflows_secret_12345';

const { pool } = await import('../config/db.js');
const { verifyLocalPgTarget } = await import('../utils/localDbGuard.js');
const authRoutes = (await import('../routes/auth.routes.js')).default;
const studentProjectRoutes = (await import('../routes/studentProject.routes.js')).default;
const studentLiveSessionRoutes = (await import('../src/routes/liveSessionRoutes.js')).default;
const studentAssessmentRoutes = (await import('../routes/studentAssessment.routes.js')).default;
const studentPerformanceRoutes = (await import('../routes/studentPerformance.routes.js')).default;
const collegeAnalyticsDashboardRouter = (await import('../routes/collegeAnalyticsDashboard.routes.js')).default;
const studentRoutes = (await import('../routes/student.routes.js')).default;
const errorMiddleware = (await import('../middleware/errorMiddleware.js')).default;
const { gradeLearningSubmission } = await import('../controllers/mentor.learningSubmissions.controller.js');

const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
const TEST_PW = 'PragatiTest123!';

let server;
let baseUrl;

const created = {
  authIds: [],
  userIds: [],
  collegeIds: [],
  mentorIds: [],
  studentIds: [],
  projectIds: [],
  sessionIds: [],
  assessmentIds: [],
};

let collegeId;
let mentorId;
let mentorUser;
let studentId;
let studentUser;
let collegeToken;
let studentToken;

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
  app.use('/api/student/projects', studentProjectRoutes);
  app.use('/api/student/sessions', studentLiveSessionRoutes);
  app.use('/api/student/assessments', studentAssessmentRoutes);
  app.use('/api/student/performance', studentPerformanceRoutes);
  app.use('/api/analytics', collegeAnalyticsDashboardRouter);
  app.use('/api/students', studentRoutes);
  app.use(errorMiddleware);

  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });

  const colUser = await createAccount({
    email: `rem_col_${suffix}@test.edu`,
    fullName: `Rem College ${suffix}`,
    role: 'college',
  });
  const colRes = await pool.query(
    `INSERT INTO colleges (name, email, location, user_id, status)
     VALUES ($1, $2, 'Bengaluru', $3, 'approved') RETURNING id`,
    [`Rem College ${suffix}`, colUser.email, colUser.authId],
  );
  collegeId = colRes.rows[0].id;
  created.collegeIds.push(collegeId);

  mentorUser = await createAccount({
    email: `rem_mentor_${suffix}@test.edu`,
    fullName: `Rem Mentor ${suffix}`,
    role: 'mentor',
  });
  const mRes = await pool.query(
    `INSERT INTO mentors (user_id, name, email, is_active) VALUES ($1, $2, $3, true) RETURNING id`,
    [mentorUser.userId, mentorUser.fullName, mentorUser.email],
  );
  mentorId = mRes.rows[0].id;
  created.mentorIds.push(mentorId);

  studentUser = await createAccount({
    email: `rem_stu_${suffix}@test.edu`,
    fullName: `Rem Student ${suffix}`,
    role: 'student',
  });
  const sRes = await pool.query(
    `INSERT INTO students (
       user_id, enrollment_no, name, full_name, email, department, course, semester, batch, cgpa, placement_status, college, college_id
     ) VALUES ($1, $2, $3, $3, $4, 'CSE', 'B.Tech', 8, '2026', 8.8, 'Eligible', $5, $6) RETURNING id`,
    [studentUser.userId, `REM_${suffix}`, studentUser.fullName, studentUser.email, `Rem College ${suffix}`, collegeId],
  );
  studentId = sRes.rows[0].id;
  created.studentIds.push(studentId);

  const colLogin = await apiRequest('POST', '/api/auth/login', {
    body: { email: colUser.email, password: TEST_PW },
  });
  assert.equal(colLogin.status, 200);
  collegeToken = colLogin.body.token;

  const stuLogin = await apiRequest('POST', '/api/auth/login', {
    body: { email: studentUser.email, password: TEST_PW },
  });
  assert.equal(stuLogin.status, 200);
  studentToken = stuLogin.body.token;
});

after(async () => {
  try {
    if (server) await new Promise((resolve) => server.close(resolve));
    if (created.assessmentIds.length) {
      await pool.query('DELETE FROM student_assessment_attempts WHERE assessment_id = ANY($1::int[])', [created.assessmentIds]);
      await pool.query('DELETE FROM assessment_questions WHERE assessment_id = ANY($1::int[])', [created.assessmentIds]);
      await pool.query('DELETE FROM assessments WHERE id = ANY($1::int[])', [created.assessmentIds]);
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
    if (created.userIds.length) await pool.query('DELETE FROM notifications WHERE user_id = ANY($1::int[])', [created.userIds]);
    if (created.studentIds.length) await pool.query('DELETE FROM students WHERE id = ANY($1::int[])', [created.studentIds]);
    if (created.mentorIds.length) await pool.query('DELETE FROM mentors WHERE id = ANY($1::int[])', [created.mentorIds]);
    if (created.collegeIds.length) await pool.query('DELETE FROM colleges WHERE id = ANY($1::int[])', [created.collegeIds]);
    if (created.userIds.length) await pool.query('DELETE FROM users WHERE id = ANY($1::int[])', [created.userIds]);
    if (created.authIds.length) await pool.query('DELETE FROM auth_users WHERE id = ANY($1::int[])', [created.authIds]);
  } finally {
    await pool.end().catch(() => {});
  }
});

test('1. Mentor project assignment -> Student submission -> Mentor evaluation -> Student result & performance visibility', async () => {
  const projRes = await pool.query(
    `INSERT INTO student_projects (student_id, title, project_title, mentor_name, status)
     VALUES ($1, $2, $2, $3, 'IN_PROGRESS') RETURNING id`,
    [studentId, `E2E Capstone ${suffix}`, mentorUser.fullName],
  );
  const projectId = projRes.rows[0].id;
  created.projectIds.push(projectId);

  const subRes = await pool.query(
    `INSERT INTO project_submissions (project_id, student_id, github_url, description, status, submitted_at)
     VALUES ($1, $2, 'https://github.com/example/capstone', 'Completed API', 'SUBMITTED', NOW()) RETURNING id`,
    [projectId, studentId],
  );
  const submissionId = subRes.rows[0].id;

  let gradeStatus = null;
  await gradeLearningSubmission(
    {
      user: { id: mentorUser.userId, role: 'mentor' },
      params: { source: 'project', id: String(submissionId) },
      body: { score: 91, feedback: 'Clean architecture and tests' },
    },
    {
      status(code) {
        gradeStatus = code;
        return this;
      },
      json() {
        return this;
      },
    },
  );
  assert.equal(gradeStatus, 200);

  const perfRes = await apiRequest('GET', '/api/student/performance', { token: studentToken });
  assert.equal(perfRes.status, 200);
  assert.equal(perfRes.body.data.activityScores.projects.submitted, true);
  assert.equal(perfRes.body.data.activityScores.projects.avgScore, 91);
});

test('2. Mentor live session scheduling -> Student visibility & attendance reflected in performance', async () => {
  const startAt = new Date(Date.now() - 30 * 60 * 1000).toISOString();
  const sessRes = await pool.query(
    `INSERT INTO live_sessions (title, mentor_id, trainer, date, time, duration, scheduled_at, status, meeting_url)
     VALUES ($1, $2, $3, CURRENT_DATE, '11:00', '60 min', $4, 'Scheduled', 'https://meet.example.com/session') RETURNING id`,
    [`Live Architecture Review ${suffix}`, mentorUser.userId, mentorUser.fullName, startAt],
  );
  const sessionId = sessRes.rows[0].id;
  created.sessionIds.push(sessionId);

  await pool.query(
    `INSERT INTO session_attendance (session_id, student_id, attended, attended_at)
     VALUES ($1, $2, true, NOW())`,
    [sessionId, studentId],
  );

  const sessionsRes = await apiRequest('GET', '/api/student/sessions', { token: studentToken });
  assert.equal(sessionsRes.status, 200);
  const sessions = sessionsRes.body.data || sessionsRes.body.sessions || [];
  assert.ok(sessions.some((s) => Number(s.id ?? s.sessionId) === sessionId));

  const perfRes = await apiRequest('GET', '/api/student/performance', { token: studentToken });
  assert.equal(perfRes.status, 200);
  assert.ok(perfRes.body.data.sessionsAttended >= 1);
  assert.ok(perfRes.body.data.attendancePercent > 0);
});

test('3. Assessment creation -> Student attempt & submission -> Result visibility & College analytics', async () => {
  const assessRes = await pool.query(
    `INSERT INTO assessments (title, type, difficulty, time_limit_minutes, total_marks, passing_percentage, created_by, status)
     VALUES ($1, 'MCQ', 'Medium', 30, 10, 40, $2, 'active') RETURNING id`,
    [`E2E Assessment ${suffix}`, mentorUser.userId],
  );
  const assessmentId = assessRes.rows[0].id;
  created.assessmentIds.push(assessmentId);

  const qRes = await pool.query(
    `INSERT INTO assessment_questions (assessment_id, type, question_text, options, correct_option, marks)
     VALUES ($1, 'mcq', 'What is 2 + 2?', '["3","4","5"]'::jsonb, '1', 10) RETURNING id`,
    [assessmentId],
  );
  const questionId = qRes.rows[0].id;

  const startRes = await apiRequest('POST', `/api/student/assessments/${assessmentId}/start`, {
    token: studentToken,
  });
  assert.ok([200, 201].includes(startRes.status));
  const attemptId = startRes.body.data.attemptId ?? startRes.body.data.id;
  const startedOpts = startRes.body.data.questions?.[0]?.options || [];
  const correctIdx = startedOpts.findIndex((opt) => (typeof opt === 'string' ? opt : opt?.text ?? opt?.label) === '4');

  const submitRes = await apiRequest('POST', `/api/student/assessments/attempts/${attemptId}/submit`, {
    token: studentToken,
    body: {
      answers: [{ questionId, answer: { optionIndex: correctIdx >= 0 ? correctIdx : 1 } }],
    },
  });
  assert.equal(submitRes.status, 200);

  const resultRes = await apiRequest('GET', `/api/student/assessments/attempts/${attemptId}/result`, {
    token: studentToken,
  });
  assert.equal(resultRes.status, 200);
  assert.equal(Number(resultRes.body.data.percentage), 100);

  const perfRes = await apiRequest('GET', '/api/student/performance', { token: studentToken });
  assert.equal(perfRes.status, 200);
  assert.equal(perfRes.body.data.activityScores.quizzes.avgScore, 100);

  const collegeAnalyticsRes = await apiRequest('GET', '/api/analytics/dashboard', { token: collegeToken });
  assert.equal(collegeAnalyticsRes.status, 200);
  assert.equal(collegeAnalyticsRes.body.data.total_students, 1);

  const studentDetailRes = await apiRequest('GET', `/api/students/${studentId}`, { token: collegeToken });
  assert.equal(studentDetailRes.status, 200);
  assert.equal(studentDetailRes.body.data.id, studentId);
});
