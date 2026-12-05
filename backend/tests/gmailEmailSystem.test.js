import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import dotenv from 'dotenv';
import { pool } from '../config/db.js';
import {
  buildOAuthAuthUrl,
  disconnectGmail,
  getConnectionStatus,
  getValidAccessToken,
  handleOAuthCallback,
  setGmailOAuthFetch,
} from '../services/gmailOAuth.service.js';
import {
  htmlToPlainText,
  sanitizeEmailHtml,
  sendViaGmailApi,
  setGmailSendFetch,
} from '../services/gmailSend.service.js';
import {
  assistEmailWithGemini,
  listEmailTemplates,
  setGeminiFetch,
  stripPiiForAi,
} from '../services/geminiEmail.service.js';
import {
  deleteDraft,
  getEmailHistoryDetail,
  listDrafts,
  listEmailHistory,
  listScopedRecipients,
  resolveEmailActor,
  retryFailedEmail,
  saveDraft,
  sendEmailCampaign,
} from '../services/emailCampaign.service.js';

dotenv.config();

const TEST_RUN_ID = `test_${Date.now()}`;
const createdIds = {
  authUserIds: [],
  userIds: [],
  companyIds: [],
  studentIds: [],
  driveIds: [],
  progressIds: [],
  emailLogIds: [],
};

async function createTestUser(fullName, email, role) {
  const authRes = await pool.query(
    `INSERT INTO auth_users (email, password_hash, role)
     VALUES ($1, 'hashed_pw', $2)
     RETURNING id`,
    [email, role]
  );
  createdIds.authUserIds.push(authRes.rows[0].id);

  const userRes = await pool.query(
    `INSERT INTO users (full_name, auth_user_id, email, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, full_name AS name, email, role`,
    [fullName, authRes.rows[0].id, email, role]
  );
  createdIds.userIds.push(userRes.rows[0].id);
  return userRes.rows[0];
}

let adminActor;
let companyAActor;
let companyBActor;
let driveAId;
let driveBId;
let studentAEmail;
let studentBEmail;

describe('Gmail API + Gemini AI Email System Integration Tests', () => {
  before(async () => {
    process.env.GOOGLE_CLIENT_ID = 'test-google-client-id';
    process.env.GOOGLE_CLIENT_SECRET = 'test-google-client-secret';
    process.env.GOOGLE_REDIRECT_URI = 'http://localhost:5000/api/v1/email/gmail/callback';
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key-for-email-system';

    // Create Admin user
    const adminUser = await createTestUser(`Admin ${TEST_RUN_ID}`, `admin_${TEST_RUN_ID}@example.com`, 'admin');

    // Create Company A & B users + company rows
    const compUserA = await createTestUser(`CompA ${TEST_RUN_ID}`, `compa_${TEST_RUN_ID}@example.com`, 'company');
    const compUserB = await createTestUser(`CompB ${TEST_RUN_ID}`, `compb_${TEST_RUN_ID}@example.com`, 'company');

    const compARes = await pool.query(
      `INSERT INTO companies (user_id, name, email)
       VALUES ($1, $2, $3)
       RETURNING id`,
      [compUserA.id, `Company A ${TEST_RUN_ID}`, `compa_${TEST_RUN_ID}@example.com`]
    );
    createdIds.companyIds.push(compARes.rows[0].id);

    const compBRes = await pool.query(
      `INSERT INTO companies (user_id, name, email)
       VALUES ($1, $2, $3)
       RETURNING id`,
      [compUserB.id, `Company B ${TEST_RUN_ID}`, `compb_${TEST_RUN_ID}@example.com`]
    );
    createdIds.companyIds.push(compBRes.rows[0].id);

    // Create Drives for Company A & B
    const driveARes = await pool.query(
      `INSERT INTO recruitment_drives (company_id, title, job_title, status)
       VALUES ($1, $2, $2, 'active')
       RETURNING id`,
      [compARes.rows[0].id, `Backend Engineer ${TEST_RUN_ID}`]
    );
    driveAId = driveARes.rows[0].id;
    createdIds.driveIds.push(driveAId);

    const driveBRes = await pool.query(
      `INSERT INTO recruitment_drives (company_id, title, job_title, status)
       VALUES ($1, $2, $2, 'active')
       RETURNING id`,
      [compBRes.rows[0].id, `Product Designer ${TEST_RUN_ID}`]
    );
    driveBId = driveBRes.rows[0].id;
    createdIds.driveIds.push(driveBId);

    // Create Students & associate Student A with Company A, Student B with Company B
    studentAEmail = `studenta_${TEST_RUN_ID}@example.com`;
    studentBEmail = `studentb_${TEST_RUN_ID}@example.com`;

    const stuARes = await pool.query(
      `INSERT INTO students (name, email) VALUES ($1, $2) RETURNING id`,
      [`Student A ${TEST_RUN_ID}`, studentAEmail]
    );
    createdIds.studentIds.push(stuARes.rows[0].id);

    const stuBRes = await pool.query(
      `INSERT INTO students (name, email) VALUES ($1, $2) RETURNING id`,
      [`Student B ${TEST_RUN_ID}`, studentBEmail]
    );
    createdIds.studentIds.push(stuBRes.rows[0].id);

    const progARes = await pool.query(
      `INSERT INTO student_drive_progress (student_id, drive_id, company_id, stage)
       VALUES ($1, $2, $3, 'shortlisted')
       RETURNING id`,
      [stuARes.rows[0].id, driveAId, compARes.rows[0].id]
    );
    createdIds.progressIds.push(progARes.rows[0].id);

    const progBRes = await pool.query(
      `INSERT INTO student_drive_progress (student_id, drive_id, company_id, stage)
       VALUES ($1, $2, $3, 'applied')
       RETURNING id`,
      [stuBRes.rows[0].id, driveBId, compBRes.rows[0].id]
    );
    createdIds.progressIds.push(progBRes.rows[0].id);

    adminActor = await resolveEmailActor(adminUser);
    companyAActor = await resolveEmailActor(compUserA);
    companyBActor = await resolveEmailActor(compUserB);
  });

  after(async () => {
    setGmailOAuthFetch(null);
    setGmailSendFetch(null);
    setGeminiFetch(null);

    if (createdIds.progressIds.length) {
      await pool.query('DELETE FROM student_drive_progress WHERE id = ANY($1::int[])', [createdIds.progressIds]);
    }
    if (createdIds.driveIds.length) {
      await pool.query('DELETE FROM recruitment_drives WHERE id = ANY($1::int[])', [createdIds.driveIds]);
    }
    if (createdIds.studentIds.length) {
      await pool.query('DELETE FROM students WHERE id = ANY($1::int[])', [createdIds.studentIds]);
    }
    if (createdIds.userIds.length) {
      await pool.query('DELETE FROM email_logs WHERE sender_user_id = ANY($1::int[])', [createdIds.userIds]);
      await pool.query('DELETE FROM email_drafts WHERE user_id = ANY($1::int[])', [createdIds.userIds]);
      await pool.query('DELETE FROM email_audit_logs WHERE actor_user_id = ANY($1::int[])', [createdIds.userIds]);
      await pool.query('DELETE FROM gmail_connections WHERE user_id = ANY($1::int[])', [createdIds.userIds]);
    }
    if (createdIds.companyIds.length) {
      await pool.query('DELETE FROM companies WHERE id = ANY($1::int[])', [createdIds.companyIds]);
    }
    if (createdIds.userIds.length) {
      await pool.query('DELETE FROM users WHERE id = ANY($1::int[])', [createdIds.userIds]);
    }
    if (createdIds.authUserIds.length) {
      await pool.query('DELETE FROM auth_users WHERE id = ANY($1::int[])', [createdIds.authUserIds]);
    }
    await pool.end();
  });

  test('HTML sanitization strips scripts and inline event handlers while preserving safe markup', () => {
    const dirty = '<p onclick="alert(1)">Hello <strong>World</strong></p><script>evil()</script><a href="javascript:alert(2)">bad</a>';
    const clean = sanitizeEmailHtml(dirty);
    assert.equal(clean.includes('<script'), false);
    assert.equal(clean.includes('onclick'), false);
    assert.equal(clean.includes('javascript:'), false);
    assert.equal(clean.includes('<strong>World</strong>'), true);
    assert.equal(htmlToPlainText(clean).includes('Hello World'), true);
  });

  test('Gmail OAuth URL, callback storage, token refresh, and invalid_grant revocation work end-to-end', async () => {
    const { authUrl } = buildOAuthAuthUrl(adminActor);
    const state = new URL(authUrl).searchParams.get('state');
    assert.equal(authUrl.includes('accounts.google.com/o/oauth2/v2/auth'), true);
    assert.equal(authUrl.includes('gmail.send'), true);

    setGmailOAuthFetch(async (url) => {
      if (String(url).includes('oauth2.googleapis.com/token')) {
        return new Response(
          JSON.stringify({
            access_token: 'access-tok-1',
            refresh_token: 'refresh-tok-secret-1',
            expires_in: 3600,
            scope: 'https://www.googleapis.com/auth/gmail.send',
          }),
          { status: 200 }
        );
      }
      if (String(url).includes('userinfo')) {
        return new Response(JSON.stringify({ email: `admin_gmail_${TEST_RUN_ID}@gmail.com` }), { status: 200 });
      }
      return new Response('Not Found', { status: 404 });
    });

    const cbResult = await handleOAuthCallback({ code: 'auth-code-123', state });
    assert.equal(cbResult.gmailEmail, `admin_gmail_${TEST_RUN_ID}@gmail.com`);

    const status = await getConnectionStatus(adminActor);
    assert.equal(status.connected, true);
    assert.equal(status.senderEmail, `admin_gmail_${TEST_RUN_ID}@gmail.com`);

    // Force expiry and test refresh
    await pool.query(
      `UPDATE gmail_connections SET token_expiry = NOW() - INTERVAL '5 minutes' WHERE user_id = $1`,
      [adminActor.userId]
    );
    setGmailOAuthFetch(async () =>
      new Response(JSON.stringify({ access_token: 'access-tok-refreshed', expires_in: 3600 }), { status: 200 })
    );
    const refreshed = await getValidAccessToken(adminActor);
    assert.equal(refreshed.accessToken, 'access-tok-refreshed');

    // Test invalid_grant revocation handling
    await pool.query(
      `UPDATE gmail_connections SET token_expiry = NOW() - INTERVAL '5 minutes' WHERE user_id = $1`,
      [adminActor.userId]
    );
    setGmailOAuthFetch(async () =>
      new Response(JSON.stringify({ error: 'invalid_grant' }), { status: 400 })
    );
    await assert.rejects(() => getValidAccessToken(adminActor), /revoked/i);
    const afterRevoke = await getConnectionStatus(adminActor);
    assert.equal(afterRevoke.connected, false);

    // Reconnect for subsequent send tests
    setGmailOAuthFetch(async (url) => {
      if (String(url).includes('oauth2.googleapis.com/token')) {
        return new Response(
          JSON.stringify({
            access_token: 'access-tok-2',
            refresh_token: 'refresh-tok-secret-2',
            expires_in: 3600,
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ email: `admin_gmail_${TEST_RUN_ID}@gmail.com` }), { status: 200 });
    });
    const { authUrl: authUrl2 } = buildOAuthAuthUrl(adminActor);
    const state2 = new URL(authUrl2).searchParams.get('state');
    await handleOAuthCallback({ code: 'auth-code-456', state: state2 });
  });

  test('Admin recipient scoping, bulk send deduplication, 429 retry scheduling, and manual retry work', async () => {
    const recList = await listScopedRecipients(adminActor, { category: 'students', search: TEST_RUN_ID });
    assert.equal(recList.recipients.some((r) => r.email === studentAEmail), true);

    let callCount = 0;
    setGmailSendFetch(async () => {
      callCount++;
      if (callCount === 1) {
        return new Response(JSON.stringify({ error: { message: 'Rate Limit Exceeded' } }), { status: 429 });
      }
      return new Response(JSON.stringify({ id: `gmail-msg-${callCount}`, threadId: `thread-${callCount}` }), {
        status: 200,
      });
    });

    const summary = await sendEmailCampaign({
      actor: adminActor,
      recipients: [
        { email: studentAEmail, name: 'Student A' },
        { email: studentAEmail.toUpperCase(), name: 'Duplicate Student A' }, // duplicate
        { email: studentBEmail, name: 'Student B' },
      ],
      subject: 'Hello {{recipient_name}}',
      bodyHtml: '<p>Welcome {{recipient_name}}</p>',
    });

    assert.equal(summary.processedCount, 2);
    assert.equal(summary.skippedDuplicate, 1);
    assert.equal(summary.retryScheduledCount, 1);
    assert.equal(summary.sentCount, 1);

    const history = await listEmailHistory(adminActor, { campaignId: summary.campaignId });
    assert.equal(history.items.length, 2);
    const retryTarget = history.items.find((i) => i.status === 'retry_scheduled');
    assert.ok(retryTarget);

    // Retry the 429-failed log
    setGmailSendFetch(async () =>
      new Response(JSON.stringify({ id: 'gmail-msg-retried', threadId: 'thread-retried' }), { status: 200 })
    );
    const retried = await retryFailedEmail(adminActor, retryTarget.id);
    assert.equal(retried.status, 'accepted_by_gmail');
    assert.equal(retried.attempts, 2);
    assert.equal(retried.gmail_message_id, 'gmail-msg-retried');
  });

  test('Company role enforces strict candidate/job/history isolation (403 on cross-company access)', async () => {
    // Company A sees Student A, NOT Student B
    const compARecipients = await listScopedRecipients(companyAActor, {});
    assert.equal(compARecipients.recipients.some((r) => r.email === studentAEmail), true);
    assert.equal(compARecipients.recipients.some((r) => r.email === studentBEmail), false);

    // Company A cannot query Company B's drive
    await assert.rejects(
      () => listScopedRecipients(companyAActor, { jobId: driveBId }),
      (err) => err.status === 403
    );

    // Company A cannot email Student B (belongs to Company B)
    await assert.rejects(
      () =>
        sendEmailCampaign({
          actor: companyAActor,
          recipients: [{ email: studentBEmail, name: 'Student B' }],
          subject: 'Unauthorized',
          bodyHtml: '<p>Test</p>',
        }),
      (err) => err.status === 403
    );

    // Connect Gmail for Company A & send to Student A
    setGmailOAuthFetch(async (url) => {
      if (String(url).includes('oauth2.googleapis.com/token')) {
        return new Response(
          JSON.stringify({ access_token: 'compa-access', refresh_token: 'compa-refresh', expires_in: 3600 }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ email: `compa_gmail_${TEST_RUN_ID}@gmail.com` }), { status: 200 });
    });
    const { authUrl: compAuthUrl } = buildOAuthAuthUrl(companyAActor);
    const state = new URL(compAuthUrl).searchParams.get('state');
    await handleOAuthCallback({ code: 'compa-code', state });

    setGmailSendFetch(async () =>
      new Response(JSON.stringify({ id: 'compa-msg-1', threadId: 'compa-thread-1' }), { status: 200 })
    );

    const compSend = await sendEmailCampaign({
      actor: companyAActor,
      recipients: [{ email: studentAEmail, name: 'Student A' }],
      subject: 'Interview Invite',
      bodyHtml: '<p>Please join interview</p>',
      jobId: driveAId,
    });
    assert.equal(compSend.sentCount, 1);

    const compALogId = compSend.results[0].logId;
    // Company B cannot view or retry Company A's email log
    await assert.rejects(
      () => getEmailHistoryDetail(companyBActor, compALogId),
      (err) => err.status === 403
    );
    await assert.rejects(
      () => listEmailHistory(companyBActor, { companyId: companyAActor.companyId }),
      (err) => err.status === 403
    );
  });

  test('Drafts CRUD persists and deletes drafts scoped to the actor', async () => {
    const saved = await saveDraft(adminActor, {
      subject: 'Draft Subject',
      bodyHtml: '<p>Draft body</p>',
      recipients: [{ email: studentAEmail, name: 'Student A' }],
      tone: 'friendly',
    });
    assert.ok(saved.id);

    const list = await listDrafts(adminActor);
    assert.equal(list.some((d) => d.id === saved.id), true);

    const deleted = await deleteDraft(adminActor, saved.id);
    assert.equal(deleted.deleted, true);
  });

  test('Gemini AI assistant strips PII, handles 429 quota gracefully, and returns templates', async () => {
    const templates = listEmailTemplates('company');
    assert.equal(templates.length >= 5, true);

    const stripped = stripPiiForAi('Contact john@example.com or +1 555-234-5678');
    assert.equal(stripped.includes('john@example.com'), false);
    assert.equal(stripped.includes('555-234-5678'), false);

    process.env.GEMINI_API_KEY = 'test-gemini-key';
    setGeminiFetch(async () => new Response('Quota exceeded', { status: 429 }));
    const quotaRes = await assistEmailWithGemini({
      action: 'generate',
      prompt: 'Invite shortlisted students',
      actorRole: 'company',
    });
    assert.equal(quotaRes.fallback, true);
    assert.equal(quotaRes.quotaExceeded, true);
    assert.ok(quotaRes.bodyHtml);

    setGeminiFetch(async () =>
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      subject: 'Shortlisted for Technical Interview',
                      bodyHtml: '<p>Dear {{recipient_name}}, congratulations!</p>',
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200 }
      )
    );
    const aiRes = await assistEmailWithGemini({
      action: 'generate',
      prompt: 'Invite shortlisted students',
      actorRole: 'company',
    });
    assert.equal(aiRes.aiUsed, true);
    assert.equal(aiRes.fallback, false);
    assert.equal(aiRes.subject, 'Shortlisted for Technical Interview');

    delete process.env.GEMINI_API_KEY;
    await disconnectGmail(adminActor);
  });
});
