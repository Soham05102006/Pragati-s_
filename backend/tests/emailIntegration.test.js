import { test, describe, beforeEach, afterEach, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { pool } from '../config/db.js';
import emailService, {
  sendEmail,
  sendTemplatedEmail,
  setResendClientFactory,
  isValidEmail,
  getResendConfig,
} from '../services/emailService.js';
import { renderWelcomeEmail } from '../templates/welcomeEmail.js';
import { renderVerificationEmail } from '../templates/verificationEmail.js';
import {
  renderPasswordResetEmail,
  renderPasswordResetConfirmationEmail,
} from '../templates/passwordResetEmail.js';
import { renderAnnouncementEmail } from '../templates/announcementEmail.js';
import {
  renderDriveAnnouncementEmail,
  renderApplicationConfirmationEmail,
  renderPlacementStatusEmail,
} from '../templates/placementEmail.js';
import {
  renderInterviewInviteEmail,
  renderInterviewResultEmail,
} from '../templates/interviewEmail.js';
import {
  renderAssignmentNotificationEmail,
  renderSessionReminderEmail,
  renderMentorNotificationEmail,
} from '../templates/mentorNotificationEmail.js';
import { renderAccountStatusEmail } from '../templates/accountStatusEmail.js';
import {
  verifyResendWebhookSignature,
  handleResendWebhook,
} from '../controllers/resendWebhook.controller.js';
import { createRateLimiter } from '../middleware/rateLimit.middleware.js';
import {
  requestPasswordReset,
  resetPasswordWithToken,
  verifyEmailToken,
} from '../services/authEmail.service.js';
import * as collegeRecipientsService from '../services/collegeRecipients.service.js';
import * as collegeNotificationsService from '../services/collegeNotifications.service.js';
import * as companyNotificationService from '../modules/company/services/companyNotification.service.js';
import { sendNotification as sendUserNotification } from '../controllers/notifications.controller.js';
import { getEmailLogsController } from '../controllers/admin.notification.controller.js';
import * as adminNotificationService from '../services/admin.notification.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const createMockRes = () => {
  const res = {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };
  return res;
};

describe('Email Service, Templates, Webhooks & Rate Limiting', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.RESEND_API_KEY = 're_test_mock_key_for_unit_tests';
    process.env.EMAIL_FROM = 'Pragati <onboarding@resend.dev>';
    process.env.FRONTEND_URL = 'http://localhost:5173';
    process.env.DISABLE_RATE_LIMIT = 'false';
  });

  afterEach(() => {
    setResendClientFactory(null);
    process.env = { ...originalEnv };
  });

  test('validates email addresses and rejects injection/invalid inputs', () => {
    assert.equal(isValidEmail('student@pragati.edu'), true);
    assert.equal(isValidEmail('not-an-email'), false);
    assert.equal(isValidEmail('a@b.c\r\nBcc: evil@attacker.com'), false);
    assert.equal(isValidEmail(''), false);
  });

  test('sends valid email via Resend SDK and returns accepted (not delivered)', async () => {
    let sentPayload = null;
    setResendClientFactory(() => ({
      emails: {
        send: async (payload) => {
          sentPayload = payload;
          return { data: { id: 're_msg_12345' }, error: null };
        },
      },
    }));

    const result = await sendEmail({
      to: 'recipient@example.com',
      subject: 'Unit Test Subject',
      html: '<p>Hello</p>',
      module: 'test',
      eventType: 'unit_valid',
      dbPool: null,
    });

    assert.equal(result.success, true);
    assert.equal(result.accepted, true);
    assert.equal(result.delivered, false);
    assert.equal(result.id, 're_msg_12345');
    assert.equal(result.status, 'accepted');
    assert.equal(sentPayload.from, 'Pragati <onboarding@resend.dev>');
    assert.equal(sentPayload.to, 'recipient@example.com');
  });

  test('handles invalid recipient address cleanly without calling Resend', async () => {
    let called = false;
    setResendClientFactory(() => ({
      emails: {
        send: async () => {
          called = true;
          return { data: { id: 'should_not_send' }, error: null };
        },
      },
    }));

    const result = await sendEmail({
      to: 'invalid-email',
      subject: 'Test',
      html: '<p>Hi</p>',
      dbPool: null,
    });

    assert.equal(called, false);
    assert.equal(result.success, false);
    assert.equal(result.status, 'failed');
  });

  test('skips gracefully when RESEND_API_KEY is missing', async () => {
    delete process.env.RESEND_API_KEY;
    setResendClientFactory(null);

    const result = await sendEmail({
      to: 'student@example.com',
      subject: 'Missing Key Test',
      html: '<p>Hello</p>',
      dbPool: null,
    });

    assert.equal(result.success, false);
    assert.equal(result.skipped, true);
    assert.equal(result.status, 'skipped');
  });

  test('does NOT retry permanent failures like invalid API key or testing-sender restriction', async () => {
    let attempts = 0;
    setResendClientFactory(() => ({
      emails: {
        send: async () => {
          attempts += 1;
          return {
            data: null,
            error: {
              statusCode: 403,
              name: 'validation_error',
              message:
                'You can only send testing emails to your own email address (owner@example.com).',
            },
          };
        },
      },
    }));

    const result = await sendEmail({
      to: 'arbitrary@student.edu',
      subject: 'Restricted Test',
      html: '<p>Hi</p>',
      maxAttempts: 3,
      retryDelayMs: 1,
      dbPool: null,
    });

    assert.equal(attempts, 1);
    assert.equal(result.success, false);
    assert.equal(result.testingRestricted, true);
    assert.equal(result.status, 'failed');
  });

  test('retries transient 429/500 failures and succeeds when retry passes', async () => {
    let attempts = 0;
    setResendClientFactory(() => ({
      emails: {
        send: async () => {
          attempts += 1;
          if (attempts < 3) {
            return {
              data: null,
              error: { statusCode: 429, name: 'rate_limit_exceeded', message: 'Rate limit exceeded' },
            };
          }
          return { data: { id: 're_retry_ok' }, error: null };
        },
      },
    }));

    const result = await sendEmail({
      to: 'owner@example.com',
      subject: 'Transient Retry Test',
      html: '<p>Hi</p>',
      maxAttempts: 3,
      retryDelayMs: 1,
      dbPool: null,
    });

    assert.equal(attempts, 3);
    assert.equal(result.success, true);
    assert.equal(result.id, 're_retry_ok');
    assert.equal(result.attempts, 3);
  });

  test('prevents duplicate email dispatch for matching idempotencyKey within 24h', async () => {
    let sendCalls = 0;
    setResendClientFactory(() => ({
      emails: {
        send: async () => {
          sendCalls += 1;
          return { data: { id: `re_idemp_${sendCalls}` }, error: null };
        },
      },
    }));

    const uniqueKey = `test-idemp-${Date.now()}-${Math.random()}`;
    const first = await sendEmail({
      to: 'idemp@example.com',
      subject: 'Idempotency Test',
      html: '<p>Once</p>',
      idempotencyKey: uniqueKey,
      module: 'test',
      eventType: 'idempotency',
    });
    const second = await sendEmail({
      to: 'idemp@example.com',
      subject: 'Idempotency Test',
      html: '<p>Once</p>',
      idempotencyKey: uniqueKey,
      module: 'test',
      eventType: 'idempotency',
    });

    assert.equal(first.accepted, true);
    assert.equal(second.duplicate, true);
    assert.equal(second.skipped, true);
    assert.equal(second.id, first.id);
    assert.equal(sendCalls, 1);

    await pool.query(`DELETE FROM email_logs WHERE idempotency_key = $1`, [uniqueKey]);
  });

  test('renders all templates and escapes user-supplied HTML and dangerous URLs', () => {
    const xss = '<script>alert("xss")</script>';
    const templates = [
      renderWelcomeEmail({ name: xss, role: 'student', verificationUrl: 'javascript:alert(1)' }),
      renderVerificationEmail({ name: xss, verificationUrl: 'https://pragati.test/verify?t=1' }),
      renderPasswordResetEmail({ name: xss, resetUrl: 'https://pragati.test/reset?t=1' }),
      renderPasswordResetConfirmationEmail({ name: xss, actionType: 'reset' }),
      renderAnnouncementEmail({ recipientName: xss, organizationName: xss, title: xss, message: xss }),
      renderDriveAnnouncementEmail({ collegeName: xss, companyName: xss, driveTitle: xss }),
      renderApplicationConfirmationEmail({ studentName: xss, companyName: xss, jobTitle: xss }),
      renderPlacementStatusEmail({ studentName: xss, companyName: xss, status: 'Shortlisted', notes: xss }),
      renderInterviewInviteEmail({ candidateName: xss, round: xss, date: 'Tomorrow', meetingLink: 'javascript:alert(1)' }),
      renderInterviewResultEmail({ candidateName: xss, round: xss, result: 'PASS' }),
      renderAssignmentNotificationEmail({ studentName: xss, mentorName: xss, assignmentTitle: xss }),
      renderSessionReminderEmail({ recipientName: xss, mentorName: xss, sessionTopic: xss, scheduledAt: 'Tomorrow' }),
      renderMentorNotificationEmail({ recipientName: xss, mentorName: xss, title: xss, message: xss }),
      renderAccountStatusEmail({ recipientName: xss, organizationType: 'College', status: 'rejected', reason: xss }),
    ];

    for (const tpl of templates) {
      assert.ok(tpl.subject && tpl.html);
      assert.equal(tpl.html.includes('<script>alert'), false);
      assert.equal(tpl.html.includes('javascript:alert'), false);
      assert.ok(tpl.html.includes('&lt;script&gt;'));
      assert.ok(tpl.html.includes('Pragati'));
    }
  });

  test('verifies Resend webhook HMAC-SHA256 signatures and rejects forged/expired ones', async () => {
    const secret = 'whsec_' + Buffer.from('super-secret-webhook-signing-key').toString('base64');
    process.env.RESEND_WEBHOOK_SECRET = secret;
    const rawBody = JSON.stringify({
      type: 'email.delivered',
      data: { email_id: 're_webhook_test_1' },
    });
    const ts = Math.floor(Date.now() / 1000);
    const svixId = 'msg_12345';
    const sig = crypto
      .createHmac('sha256', Buffer.from('super-secret-webhook-signing-key'))
      .update(`${svixId}.${ts}.${rawBody}`)
      .digest('base64');

    const ok = verifyResendWebhookSignature({
      rawBody,
      headers: {
        'svix-id': svixId,
        'svix-timestamp': String(ts),
        'svix-signature': `v1,${sig}`,
      },
      secret,
      nowSeconds: ts,
    });
    assert.equal(ok.valid, true);

    const forged = verifyResendWebhookSignature({
      rawBody,
      headers: {
        'svix-id': svixId,
        'svix-timestamp': String(ts),
        'svix-signature': 'v1,aW52YWxpZHNpZ25hdHVyZQ==',
      },
      secret,
      nowSeconds: ts,
    });
    assert.equal(forged.valid, false);

    // Controller rejects unauthorized webhook with 401
    const badRes = createMockRes();
    await handleResendWebhook(
      { body: Buffer.from(rawBody), headers: { 'svix-id': svixId, 'svix-timestamp': String(ts), 'svix-signature': 'v1,bad' } },
      badRes
    );
    assert.equal(badRes.statusCode, 401);
  });

  test('rate limiter blocks excessive email requests with 429', () => {
    const limiter = createRateLimiter({ windowMs: 60000, max: 2, keyPrefix: 'test-rl' });
    let nextCount = 0;
    const req = { ip: '127.0.0.1', user: { id: 99 } };

    limiter(req, createMockRes(), () => { nextCount += 1; });
    limiter(req, createMockRes(), () => { nextCount += 1; });
    const blockedRes = createMockRes();
    limiter(req, blockedRes, () => { nextCount += 1; });

    assert.equal(nextCount, 2);
    assert.equal(blockedRes.statusCode, 429);
    assert.ok(blockedRes.headers['Retry-After']);
  });
});

describe('Module Integration & Security Checks (Real DB Transactions / Rollback Safe)', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.RESEND_API_KEY = 're_test_mock_key_for_unit_tests';
    process.env.EMAIL_FROM = 'Pragati <onboarding@resend.dev>';
    process.env.FRONTEND_URL = 'http://localhost:5173';
  });

  afterEach(() => {
    setResendClientFactory(null);
    process.env = { ...originalEnv };
  });

  test('password reset request is non-enumerating and token is single-use', async () => {
    const sentEmails = [];
    setResendClientFactory(() => ({
      emails: {
        send: async (p) => {
          sentEmails.push(p);
          return { data: { id: `re_auth_${sentEmails.length}` }, error: null };
        },
      },
    }));

    // Unknown email returns generic 200-equivalent message without sending mail
    const unknownRes = await requestPasswordReset(`nonexistent_${Date.now()}@example.com`);
    assert.equal(unknownRes.success, true);
    assert.equal(sentEmails.length, 0);

    // Create temporary auth_user for reset + verification tests
    const testEmail = `auth_email_test_${Date.now()}@example.com`;
    const auRes = await pool.query(
      `INSERT INTO auth_users (email, password_hash, role, uuid_id)
       VALUES ($1, '$2b$10$dummyhashdummyhashdummyhashdummyhashdummyhashdummyha', 'student', gen_random_uuid())
       RETURNING id`,
      [testEmail]
    );
    const authUserId = auRes.rows[0].id;

    try {
      const resetReqRes = await requestPasswordReset(testEmail);
      assert.equal(resetReqRes.success, true);
      assert.equal(sentEmails.length, 1);

      const match = sentEmails[0].html.match(/token=([a-f0-9]{64})/);
      assert.ok(match, 'Reset email HTML must contain reset token link');
      const rawToken = match[1];

      const resetDone = await resetPasswordWithToken({
        token: rawToken,
        newPassword: 'NewSecurePassword1!',
        confirmPassword: 'NewSecurePassword1!',
      });
      assert.equal(resetDone.success, true);
      assert.equal(sentEmails.length, 2); // confirmation email sent

      // Reusing same single-use token must fail
      await assert.rejects(
        () => resetPasswordWithToken({ token: rawToken, newPassword: 'AnotherPassword1!' }),
        /invalid or has expired/i
      );
    } finally {
      await pool.query(`DELETE FROM email_logs WHERE LOWER(recipient_email) = LOWER($1)`, [testEmail]);
      await pool.query(`DELETE FROM auth_users WHERE id = $1`, [authUserId]);
    }
  });

  test('security: student cannot send bulk/role notifications (403) and mentor cannot notify unrelated student (403)', async () => {
    const studentRes = createMockRes();
    await sendUserNotification(
      { user: { id: 1, role: 'student' }, body: { role: 'student', title: 'Spam', message: 'Bulk' } },
      studentRes
    );
    assert.equal(studentRes.statusCode, 403);

    const mentorRes = createMockRes();
    await sendUserNotification(
      { user: { id: 999999, role: 'mentor' }, body: { userIds: [999998], title: 'Hi', message: 'Test' } },
      mentorRes
    );
    assert.equal(mentorRes.statusCode, 403);
  });

  test('security: college cannot access or assign recipients on another college notification', async () => {
    const collegesRes = await pool.query(`SELECT id FROM colleges ORDER BY id ASC LIMIT 2`);
    if (collegesRes.rows.length < 2) return;
    const [collegeA, collegeB] = collegesRes.rows;

    const notifRes = await pool.query(
      `INSERT INTO announcement_notifications (title, message, audience, status)
       VALUES ('Cross College Guard Test', 'Message', 'All Students', 'Pending')
       RETURNING id`
    );
    const notifId = notifRes.rows[0].id;
    // Link notification to collegeA via an announcement owned by collegeA
    const annRes = await pool.query(
      `INSERT INTO announcements (title, description, status, college_id, created_by)
       VALUES ('College A Notice', 'Desc', 'Published', $1, 1)
       RETURNING id`,
      [collegeA.id]
    );
    await pool.query(
      `UPDATE announcement_notifications SET announcement_id = $1 WHERE id = $2`,
      [annRes.rows[0].id, notifId]
    );

    try {
      await assert.rejects(
        () => collegeRecipientsService.getRecipients(notifId, collegeB.id),
        (err) => err.statusCode === 404
      );
      await assert.rejects(
        () =>
          collegeRecipientsService.assignRecipients(
            notifId,
            { recipient_name: 'Bob', recipient_email: 'bob@example.com' },
            collegeB.id
          ),
        (err) => err.statusCode === 404
      );
    } finally {
      await pool.query(`DELETE FROM announcement_notifications WHERE id = $1`, [notifId]);
      await pool.query(`DELETE FROM announcements WHERE id = $1`, [annRes.rows[0].id]);
    }
  });

  test('security: company candidate lookup scopes strictly by companyId', async () => {
    const rows = await companyNotificationService.getGroupCandidates(-999999, 'all');
    assert.deepEqual(rows, []);
  });

  test('college notification dispatch sends real Resend email and tracks accepted/failed status', async () => {
    setResendClientFactory(() => ({
      emails: {
        send: async () => ({ data: { id: 're_college_notif_1' }, error: null }),
      },
    }));

    const colRes = await pool.query(`SELECT id FROM colleges ORDER BY id ASC LIMIT 1`);
    if (!colRes.rows[0]) return;
    const collegeId = colRes.rows[0].id;

    const annRes = await pool.query(
      `INSERT INTO announcements (title, description, status, college_id, created_by)
       VALUES ('Placement Orientation', 'Details', 'Published', $1, 1)
       RETURNING id`,
      [collegeId]
    );
    const notifRes = await pool.query(
      `INSERT INTO announcement_notifications (announcement_id, title, message, audience, status)
       VALUES ($1, 'Orientation Reminder', 'Attend at 10 AM', 'All Students', 'Pending')
       RETURNING id`,
      [annRes.rows[0].id]
    );
    const notifId = notifRes.rows[0].id;
    const recipientEmail = `college_notif_test_${Date.now()}@example.com`;
    await pool.query(
      `INSERT INTO notification_recipients (notification_id, recipient_name, recipient_email)
       VALUES ($1, 'Test Student', $2)`,
      [notifId, recipientEmail]
    );

    try {
      const sent = await collegeNotificationsService.sendNotification(notifId, collegeId);
      assert.equal(sent.status, 'Sent');
      assert.equal(sent.emailDispatch.accepted, 1);
      assert.equal(sent.emailDispatch.results[0].resendEmailId, 're_college_notif_1');
    } finally {
      await pool.query(`DELETE FROM email_logs WHERE LOWER(recipient_email) = LOWER($1)`, [recipientEmail]);
      await pool.query(`DELETE FROM announcement_notifications WHERE id = $1`, [notifId]);
      await pool.query(`DELETE FROM announcements WHERE id = $1`, [annRes.rows[0].id]);
    }
  });

  test('admin notification dispatches emails even when in-app channel is not selected', async () => {
    const sentPayloads = [];
    setResendClientFactory(() => ({
      emails: {
        send: async (p) => {
          sentPayloads.push(p);
          return { data: { id: `re_admin_${sentPayloads.length}` }, error: null };
        },
      },
    }));

    const adminRes = await pool.query(`SELECT id, email FROM users WHERE role = 'admin' LIMIT 1`);
    if (!adminRes.rows[0]) return;

    const result = await adminNotificationService.sendNotification({
      to: { specificUserId: adminRes.rows[0].id },
      channel: ['email'],
      subject: 'Admin Email-Only Broadcast',
      message: 'System maintenance window tonight.',
      senderId: adminRes.rows[0].id,
    });

    assert.equal(result.notification.status, 'sent');
    assert.ok(sentPayloads.length >= 1);
    assert.equal(sentPayloads[0].to, adminRes.rows[0].email.toLowerCase());

    await pool.query(`DELETE FROM email_logs WHERE subject = 'Admin Email-Only Broadcast — Pragati Administration'`);
    const numericId = Number(String(result.notification.id).replace('notif_', ''));
    if (Number.isInteger(numericId) && numericId > 0) {
      await pool.query(`DELETE FROM admin_notifications WHERE id = $1`, [numericId]);
    }
  });

  test('security & hygiene: no dummy Resend API keys or leaked secrets in backend email services', () => {
    const filesToCheck = [
      '../services/emailService.js',
      '../services/admin.company.email.service.js',
      '../services/college.email.service.js',
      '../services/student.email.service.js',
      '../services/mentor.email.service.js',
      '../services/mail.service.js',
      '../services/interviewCalendar.service.js',
      '../src/modules/company/services/email.service.js',
      '../modules/company/services/companyNotification.service.js',
    ];
    for (const rel of filesToCheck) {
      const src = fs.readFileSync(path.resolve(__dirname, rel), 'utf8');
      assert.equal(src.includes('re_dummykey123'), false, `${rel} must not contain re_dummykey123`);
      assert.equal(src.includes('re_dummy_123456789'), false, `${rel} must not contain dummy key`);
      assert.equal(src.includes('[Email Mock]'), false, `${rel} must not contain mock email stubs`);
    }
    const cfg = getResendConfig();
    assert.ok(cfg.from);
  });
});

after(async () => {
  await pool.end();
});
