import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import bcrypt from 'bcrypt';
import pg from 'pg';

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
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_final_limitations_secret_12345';

const { pool } = await import('../config/db.js');
const { verifyLocalPgTarget } = await import('../utils/localDbGuard.js');
const authRoutes = (await import('../routes/auth.routes.js')).default;
const adminProfileRoutes = (await import('../routes/admin.profile.routes.js')).default;
const adminCollegeService = await import('../services/admin.college.service.js');
const adminCompanyService = await import('../services/company.service.js');
const companyNotificationRoutes = (await import('../modules/company/routes/companyNotification.routes.js')).default;
const notificationsRoutes = (await import('../routes/notifications.routes.js')).default;
const twoFactorService = await import('../services/twoFactor.service.js');
const errorMiddleware = (await import('../middleware/errorMiddleware.js')).default;

const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
const TEST_PW = 'PragatiTest123!';

let server;
let baseUrl;

const created = {
  authIds: [],
  userIds: [],
  collegeIds: [],
  companyIds: [],
  otpKeys: [],
};

let admin1;
let adminToken;
let college1;
let college1User;
let college2;
let college2User;
let company1;
let company1User;
let company2;
let company2User;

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
  app.use('/api/v1/admin/profile', adminProfileRoutes);
  app.use('/api/v1/company/notifications', companyNotificationRoutes);
  app.use('/api/v1/notifications', notificationsRoutes);
  app.use(errorMiddleware);

  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });

  admin1 = await createAccount({
    email: `lim_admin_${suffix}@test.edu`,
    fullName: `Lim Admin ${suffix}`,
    role: 'admin',
  });
  const loginRes = await apiRequest('POST', '/api/auth/login', {
    body: { email: admin1.email, password: TEST_PW },
  });
  assert.equal(loginRes.status, 200);
  adminToken = loginRes.body.token;

  college1User = await createAccount({
    email: `lim_col1_${suffix}@test.edu`,
    fullName: `Lim College 1 ${suffix}`,
    role: 'college',
  });
  const col1Res = await pool.query(
    `INSERT INTO colleges (name, email, location, user_id, status)
     VALUES ($1, $2, 'Bengaluru', $3, 'pending') RETURNING id`,
    [`Lim College 1 ${suffix}`, college1User.email, college1User.authId],
  );
  college1 = col1Res.rows[0].id;
  created.collegeIds.push(college1);

  college2User = await createAccount({
    email: `lim_col2_${suffix}@test.edu`,
    fullName: `Lim College 2 ${suffix}`,
    role: 'college',
  });
  const col2Res = await pool.query(
    `INSERT INTO colleges (name, email, location, user_id, status)
     VALUES ($1, $2, 'Pune', $3, 'pending') RETURNING id`,
    [`Lim College 2 ${suffix}`, college2User.email, college2User.authId],
  );
  college2 = col2Res.rows[0].id;
  created.collegeIds.push(college2);

  company1User = await createAccount({
    email: `lim_comp1_${suffix}@test.com`,
    fullName: `Lim Company 1 ${suffix}`,
    role: 'company',
  });
  const comp1Res = await pool.query(
    `INSERT INTO companies (name, email, industry, location, user_id, status)
     VALUES ($1, $2, 'Software', 'Hyderabad', $3, 'pending') RETURNING id`,
    [`Lim Company 1 ${suffix}`, company1User.email, company1User.userId],
  );
  company1 = comp1Res.rows[0].id;
  created.companyIds.push(company1);

  company2User = await createAccount({
    email: `lim_comp2_${suffix}@test.com`,
    fullName: `Lim Company 2 ${suffix}`,
    role: 'company',
  });
  const comp2Res = await pool.query(
    `INSERT INTO companies (name, email, industry, location, user_id, status)
     VALUES ($1, $2, 'FinTech', 'Mumbai', $3, 'pending') RETURNING id`,
    [`Lim Company 2 ${suffix}`, company2User.email, company2User.userId],
  );
  company2 = comp2Res.rows[0].id;
  created.companyIds.push(company2);
});

after(async () => {
  try {
    if (server) await new Promise((resolve) => server.close(resolve));
    if (created.otpKeys.length) await pool.query('DELETE FROM auth_otp_codes WHERE email = ANY($1::text[])', [created.otpKeys]);
    if (created.userIds.length) await pool.query('DELETE FROM notifications WHERE user_id = ANY($1::int[])', [created.userIds]);
    if (created.collegeIds.length) await pool.query('DELETE FROM colleges WHERE id = ANY($1::int[])', [created.collegeIds]);
    if (created.companyIds.length) await pool.query('DELETE FROM companies WHERE id = ANY($1::int[])', [created.companyIds]);
    if (created.userIds.length) await pool.query('DELETE FROM users WHERE id = ANY($1::int[])', [created.userIds]);
    if (created.authIds.length) await pool.query('DELETE FROM auth_users WHERE id = ANY($1::int[])', [created.authIds]);
  } finally {
    await pool.end().catch(() => {});
  }
});

test('1. Admin email change enforces re-auth, purpose-bound OTP, rate limiting, single-use, and transactional sync', async () => {
  const newEmail = `lim_admin_new_${suffix}@test.edu`;
  const otherEmail = `lim_admin_other_${suffix}@test.edu`;

  // Missing password rejected (400)
  const noPwRes = await apiRequest('PUT', '/api/v1/admin/profile', {
    token: adminToken,
    body: { email: newEmail },
  });
  assert.equal(noPwRes.status, 400);

  // Wrong password on OTP request rejected (401)
  const badPwOtpRes = await apiRequest('POST', '/api/v1/admin/profile/email-otp', {
    token: adminToken,
    body: { newEmail, currentPassword: 'WrongPassword!' },
  });
  assert.equal(badPwOtpRes.status, 401);

  // Login OTP cannot be used for email change
  const loginOtp = await twoFactorService.generateLoginOtp(newEmail);
  created.otpKeys.push(newEmail);
  const crossPurposeRes = await apiRequest('PUT', '/api/v1/admin/profile', {
    token: adminToken,
    body: { email: newEmail, currentPassword: TEST_PW, emailChangeOtp: loginOtp },
  });
  assert.equal(crossPurposeRes.status, 400);

  // Request scoped email-change OTP -> 200; immediate second request -> 429 rate-limited
  const otpReq1 = await apiRequest('POST', '/api/v1/admin/profile/email-otp', {
    token: adminToken,
    body: { newEmail, currentPassword: TEST_PW },
  });
  assert.equal(otpReq1.status, 200);

  const otpReq2 = await apiRequest('POST', '/api/v1/admin/profile/email-otp', {
    token: adminToken,
    body: { newEmail, currentPassword: TEST_PW },
  });
  assert.equal(otpReq2.status, 429);

  // Generate fresh scoped OTP directly to verify exact code binding & single-use
  await pool.query(`DELETE FROM auth_otp_codes WHERE user_id = $1 AND purpose = 'email_change'`, [admin1.userId]);
  const scopedCode = await twoFactorService.generateEmailChangeOtp(admin1.userId, newEmail);
  created.otpKeys.push(`email_change:${admin1.userId}:${newEmail}`);

  // Cannot use scopedCode for a different email
  const wrongTargetRes = await apiRequest('PUT', '/api/v1/admin/profile', {
    token: adminToken,
    body: { email: otherEmail, currentPassword: TEST_PW, emailChangeOtp: scopedCode },
  });
  assert.equal(wrongTargetRes.status, 400);

  // Successful email change -> 200 & both users + auth_users updated
  const successRes = await apiRequest('PUT', '/api/v1/admin/profile', {
    token: adminToken,
    body: { email: newEmail, currentPassword: TEST_PW, emailChangeOtp: scopedCode },
  });
  assert.equal(successRes.status, 200);

  const [uCheck, aCheck] = await Promise.all([
    pool.query('SELECT email FROM users WHERE id = $1', [admin1.userId]),
    pool.query('SELECT email FROM auth_users WHERE id = $1', [admin1.authId]),
  ]);
  assert.equal(uCheck.rows[0].email, newEmail);
  assert.equal(aCheck.rows[0].email, newEmail);

  // Replay of same OTP fails (single-use)
  const replayRes = await apiRequest('PUT', '/api/v1/admin/profile', {
    token: adminToken,
    body: { email: otherEmail, currentPassword: TEST_PW, emailChangeOtp: scopedCode },
  });
  assert.equal(replayRes.status, 400);
});

test('2. All 8 Admin approval/suspension/reinstatement/rejection workflows deliver visible recipient notifications', async () => {
  // College 1: Approve -> Suspend -> Reinstate (via approveCollege)
  await adminCollegeService.approveCollege(college1);
  const col1Login = await apiRequest('POST', '/api/auth/login', {
    body: { email: college1User.email, password: TEST_PW },
  });
  assert.equal(col1Login.status, 200);
  const col1Notifs1 = await apiRequest('GET', '/api/v1/notifications', { token: col1Login.body.token });
  assert.equal(col1Notifs1.status, 200);
  const col1List1 = col1Notifs1.body.data?.notifications || col1Notifs1.body.data || [];
  assert.ok(col1List1.some((n) => n.title.includes('Approved')));

  await adminCollegeService.suspendCollege(college1, 'Policy check');
  // Reinstated via approveCollege
  await adminCollegeService.approveCollege(college1);
  const col1Notifs2 = await apiRequest('GET', '/api/v1/notifications', { token: col1Login.body.token });
  const col1List2 = col1Notifs2.body.data?.notifications || col1Notifs2.body.data || [];
  assert.ok(col1List2.some((n) => n.title.includes('Suspended')));

  // College 2: Reject -> notification persisted in DB for college2User.userId
  await adminCollegeService.rejectCollege(college2, 'Incomplete documents');
  const col2DbNotif = await pool.query(`SELECT title FROM notifications WHERE user_id = $1`, [college2User.userId]);
  assert.ok(col2DbNotif.rows.some((r) => r.title.includes('Rejected')));

  // Company 1: Approve -> Suspend -> Reinstate -> Company Notification API & unread count
  await adminCompanyService.approveCompany(company1, admin1.userId);
  const comp1Login = await apiRequest('POST', '/api/auth/login', {
    body: { email: company1User.email, password: TEST_PW },
  });
  assert.equal(comp1Login.status, 200);
  const comp1Notifs1 = await apiRequest('GET', '/api/v1/company/notifications', { token: comp1Login.body.token });
  assert.equal(comp1Notifs1.status, 200);
  const comp1List1 = comp1Notifs1.body.data || comp1Notifs1.body.notifications || [];
  assert.ok(comp1List1.some((n) => n.title.includes('Approved')));

  const unread1 = await apiRequest('GET', '/api/v1/company/notifications/unread-count', { token: comp1Login.body.token });
  assert.equal(unread1.status, 200);
  assert.ok((unread1.body.data?.count ?? unread1.body.unreadCount ?? 0) >= 1);

  await adminCompanyService.suspendCompany(company1, 'Audit', admin1.userId);
  await adminCompanyService.reinstateCompany(company1, admin1.userId);
  const comp1Notifs2 = await apiRequest('GET', '/api/v1/company/notifications', { token: comp1Login.body.token });
  const comp1List2 = comp1Notifs2.body.data || comp1Notifs2.body.notifications || [];
  assert.ok(comp1List2.some((n) => n.title.includes('Suspended')));
  assert.ok(comp1List2.some((n) => n.title.includes('Reinstated')));

  // Company 2: Reject -> notification persisted in DB for company2User.userId
  await adminCompanyService.rejectCompany(company2, 'Invalid registration', admin1.userId);
  const comp2DbNotif = await pool.query(`SELECT title FROM notifications WHERE user_id = $1`, [company2User.userId]);
  assert.ok(comp2DbNotif.rows.some((r) => r.title.includes('Rejected')));
});

test('3. Least-privilege pragati_app database role can run runtime operations and cannot run DDL', async () => {
  const appPool = new pg.Pool({
    connectionString: 'postgresql://pragati_app:pragati_app_local_pw@127.0.0.1:5001/pragati_interconnect_test',
  });
  try {
    const counts = await appPool.query(
      `SELECT (SELECT COUNT(*)::int FROM users) AS u,
              (SELECT COUNT(*)::int FROM students) AS s,
              (SELECT COUNT(*)::int FROM colleges) AS col,
              (SELECT COUNT(*)::int FROM companies) AS comp,
              (SELECT COUNT(*)::int FROM notifications) AS n`,
    );
    assert.ok(counts.rows[0].u > 0);
    await assert.rejects(
      () => appPool.query('CREATE TABLE should_fail_ddl (id int)'),
      (err) => err.code === '42501',
    );
  } finally {
    await appPool.end();
  }
});
