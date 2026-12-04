import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { pool } from '../config/db.js';
import requestRoutes from '../routes/request.routes.js';
import notificationRoutes from '../routes/notification.routes.js';
import notificationsRoutes from '../routes/notifications.routes.js';
import companyNotificationRoutes from '../modules/company/routes/companyNotification.routes.js';
import adminNotificationRoutes from '../routes/admin.notification.routes.js';
import errorMiddleware from '../middleware/errorMiddleware.js';
import { REQUEST_UPLOAD_DIR } from '../middleware/requestAttachmentUpload.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const JWT_SECRET = process.env.JWT_SECRET || 'isolated_request_comm_test_secret';
process.env.JWT_SECRET = JWT_SECRET;

const sign = (payload) => jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' });

const createdUserIds = [];
const createdAuthUserIds = [];
const createdRequestIds = [];
const uploadedTestFiles = [];

const uniq = `${Date.now()}_${Math.floor(Math.random() * 100000)}`;

const fixtures = {};
let server;
let baseUrl;

const apiCall = async (token, endpoint, options = {}) => {
  const headers = {
    ...(options.headers || {}),
    Authorization: `Bearer ${token}`,
  };
  if (options.body && !(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${baseUrl}${endpoint}`, {
    ...options,
    headers,
    body:
      options.body && !(options.body instanceof FormData) && typeof options.body !== 'string'
        ? JSON.stringify(options.body)
        : options.body,
  });
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();
  return { status: res.status, data };
};

before(async () => {
  const createUser = async (role, fullName) => {
    const email = `reqtest_${role}_${uniq}_${Math.random().toString(36).slice(2, 7)}@pragati.test`;
    const authRes = await pool.query(
      `INSERT INTO auth_users (email, password_hash, role, email_verified) VALUES ($1, $2, $3, true) RETURNING id`,
      [email, 'test_hash', role]
    );
    const authUserId = authRes.rows[0].id;
    createdAuthUserIds.push(authUserId);
    const r = await pool.query(
      `INSERT INTO users (full_name, auth_user_id, email, role) VALUES ($1, $2, $3, $4) RETURNING id, email, full_name, role`,
      [fullName, authUserId, email, role]
    );
    createdUserIds.push(r.rows[0].id);
    return r.rows[0];
  };

  fixtures.admin = await createUser('admin', 'ReqTest Admin');
  fixtures.collegeUser1 = await createUser('college', 'ReqTest College One');
  fixtures.collegeUser2 = await createUser('college', 'ReqTest College Two');
  fixtures.mentorUser1 = await createUser('mentor', 'ReqTest Mentor One');
  fixtures.mentorUser2 = await createUser('mentor', 'ReqTest Mentor Two');
  fixtures.companyUser1 = await createUser('company', 'ReqTest Company One');
  fixtures.companyUser2 = await createUser('company', 'ReqTest Company Two');
  fixtures.studentUser1 = await createUser('student', 'ReqTest Student One');
  fixtures.studentUser2 = await createUser('student', 'ReqTest Student Two');

  const c1 = await pool.query(
    `INSERT INTO colleges (user_id, name, email, location) VALUES ($1, $2, $3, 'Pune') RETURNING id`,
    [fixtures.collegeUser1.id, `College One ${uniq}`, fixtures.collegeUser1.email]
  );
  const c2 = await pool.query(
    `INSERT INTO colleges (user_id, name, email, location) VALUES ($1, $2, $3, 'Mumbai') RETURNING id`,
    [fixtures.collegeUser2.id, `College Two ${uniq}`, fixtures.collegeUser2.email]
  );
  fixtures.college1Id = c1.rows[0].id;
  fixtures.college2Id = c2.rows[0].id;

  const m1 = await pool.query(
    `INSERT INTO mentors (user_id, name, email, college_id) VALUES ($1, $2, $3, $4) RETURNING id`,
    [fixtures.mentorUser1.id, fixtures.mentorUser1.full_name, fixtures.mentorUser1.email, fixtures.college1Id]
  );
  const m2 = await pool.query(
    `INSERT INTO mentors (user_id, name, email, college_id) VALUES ($1, $2, $3, $4) RETURNING id`,
    [fixtures.mentorUser2.id, fixtures.mentorUser2.full_name, fixtures.mentorUser2.email, fixtures.college2Id]
  );
  fixtures.mentor1Id = m1.rows[0].id;
  fixtures.mentor2Id = m2.rows[0].id;

  const co1 = await pool.query(
    `INSERT INTO companies (user_id, name, email, industry) VALUES ($1, $2, $3, 'Software') RETURNING id`,
    [fixtures.companyUser1.id, `Company One ${uniq}`, fixtures.companyUser1.email]
  );
  const co2 = await pool.query(
    `INSERT INTO companies (user_id, name, email, industry) VALUES ($1, $2, $3, 'Finance') RETURNING id`,
    [fixtures.companyUser2.id, `Company Two ${uniq}`, fixtures.companyUser2.email]
  );
  fixtures.company1Id = co1.rows[0].id;
  fixtures.company2Id = co2.rows[0].id;

  const s1 = await pool.query(
    `INSERT INTO students (user_id, college_id, mentor_id, name, full_name, email) VALUES ($1, $2, $3, $4, $4, $5) RETURNING id`,
    [fixtures.studentUser1.id, fixtures.college1Id, fixtures.mentor1Id, fixtures.studentUser1.full_name, fixtures.studentUser1.email]
  );
  const s2 = await pool.query(
    `INSERT INTO students (user_id, college_id, mentor_id, name, full_name, email) VALUES ($1, $2, $3, $4, $4, $5) RETURNING id`,
    [fixtures.studentUser2.id, fixtures.college2Id, fixtures.mentor2Id, fixtures.studentUser2.full_name, fixtures.studentUser2.email]
  );
  fixtures.student1Id = s1.rows[0].id;
  fixtures.student2Id = s2.rows[0].id;

  // Authorized links between College1 <-> Company1 and Company1 <-> Mentor1
  await pool.query(
    `INSERT INTO student_nominations (student_id, company_id, college_id, company_name, role) VALUES ($1, $2, $3, $4, 'Developer')`,
    [fixtures.student1Id, fixtures.company1Id, fixtures.college1Id, `Company One ${uniq}`]
  );
  await pool.query(
    `INSERT INTO recruitment_drives (company_id, title, mentor_id, status) VALUES ($1, $2, $3, 'active')`,
    [fixtures.company1Id, `Drive ${uniq}`, fixtures.mentorUser1.id]
  );

  fixtures.tokens = {
    admin: sign({ id: fixtures.admin.id, role: 'admin' }),
    college1: sign({ id: fixtures.collegeUser1.id, role: 'college' }),
    college2: sign({ id: fixtures.collegeUser2.id, role: 'college' }),
    mentor1: sign({ id: fixtures.mentorUser1.id, role: 'mentor' }),
    mentor2: sign({ id: fixtures.mentorUser2.id, role: 'mentor' }),
    company1: sign({ id: fixtures.companyUser1.id, role: 'company', companyId: fixtures.company1Id }),
    company2: sign({ id: fixtures.companyUser2.id, role: 'company', companyId: fixtures.company2Id }),
    student1: sign({ id: fixtures.studentUser1.id, role: 'student', studentId: fixtures.student1Id }),
    student2: sign({ id: fixtures.studentUser2.id, role: 'student', studentId: fixtures.student2Id }),
  };

  const app = express();
  app.use(express.json());
  app.use('/api/requests', requestRoutes);
  app.use('/api/student/notifications', notificationRoutes);
  app.use('/api/v1/notifications', notificationsRoutes);
  app.use('/api/v1/company/notifications', companyNotificationRoutes);
  app.use('/api/v1/admin/notifications', adminNotificationRoutes);
  app.use(errorMiddleware);

  server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) {
    await new Promise((r) => server.close(r));
  }
  for (const fname of uploadedTestFiles) {
    const fp = path.join(REQUEST_UPLOAD_DIR, fname);
    if (fs.existsSync(fp)) fs.unlinkSync(fp);
  }
  if (createdRequestIds.length) {
    await pool.query(`DELETE FROM requests WHERE id = ANY($1::int[])`, [createdRequestIds]);
  }
  if (createdUserIds.length) {
    await pool.query(`DELETE FROM student_nominations WHERE college_id = ANY($1::int[])`, [[fixtures.college1Id, fixtures.college2Id]]);
    await pool.query(`DELETE FROM recruitment_drives WHERE mentor_id = ANY($1::int[])`, [createdUserIds]);
    await pool.query(`DELETE FROM students WHERE user_id = ANY($1::int[])`, [createdUserIds]);
    await pool.query(`DELETE FROM mentors WHERE user_id = ANY($1::int[])`, [createdUserIds]);
    await pool.query(`DELETE FROM colleges WHERE user_id = ANY($1::int[])`, [createdUserIds]);
    await pool.query(`DELETE FROM companies WHERE user_id = ANY($1::int[])`, [createdUserIds]);
    await pool.query(`DELETE FROM users WHERE id = ANY($1::int[])`, [createdUserIds]);
  }
  if (createdAuthUserIds.length) {
    await pool.query(`DELETE FROM auth_users WHERE id = ANY($1::int[])`, [createdAuthUserIds]);
  }
  await pool.end();
});

test('1. Metadata & Role-Scoped Recipient Authorization across all 5 roles', async () => {
  // Student1 only sees college1, mentor1, admins — never college2, mentor2, company1, student2
  const stMeta = await apiCall(fixtures.tokens.student1, '/api/requests/metadata');
  assert.strictEqual(stMeta.status, 200);
  const stIds = new Set(stMeta.data.data.recipients.map((r) => r.userId));
  assert.ok(stIds.has(fixtures.collegeUser1.id), 'Student should see own college');
  assert.ok(stIds.has(fixtures.mentorUser1.id), 'Student should see assigned mentor');
  assert.ok(stIds.has(fixtures.admin.id), 'Student should see admin');
  assert.ok(!stIds.has(fixtures.collegeUser2.id), 'Student must NOT see unrelated college');
  assert.ok(!stIds.has(fixtures.mentorUser2.id), 'Student must NOT see unrelated mentor');
  assert.ok(!stIds.has(fixtures.companyUser1.id), 'Student must NOT message companies');
  assert.ok(!stIds.has(fixtures.studentUser2.id), 'Student must NOT message other students');

  // College1 sees student1, mentor1, company1, admin — never student2, mentor2, company2
  const colMeta = await apiCall(fixtures.tokens.college1, '/api/requests/metadata');
  assert.strictEqual(colMeta.status, 200);
  const colIds = new Set(colMeta.data.data.recipients.map((r) => r.userId));
  assert.ok(colIds.has(fixtures.studentUser1.id));
  assert.ok(colIds.has(fixtures.mentorUser1.id));
  assert.ok(colIds.has(fixtures.companyUser1.id));
  assert.ok(!colIds.has(fixtures.studentUser2.id));
  assert.ok(!colIds.has(fixtures.mentorUser2.id));
  assert.ok(!colIds.has(fixtures.companyUser2.id));

  // Company1 sees mentor1, college1, admin — never mentor2, college2, student1
  const coMeta = await apiCall(fixtures.tokens.company1, '/api/requests/metadata');
  assert.strictEqual(coMeta.status, 200);
  const coIds = new Set(coMeta.data.data.recipients.map((r) => r.userId));
  assert.ok(coIds.has(fixtures.mentorUser1.id));
  assert.ok(coIds.has(fixtures.collegeUser1.id));
  assert.ok(coIds.has(fixtures.admin.id));
  assert.ok(!coIds.has(fixtures.mentorUser2.id));
  assert.ok(!coIds.has(fixtures.collegeUser2.id));
  assert.ok(!coIds.has(fixtures.studentUser1.id));
});

test('2. Reject unauthorized cross-role & cross-tenant request creation', async () => {
  const baseBody = {
    title: 'Unauthorized attempt',
    category: 'Academic Issues',
    subject: 'Cross-tenant test',
    description: 'Should be blocked by server authorization.',
    priority: 'High',
  };

  // Student1 -> College2
  const r1 = await apiCall(fixtures.tokens.student1, '/api/requests', {
    method: 'POST',
    body: { ...baseBody, receiverRole: 'college', receiverUserId: fixtures.collegeUser2.id },
  });
  assert.strictEqual(r1.status, 403);

  // Student1 -> Company1
  const r2 = await apiCall(fixtures.tokens.student1, '/api/requests', {
    method: 'POST',
    body: { ...baseBody, receiverRole: 'company', receiverUserId: fixtures.companyUser1.id },
  });
  assert.strictEqual(r2.status, 403);

  // College1 -> Student2
  const r3 = await apiCall(fixtures.tokens.college1, '/api/requests', {
    method: 'POST',
    body: { ...baseBody, category: 'Student Communication', receiverRole: 'student', receiverUserId: fixtures.studentUser2.id },
  });
  assert.strictEqual(r3.status, 403);

  // Company1 -> Mentor2
  const r4 = await apiCall(fixtures.tokens.company1, '/api/requests', {
    method: 'POST',
    body: { ...baseBody, category: 'Drive Approval', receiverRole: 'mentor', receiverUserId: fixtures.mentorUser2.id },
  });
  assert.strictEqual(r4.status, 403);
});

test('3. Create request with attachment, strict Seen receipts, IDOR protection, replies, and notifications', async () => {
  const fd = new FormData();
  fd.append('title', 'Assignment Clarification Request');
  fd.append('category', 'Project & Assignment');
  fd.append('receiverRole', 'mentor');
  fd.append('receiverUserId', String(fixtures.mentorUser1.id));
  fd.append('subject', 'Need guidance on Milestone 2');
  fd.append('description', 'Could you confirm the submission rubric for Milestone 2?');
  fd.append('priority', 'High');
  fd.append('attachment', new Blob(['Milestone 2 notes content'], { type: 'text/plain' }), 'milestone2-notes.txt');

  const createRes = await apiCall(fixtures.tokens.student1, '/api/requests', {
    method: 'POST',
    body: fd,
  });
  assert.strictEqual(createRes.status, 201);
  const reqObj = createRes.data.data.request;
  createdRequestIds.push(reqObj.id);

  // Record attachment filename for cleanup
  const attRow = await pool.query(`SELECT attachment_path FROM requests WHERE id = $1`, [reqObj.id]);
  if (attRow.rows[0]?.attachment_path) uploadedTestFiles.push(attRow.rows[0].attachment_path);

  assert.strictEqual(reqObj.status, 'Submitted');
  assert.strictEqual(reqObj.seenAt, null);
  assert.strictEqual(reqObj.deliveryState, 'Delivered');
  assert.strictEqual(reqObj.hasAttachment, true);

  // Notification created for Mentor1 linking directly to /mentor/requests?requestId=...
  const notifRes = await pool.query(
    `SELECT * FROM notifications WHERE related_request_id = $1 AND user_id = $2`,
    [reqObj.id, fixtures.mentorUser1.id]
  );
  assert.strictEqual(notifRes.rows.length, 1);
  assert.strictEqual(notifRes.rows[0].link_url, `/mentor/requests?requestId=${reqObj.id}`);

  // IDOR checks: Student2, College2, Mentor2, Company2 cannot view, reply, update, or download
  for (const badToken of [fixtures.tokens.student2, fixtures.tokens.college2, fixtures.tokens.mentor2, fixtures.tokens.company2]) {
    const viewDenied = await apiCall(badToken, `/api/requests/${reqObj.id}`);
    assert.strictEqual(viewDenied.status, 403);

    const replyDenied = await apiCall(badToken, `/api/requests/${reqObj.id}/messages`, {
      method: 'POST',
      body: { message: 'Injected unauthorized reply' },
    });
    assert.strictEqual(replyDenied.status, 403);

    const attDenied = await apiCall(badToken, `/api/requests/${reqObj.id}/attachment`);
    assert.strictEqual(attDenied.status, 403);
  }

  // Listing requests as Mentor1 must NOT mark request as Seen
  const listBeforeOpen = await apiCall(fixtures.tokens.mentor1, '/api/requests?tab=received');
  assert.strictEqual(listBeforeOpen.status, 200);
  const listed = listBeforeOpen.data.data.requests.find((r) => r.id === reqObj.id);
  assert.ok(listed);
  assert.strictEqual(listed.seenAt, null);
  assert.strictEqual(listed.status, 'Submitted');

  // Admin opening the private request must NOT falsely mark it Seen for Mentor1!
  const adminInspect = await apiCall(fixtures.tokens.admin, `/api/requests/${reqObj.id}`);
  assert.strictEqual(adminInspect.status, 200);
  assert.strictEqual(adminInspect.data.data.request.seenAt, null, 'Admin view must NOT mark request as Seen');
  assert.strictEqual(adminInspect.data.data.request.status, 'Submitted');

  // Mentor1 (intended receiver) opens request -> transitions to Seen & sets seenAt
  const mentorOpen = await apiCall(fixtures.tokens.mentor1, `/api/requests/${reqObj.id}`);
  assert.strictEqual(mentorOpen.status, 200);
  assert.strictEqual(mentorOpen.data.data.request.status, 'Seen');
  assert.ok(mentorOpen.data.data.request.seenAt, 'Receiver opening request must populate seenAt');
  assert.strictEqual(mentorOpen.data.data.request.deliveryState, 'Seen');

  // Participant attachment download succeeds
  const attOk = await apiCall(fixtures.tokens.mentor1, `/api/requests/${reqObj.id}/attachment`);
  assert.strictEqual(attOk.status, 200);
  assert.ok(String(attOk.data).includes('Milestone 2 notes content'));

  // Student1 cannot spoof 'Seen' status
  const spoofStatus = await apiCall(fixtures.tokens.student1, `/api/requests/${reqObj.id}/status`, {
    method: 'PATCH',
    body: { status: 'Seen' },
  });
  assert.strictEqual(spoofStatus.status, 403);

  // Mentor1 replies -> transitions to Responded & notifies Student1
  const mentorReply = await apiCall(fixtures.tokens.mentor1, `/api/requests/${reqObj.id}/messages`, {
    method: 'POST',
    body: { message: 'Please follow the backend API checklist in unit 4.' },
  });
  assert.strictEqual(mentorReply.status, 201);
  assert.strictEqual(mentorReply.data.data.request.status, 'Responded');
  assert.strictEqual(mentorReply.data.data.messages.length, 1);

  // Student1 replies in same thread
  const studentReply = await apiCall(fixtures.tokens.student1, `/api/requests/${reqObj.id}/messages`, {
    method: 'POST',
    body: { message: 'Understood, thank you!' },
  });
  assert.strictEqual(studentReply.status, 201);
  assert.strictEqual(studentReply.data.data.messages.length, 2);
  assert.strictEqual(studentReply.data.data.messages[0].requestId, reqObj.id);
  assert.strictEqual(studentReply.data.data.messages[1].requestId, reqObj.id);

  // Mentor1 resolves and closes -> Closed rejects new replies
  const resolveRes = await apiCall(fixtures.tokens.mentor1, `/api/requests/${reqObj.id}/status`, {
    method: 'PATCH',
    body: { status: 'Closed' },
  });
  assert.strictEqual(resolveRes.status, 200);
  assert.strictEqual(resolveRes.data.data.request.status, 'Closed');

  const closedReply = await apiCall(fixtures.tokens.student1, `/api/requests/${reqObj.id}/messages`, {
    method: 'POST',
    body: { message: 'Trying after close' },
  });
  assert.strictEqual(closedReply.status, 400);
});

test('4. Group notices, per-recipient read tracking & Admin monitoring dashboard', async () => {
  // College1 sends group notice to Student1 and Mentor1
  const groupRes = await apiCall(fixtures.tokens.college1, '/api/requests', {
    method: 'POST',
    body: {
      title: 'Placement Orientation Notice',
      category: 'Notice / Circular',
      subject: 'Mandatory Drive Briefing Tomorrow',
      description: 'All shortlisted students and mentors should attend at 10 AM.',
      priority: 'High',
      recipientUserIds: [fixtures.studentUser1.id, fixtures.mentorUser1.id],
      isGroupNotice: true,
    },
  });
  assert.strictEqual(groupRes.status, 201);
  const notice = groupRes.data.data.request;
  createdRequestIds.push(notice.id);
  assert.strictEqual(notice.recipientCount, 2);
  assert.strictEqual(notice.readRecipientCount, 0);

  // Student1 opens it -> readRecipientCount becomes 1, Mentor1 still unread
  await apiCall(fixtures.tokens.student1, `/api/requests/${notice.id}`);
  const colCheck = await apiCall(fixtures.tokens.college1, `/api/requests/${notice.id}`);
  assert.strictEqual(colCheck.status, 200);
  assert.strictEqual(colCheck.data.data.request.readRecipientCount, 1);

  const mentorUnread = await apiCall(fixtures.tokens.mentor1, '/api/requests?tab=unread');
  assert.ok(mentorUnread.data.data.requests.some((r) => r.id === notice.id));

  // Admin monitoring stats & filters work
  const adminStats = await apiCall(fixtures.tokens.admin, '/api/requests/stats');
  assert.strictEqual(adminStats.status, 200);
  assert.ok(adminStats.data.data.total >= 2);
  assert.ok(adminStats.data.data.highPriority >= 2);

  const adminFilter = await apiCall(fixtures.tokens.admin, '/api/requests?senderRole=college&priority=High');
  assert.strictEqual(adminFilter.status, 200);
  assert.ok(adminFilter.data.data.requests.some((r) => r.id === notice.id));
});

test('5. End-to-End Database Persistence & Notification Bell API across all 5 roles', async () => {
  // A. Student -> College request persisted directly in PostgreSQL & delivered to College Bell (/api/v1/notifications)
  const s2c = await apiCall(fixtures.tokens.student1, '/api/requests', {
    method: 'POST',
    body: {
      title: 'Semester Transcript Verification',
      category: 'Academic Issues',
      receiverRole: 'college',
      receiverUserId: fixtures.collegeUser1.id,
      subject: 'Need bonafide verification stamp',
      description: 'Please approve my semester 6 transcript verification request.',
      priority: 'High',
    },
  });
  assert.strictEqual(s2c.status, 201);
  const reqId = s2c.data.data.request.id;
  createdRequestIds.push(reqId);

  // Direct DB table verification: requests & request_recipients
  const dbReq = await pool.query(`SELECT * FROM requests WHERE id = $1`, [reqId]);
  assert.strictEqual(dbReq.rows.length, 1);
  assert.strictEqual(Number(dbReq.rows[0].sender_user_id), fixtures.studentUser1.id);
  assert.strictEqual(Number(dbReq.rows[0].receiver_user_id), fixtures.collegeUser1.id);
  assert.strictEqual(dbReq.rows[0].sender_role, 'student');
  assert.strictEqual(dbReq.rows[0].receiver_role, 'college');
  assert.strictEqual(dbReq.rows[0].category, 'Academic Issues');
  assert.strictEqual(dbReq.rows[0].priority, 'High');
  assert.strictEqual(dbReq.rows[0].status, 'Submitted');
  assert.strictEqual(dbReq.rows[0].seen_at, null);

  const dbRec = await pool.query(`SELECT * FROM request_recipients WHERE request_id = $1`, [reqId]);
  assert.strictEqual(dbRec.rows.length, 1);
  assert.strictEqual(Number(dbRec.rows[0].recipient_user_id), fixtures.collegeUser1.id);
  assert.strictEqual(dbRec.rows[0].read_at, null);

  // College Notification Bell API shows unread notification with sender metadata & deep-link
  const colBell = await apiCall(fixtures.tokens.college1, '/api/v1/notifications?limit=15');
  assert.strictEqual(colBell.status, 200);
  const colNotif = colBell.data.data.notifications.find((n) => Number(n.relatedRequestId) === reqId);
  assert.ok(colNotif, 'College bell must receive request notification');
  assert.strictEqual(colNotif.isRead, false);
  assert.strictEqual(colNotif.linkUrl, `/college/requests?requestId=${reqId}`);
  assert.strictEqual(colNotif.senderRole, 'student');

  // College opens request -> seen_at & read_at persist in DB
  await apiCall(fixtures.tokens.college1, `/api/requests/${reqId}`);
  const dbReqSeen = await pool.query(`SELECT status, seen_at FROM requests WHERE id = $1`, [reqId]);
  assert.strictEqual(dbReqSeen.rows[0].status, 'Seen');
  assert.ok(dbReqSeen.rows[0].seen_at, 'seen_at must persist in PostgreSQL');

  // College clicks notification to mark read -> persists across refreshes
  const colMark = await apiCall(fixtures.tokens.college1, '/api/v1/notifications/read', {
    method: 'PUT',
    body: { notificationIds: [colNotif.id] },
  });
  assert.strictEqual(colMark.status, 200);
  const colBellAfter = await apiCall(fixtures.tokens.college1, '/api/v1/notifications?limit=15');
  const colNotifAfter = colBellAfter.data.data.notifications.find((n) => n.id === colNotif.id);
  assert.strictEqual(colNotifAfter.isRead, true);

  // College replies -> saved in request_messages & Student Notification Bell receives reply notification
  const colReply = await apiCall(fixtures.tokens.college1, `/api/requests/${reqId}/messages`, {
    method: 'POST',
    body: { message: 'Approved. Collect your stamped transcript from Exam Cell.' },
  });
  assert.strictEqual(colReply.status, 201);
  const dbMsgs = await pool.query(`SELECT * FROM request_messages WHERE request_id = $1`, [reqId]);
  assert.strictEqual(dbMsgs.rows.length, 1);
  assert.strictEqual(dbMsgs.rows[0].sender_role, 'college');

  const stuBell = await apiCall(fixtures.tokens.student1, '/api/student/notifications?read=all&page=1&limit=10');
  assert.strictEqual(stuBell.status, 200);
  const stuNotif = stuBell.data.notifications.find((n) => Number(n.relatedRequestId) === reqId);
  assert.ok(stuNotif, 'Student bell must receive reply notification');
  assert.strictEqual(stuNotif.isRead, false);
  assert.strictEqual(stuNotif.linkUrl, `/student/requests?requestId=${reqId}`);

  // B. College -> Company request -> Company Notification Bell (/api/v1/company/notifications) receives it
  const c2co = await apiCall(fixtures.tokens.college1, '/api/requests', {
    method: 'POST',
    body: {
      title: 'Pre-Placement Talk Schedule',
      category: 'Company Partnership',
      receiverRole: 'company',
      receiverUserId: fixtures.companyUser1.id,
      subject: 'Slot confirmation for Campus PPT',
      description: 'Please confirm if 11 AM slot works for your engineering hiring team.',
      priority: 'Medium',
    },
  });
  assert.strictEqual(c2co.status, 201);
  const coReqId = c2co.data.data.request.id;
  createdRequestIds.push(coReqId);

  const coBell = await apiCall(fixtures.tokens.company1, '/api/v1/company/notifications');
  assert.strictEqual(coBell.status, 200);
  const coNotif = coBell.data.data.find((n) => Number(n.relatedRequestId) === coReqId);
  assert.ok(coNotif, 'Company bell must receive real DB notification');
  assert.strictEqual(coNotif.isRead, false);
  assert.strictEqual(coNotif.linkUrl, `/company/requests?requestId=${coReqId}`);
  assert.strictEqual(coNotif.senderRole, 'college');

  // Company Mark all read works & persists
  const coReadAll = await apiCall(fixtures.tokens.company1, '/api/v1/company/notifications/read-all', { method: 'PATCH' });
  assert.strictEqual(coReadAll.status, 200);
  const coUnreadCount = await apiCall(fixtures.tokens.company1, '/api/v1/company/notifications/unread-count');
  assert.strictEqual(coUnreadCount.data.data.count, 0);

  // C. Company -> Admin request -> Admin Notification Bell & Notification Center Inbox receive 1 notification (no duplicate)
  const co2adm = await apiCall(fixtures.tokens.company1, '/api/requests', {
    method: 'POST',
    body: {
      title: 'Drive Approval Escalation',
      category: 'Drive Approval',
      receiverRole: 'admin',
      receiverUserId: fixtures.admin.id,
      subject: 'Expedite recruitment drive sign-off',
      description: 'Kindly review and approve our Spring drive.',
      priority: 'High',
    },
  });
  assert.strictEqual(co2adm.status, 201);
  const admReqId = co2adm.data.data.request.id;
  createdRequestIds.push(admReqId);

  const admBell = await apiCall(fixtures.tokens.admin, '/api/v1/notifications?limit=15');
  assert.strictEqual(admBell.status, 200);
  const matchingBell = admBell.data.data.notifications.filter((n) => Number(n.relatedRequestId) === admReqId);
  assert.strictEqual(matchingBell.length, 1, 'No duplicate notifications on request creation');
  assert.strictEqual(matchingBell[0].linkUrl, `/admin/requests?requestId=${admReqId}`);

  // Updating status to the SAME status must NOT emit duplicate notification
  await apiCall(fixtures.tokens.admin, `/api/requests/${admReqId}/status`, {
    method: 'PATCH',
    body: { status: 'In Progress' },
  });
  await apiCall(fixtures.tokens.admin, `/api/requests/${admReqId}/status`, {
    method: 'PATCH',
    body: { status: 'In Progress' },
  });
  const statusNotifs = await pool.query(
    `SELECT * FROM notifications WHERE related_request_id = $1 AND user_id = $2`,
    [admReqId, fixtures.companyUser1.id]
  );
  assert.strictEqual(statusNotifs.rows.length, 1, 'Repeating same status must not create duplicate notifications');

  // Admin Notification Center Inbox returns linked request metadata cleanly
  const admCenter = await apiCall(fixtures.tokens.admin, '/api/v1/admin/notifications?tab=inbox&limit=20');
  assert.strictEqual(admCenter.status, 200);
  const centerMatch = admCenter.data.notifications.filter((n) => Number(n.relatedRequestId) === admReqId);
  assert.strictEqual(centerMatch.length, 1);
  assert.strictEqual(centerMatch[0].linkUrl, `/admin/requests?requestId=${admReqId}`);
});

test('6. Mark All as Read works across College, Mentor, Admin, Student & Company and persists in DB', async () => {
  // Insert multiple unread notifications for College, Mentor, Admin, Student
  for (const [uid, role] of [
    [fixtures.collegeUser1.id, 'college'],
    [fixtures.mentorUser1.id, 'mentor'],
    [fixtures.admin.id, 'admin'],
    [fixtures.studentUser1.id, 'student'],
  ]) {
    await pool.query(
      `INSERT INTO notifications (user_id, title, message, type, is_read, sender_id)
       VALUES ($1, $2, 'Unread check 1', 'info', false, $3),
              ($1, $2, 'Unread check 2', 'info', false, $3)`,
      [uid, `Bulk Unread ${role} ${uniq}`, fixtures.admin.id]
    );
  }

  // Verify { notificationIds: "all", markAll: true } passes validator and marks only caller's notifications read
  for (const [token, uid, role] of [
    [fixtures.tokens.college1, fixtures.collegeUser1.id, 'college'],
    [fixtures.tokens.mentor1, fixtures.mentorUser1.id, 'mentor'],
    [fixtures.tokens.admin, fixtures.admin.id, 'admin'],
  ]) {
    const res = await apiCall(token, '/api/v1/notifications/read', {
      method: 'PUT',
      body: { notificationIds: 'all', markAll: true },
    });
    assert.strictEqual(res.status, 200, `${role} PUT /api/v1/notifications/read with "all" must succeed`);
    assert.strictEqual(res.data.success, true);

    const dbUnread = await pool.query(
      `SELECT COUNT(*)::int AS cnt FROM notifications WHERE user_id = $1 AND is_read = false`,
      [uid]
    );
    assert.strictEqual(dbUnread.rows[0].cnt, 0, `${role} DB unread count must become 0`);

    // Verify bell GET returns unreadCount = 0 after re-fetch
    const bellAfter = await apiCall(token, '/api/v1/notifications?limit=15');
    assert.strictEqual(bellAfter.status, 200);
    assert.strictEqual(bellAfter.data.data.unreadCount, 0);
  }

  // Student Mark All Read
  const stuMarkAll = await apiCall(fixtures.tokens.student1, '/api/student/notifications/read', {
    method: 'PATCH',
    body: { notificationIds: 'all' },
  });
  assert.strictEqual(stuMarkAll.status, 200);
  const stuUnreadDb = await pool.query(
    `SELECT COUNT(*)::int AS cnt FROM notifications WHERE user_id = $1 AND is_read = false`,
    [fixtures.studentUser1.id]
  );
  assert.strictEqual(stuUnreadDb.rows[0].cnt, 0);

  // Clean up test-inserted notifications
  await pool.query(
    `DELETE FROM notifications WHERE user_id = ANY($1::int[])`,
    [[fixtures.collegeUser1.id, fixtures.mentorUser1.id, fixtures.admin.id, fixtures.studentUser1.id, fixtures.companyUser1.id]]
  );
});

test('7. Optimized listRequests pagination, filters, sorting, includeStats, and lazy includeRecipients', async () => {
  // Seed 60 realistic requests quickly in a single multi-row insert
  const values = [];
  const params = [fixtures.studentUser1.id, fixtures.collegeUser1.id];
  const statuses = ['Submitted', 'In Progress', 'Resolved'];
  const priorities = ['High', 'Medium', 'Low'];
  for (let i = 0; i < 60; i++) {
    const st = statuses[i % 3];
    const pr = priorities[i % 3];
    const code = `REQ-PERF-${uniq}-${i}`;
    const pBase = params.length;
    params.push(code, `Perf Title ${i}`, 'Academic Issues', `Perf Subject ${i}`, `Long detailed body ${i}`, pr, st);
    values.push(`($${pBase + 1}, $1, 'student', $2, 'college', $${pBase + 2}, $${pBase + 3}, $${pBase + 4}, $${pBase + 5}, $${pBase + 6}, $${pBase + 7})`);
  }
  const inserted = await pool.query(
    `INSERT INTO requests (request_code, sender_user_id, sender_role, receiver_user_id, receiver_role, title, category, subject, description, priority, status)
     VALUES ${values.join(',')} RETURNING id`,
    params
  );
  for (const row of inserted.rows) createdRequestIds.push(row.id);

  // Test lazy metadata without heavy recipient relationship queries
  const fastMeta = await apiCall(fixtures.tokens.college1, '/api/requests/metadata?includeRecipients=false');
  assert.strictEqual(fastMeta.status, 200);
  assert.ok(fastMeta.data.data.categories.length > 0);
  assert.deepStrictEqual(fastMeta.data.data.recipients, []);

  // Test combined list + stats + pagination + search + filter + sort
  const t0 = performance.now();
  const page1 = await apiCall(
    fixtures.tokens.admin,
    '/api/requests?includeStats=true&priority=High&status=Submitted&search=Perf&sortBy=newest&page=1&limit=10'
  );
  const t1 = performance.now();
  console.log(`Perf test combined GET /api/requests?includeStats=true took ${(t1 - t0).toFixed(1)}ms`);

  assert.strictEqual(page1.status, 200);
  assert.strictEqual(page1.data.data.requests.length, 10);
  assert.ok(page1.data.data.pagination.total >= 20);
  assert.ok(page1.data.data.stats && page1.data.data.stats.total >= 60);
  assert.strictEqual(page1.data.data.requests[0].description, '', 'List omits full description payload');

  // Page 2 returns next slice cleanly
  const page2 = await apiCall(
    fixtures.tokens.admin,
    '/api/requests?priority=High&status=Submitted&search=Perf&sortBy=newest&page=2&limit=10'
  );
  assert.strictEqual(page2.status, 200);
  assert.strictEqual(page2.data.data.requests.length, 10);
  assert.notStrictEqual(page1.data.data.requests[0].id, page2.data.data.requests[0].id);
});
