import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import jwt from 'jsonwebtoken';
import express from 'express';
import http from 'node:http';
import { pool } from '../config/db.js';
import {
  authorizePlacementDriveCreate,
  authorizePlacementDriveAccess,
} from '../utils/placementDriveOwnership.js';
import * as companyInterviewService from '../modules/company/services/companyInterview.service.js';
import * as studentInterviewService from '../services/studentInterview.service.js';
import * as companyOfferRepository from '../modules/company/repositories/companyOffer.repository.js';
import { gradeLearningSubmission } from '../controllers/mentor.learningSubmissions.controller.js';
import { sendNotification as sendUserNotification } from '../controllers/notifications.controller.js';
import { getCertificate } from '../controllers/certificates.controller.js';
import TrainingController from '../controllers/trainingController.js';
import collegeJobsRoutes from '../routes/college.jobs.routes.js';
import trainingRoutes from '../routes/trainingRoutes.js';
import * as collegeNotificationsController from '../controllers/collegeNotifications.controller.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const JWT_SECRET = process.env.JWT_SECRET || 'your_jwt_secret';

const withMockPool = async (handler, fn) => {
  const origQuery = pool.query.bind(pool);
  const origConnect = pool.connect.bind(pool);
  pool.query = handler;
  pool.connect = async () => ({
    query: handler,
    release: () => {},
  });
  try {
    return await fn();
  } finally {
    pool.query = origQuery;
    pool.connect = origConnect;
  }
};

const createMockRes = () => {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
};

const withExpressServer = async (mountPath, router, fn) => {
  const app = express();
  app.use(express.json());
  app.use(mountPath, router);
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    return await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
};

test('Phase 3 Security: placementDriveOwnership binds college_id on create and isolates cross-college/legacy writes while keeping tenant_nomination read', async () => {
  let driveRow = { id: 44, company: 'Alpha Corp', college_id: 10, role: 'SDE' };

  await withMockPool(async (sql) => {
    const text = String(sql);
    if (text.includes('FROM colleges') && text.includes("u.role = 'college'")) {
      return { rows: [{ id: 10 }] };
    }
    if (text.includes('FROM placement_drives pd')) {
      return { rows: [driveRow] };
    }
    return { rows: [] };
  }, async () => {
    const createReq = {
      user: { id: 100, userId: 100, role: 'college' },
      body: { company: 'Alpha Corp', role: 'SDE', college_id: 999 },
    };
    const createdAccess = await authorizePlacementDriveCreate(createReq);
    assert.strictEqual(createdAccess.collegeId, 10);
    assert.strictEqual(createReq.body.college_id, 10);

    const readReq = { user: { id: 100, userId: 100, role: 'college' }, body: {} };

    // Owning college can write
    const ownWrite = await authorizePlacementDriveAccess(readReq, 44);
    assert.strictEqual(ownWrite.collegeId, 10);

    // Other college drive -> 403 in write mode, 200 in tenant_nomination mode
    driveRow = { id: 45, company: 'Beta Corp', college_id: 22, role: 'Analyst' };
    await assert.rejects(
      authorizePlacementDriveAccess(readReq, 45),
      (err) => err.statusCode === 403
    );
    const nomAccess = await authorizePlacementDriveAccess(readReq, 45, {
      mode: 'tenant_nomination',
    });
    assert.strictEqual(nomAccess.collegeId, 10);

    // Legacy / company-owned drive (college_id = null) -> 403 in write mode
    driveRow = { id: 46, company: 'Gamma Corp', college_id: null, role: 'SRE' };
    await assert.rejects(
      authorizePlacementDriveAccess(readReq, 46),
      (err) => err.statusCode === 403
    );
  });
});

test('Phase 3 Interconnectivity: company scheduleInterview & updateResult persist student_id/drive_id/title and in-app notifications', async () => {
  const queries = [];
  await withMockPool(async (sql, params = []) => {
    const text = String(sql);
    queries.push({ text, params });
    if (text.includes('UPDATE interviews i')) {
      return {
        rows: [
          {
            id: 301,
            application_id: 71,
            interview_type: 'Technical Round',
            result: 'PASS',
          },
        ],
      };
    }
    if (text.includes('FROM student_drive_progress sdp')) {
      return {
        rows: [
          {
            id: 71,
            student_id: 501,
            drive_id: 88,
            drive_title: 'Cloud Graduate Drive',
            student_user_id: 901,
            user_id: 901,
            email: null,
            full_name: 'Riya Sharma',
          },
        ],
      };
    }
    if (text.includes('INSERT INTO interviews')) {
      return {
        rows: [
          {
            id: 301,
            application_id: params[0],
            student_id: params[1],
            drive_id: params[2],
            title: params[3],
            interview_type: params[5],
          },
        ],
      };
    }
    if (text.includes('FROM students s') && text.includes('u.id = ANY')) {
      return { rows: [{ userId: 901, studentId: 501, studentName: 'Riya Sharma', studentEmail: 'riya@test.edu' }] };
    }
    if (text.includes('FROM students')) {
      return { rows: [{ id: 501, student_id: 501, user_id: 901 }] };
    }
    return { rows: [] };
  }, async () => {
    const scheduled = await companyInterviewService.scheduleInterview(12, {
      candidateId: 71,
      round: 'Technical Round',
      date: '2026-12-10',
      time: '10:30:00',
    });

    assert.strictEqual(scheduled.student_id, 501);
    assert.strictEqual(scheduled.drive_id, 88);
    assert.match(scheduled.title, /Technical Round - Cloud Graduate Drive/);

    const notifInsert = queries.find((q) => q.text.includes('INSERT INTO notifications'));
    assert.ok(notifInsert, 'Expected persisted student notification when scheduling interview');
    assert.strictEqual(notifInsert.params[0], 901);

    await companyInterviewService.updateResult(301, 12, 'PASS', 'present');
    assert.ok(
      queries.some((q) => q.text.includes("SET stage = 'Selected', current_stage = 'selection'")),
      'Expected student_drive_progress stage sync on PASS result'
    );
    assert.ok(
      queries.some((q) => q.text.includes('INSERT INTO notifications') && String(q.params[3]).includes('interview_result')),
      'Expected in-app notification on interview outcome publication'
    );

    // Confirm studentInterview lookup matches application-linked fallback
    await studentInterviewService.listInterviews({ id: 901, studentId: 501, role: 'student' });
    assert.ok(
      queries.some((q) => q.text.includes('COALESCE(i.student_id, sdp.student_id)')),
      'Expected studentInterview query to match COALESCE(i.student_id, sdp.student_id)'
    );
  });
});

test('Phase 3 Interconnectivity: accepted company offer syncs students.placement_status and notifies student', async () => {
  const queries = [];
  await withMockPool(async (sql, params = []) => {
    const text = String(sql);
    queries.push({ text, params });
    if (text.includes('UPDATE offers')) {
      return {
        rows: [
          {
            id: 55,
            student_id: 501,
            drive_id: 88,
            job_title: 'Backend Engineer',
            package: '18 LPA',
            offer_status: 'ACCEPTED',
          },
        ],
      };
    }
    if (text.includes('SELECT s.user_id, c.name AS company_name')) {
      return { rows: [{ user_id: 901, company_name: 'NovaTech' }] };
    }
    return { rows: [] };
  }, async () => {
    const updated = await companyOfferRepository.updateOfferStatus(55, { status: 'ACCEPTED' }, 12);
    assert.strictEqual(updated.offer_status, 'ACCEPTED');

    const studentSync = queries.find((q) => q.text.includes("SET placement_status = 'Placed'"));
    assert.ok(studentSync, 'Expected accepted offer to update students.placement_status');
    assert.deepStrictEqual(studentSync.params, [501, 'NovaTech', '18 LPA']);

    const notifInsert = queries.find((q) => q.text.includes("'offer_status'"));
    assert.ok(notifInsert, 'Expected offer status update notification to student user_id');
    assert.strictEqual(notifInsert.params[0], 901);
  });
});

test('Phase 3 Interconnectivity: mentor grading notifies student in-app', async () => {
  const queries = [];
  await withMockPool(async (sql, params = []) => {
    const text = String(sql);
    queries.push({ text, params });
    if (text.includes('FROM mentors m')) {
      return { rows: [{ mentorId: 11, userId: 211, mentorName: 'Prof. Mehta' }] };
    }
    if (text.includes('UPDATE quiz_attempts qa')) {
      return { rows: [{ id: 80, student_id: 901, title: 'SQL Basics Quiz', total_marks: 100 }], rowCount: 1 };
    }
    if (text.includes('SELECT id AS student_profile_id, user_id')) {
      return { rows: [{ student_profile_id: 501, user_id: 901 }] };
    }
    if (text.includes('FROM students s') && text.includes('u.id = ANY')) {
      return { rows: [{ userId: 901, studentId: 501, studentName: 'Riya Sharma', studentEmail: 'riya@test.edu' }] };
    }
    if (text.includes('FROM students')) {
      return { rows: [{ id: 501, student_id: 501, user_id: 901 }] };
    }
    return { rows: [] };
  }, async () => {
    const req = {
      user: { id: 211, userId: 211, role: 'mentor' },
      params: { source: 'quiz', id: '80' },
      body: { score: 92, feedback: 'Strong normalization answers.' },
    };
    const res = createMockRes();
    await gradeLearningSubmission(req, res);

    assert.strictEqual(res.statusCode, 200);
    assert.ok(
      queries.some((q) => q.text.includes('INSERT INTO notifications') && q.params[0] === 901 && q.params[3] === 'grade_update'),
      'Expected persisted grade_update notification when mentor grades submission'
    );
  });
});

test('Phase 3 Route Security: college blocked from global companies PUT/DELETE while company is scoped on /api/v1/company/jobs', async () => {
  const collegeToken = jwt.sign({ id: 20, userId: 20, role: 'college' }, JWT_SECRET);
  const companyToken = jwt.sign({ id: 30, userId: 30, role: 'company', companyId: 7 }, JWT_SECRET);

  await withMockPool(async (sql, params = []) => {
    const text = String(sql);
    if (text.includes('FROM companies c') && text.includes("u.role = 'company'")) {
      return { rows: [{ id: 7, name: 'Acme Ltd' }] };
    }
    if (text.includes('FROM job_postings jp') && text.includes('WHERE jp.id = $1')) {
      return { rows: [{ id: Number(params[0]), company_id: 999, company: 'OtherCorp' }] };
    }
    if (text.includes('FROM job_postings jp')) {
      return {
        rows: [
          { id: 1, company_id: 7, role: 'SDE' },
          { id: 2, company_id: 999, role: 'Foreign SDE' },
        ],
      };
    }
    return { rows: [] };
  }, async () => {
    await withExpressServer('/jobs', collegeJobsRoutes, async (baseUrl) => {
      const collegeDel = await fetch(`${baseUrl}/jobs/companies/7`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${collegeToken}` },
      });
      assert.strictEqual(collegeDel.status, 403);

      const companyPostings = await fetch(`${baseUrl}/jobs/postings`, {
        headers: { Authorization: `Bearer ${companyToken}` },
      });
      assert.strictEqual(companyPostings.status, 200);
      const postingsJson = await companyPostings.json();
      assert.deepStrictEqual(postingsJson.data.map((p) => p.company_id), [7]);

      const crossCompanyMutate = await fetch(`${baseUrl}/jobs/postings/2/publish`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${companyToken}` },
      });
      assert.strictEqual(crossCompanyMutate.status, 403);
    });
  });
});

test('Phase 3 Training Coordination: assigned mentor can read training and submit feedback, unassigned mentor blocked', async () => {
  const queries = [];
  const mentorToken = jwt.sign({ id: 40, userId: 40, role: 'mentor' }, JWT_SECRET);

  await withMockPool(async (sql, params = []) => {
    const text = String(sql);
    queries.push({ text, params });
    if (text.includes('SELECT id FROM mentors WHERE user_id = $1')) {
      return { rows: [{ id: 14 }] };
    }
    if (text.includes('FROM trainings t') && text.includes('LEFT JOIN companies c ON c.id = t.company_id')) {
      return {
        rows: params[0] === 'trn-assigned'
          ? [{ training_id: 'trn-assigned', title: 'React Bootcamp', mentor_id: 14, company_user_id: 300 }]
          : [{ training_id: 'trn-other', title: 'Secret Bootcamp', mentor_id: 99, company_user_id: 300 }],
      };
    }
    if (text.includes('FROM trainings t') && text.includes('WHERE t.training_id = $1')) {
      if (params[0] === 'trn-assigned') {
        return { rows: [{ trainingId: 'trn-assigned', title: 'React Bootcamp', mentor_id: 14, mentorId: 14, company_user_id: 300 }] };
      }
      return { rows: [] };
    }
    if (text.includes('FROM training_progress')) {
      return { rows: [{ progress_id: 'prg-1' }] };
    }
    if (text.includes('INSERT INTO mentor_feedback')) {
      return { rows: [{ feedbackId: 'mfb-1', trainingId: params[1], mentorId: params[2], candidateId: params[3], feedback: params[4], rating: params[5] }] };
    }
    if (text.includes('FROM students s') && text.includes('u.id = ANY')) {
      return { rows: [] };
    }
    return { rows: [] };
  }, async () => {
    await withExpressServer('/training', trainingRoutes, async (baseUrl) => {
      const assignedRes = await fetch(`${baseUrl}/training/trn-assigned`, {
        headers: { Authorization: `Bearer ${mentorToken}` },
      });
      assert.strictEqual(assignedRes.status, 200);

      const otherRes = await fetch(`${baseUrl}/training/trn-other`, {
        headers: { Authorization: `Bearer ${mentorToken}` },
      });
      assert.strictEqual(otherRes.status, 404);

      const feedbackOk = await fetch(`${baseUrl}/training/trn-assigned/feedback`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${mentorToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ candidateId: 501, feedback: 'Excellent hands-on coding', rating: 5 }),
      });
      assert.strictEqual(feedbackOk.status, 201);

      const feedbackDenied = await fetch(`${baseUrl}/training/trn-other/feedback`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${mentorToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ candidateId: 501, feedback: 'Unauthorized attempt', rating: 1 }),
      });
      assert.strictEqual(feedbackDenied.status, 403);
    });
  });

  // Verify controller export remains intact
  assert.strictEqual(typeof TrainingController.submitMentorFeedback, 'function');
});

test('Phase 3 Hardening: notification role broadcast restricted to admin, collegeNotifications tenant scoped, certificate owner resolved, and no dummy Resend keys', async () => {
  await withMockPool(async (sql) => {
    const text = String(sql);
    if (text.includes('SELECT DISTINCT u.id AS user_id')) {
      return { rows: [] }; // Mentor has no assigned cohort access to userId 999
    }
    if (text.includes('FROM certificates')) {
      return { rows: [{ id: 12, student_id: 901, drive_id: 88, source_mentor_course_id: null }] };
    }
    if (text.includes('FROM users WHERE auth_user_id') || text.includes('FROM users WHERE id')) {
      return { rows: [] };
    }
    if (text.includes('FROM mentors m')) {
      return { rows: [] };
    }
    if (text.includes('FROM colleges') && text.includes("u.role = 'college'")) {
      return { rows: [{ id: 10 }] };
    }
    if (text.includes('FROM announcement_notifications n')) {
      assert.match(text, /JOIN announcements a ON a\.id = n\.announcement_id/);
      return { rows: [] };
    }
    return { rows: [] };
  }, async () => {
    // Mentor role broadcast blocked
    const roleBroadcastRes = createMockRes();
    await sendUserNotification(
      { user: { id: 40, role: 'mentor' }, body: { role: 'student', title: 'Spam', message: 'All' } },
      roleBroadcastRes
    );
    assert.strictEqual(roleBroadcastRes.statusCode, 403);

    // Mentor targeting unrelated student blocked
    const unrelatedTargetRes = createMockRes();
    await sendUserNotification(
      { user: { id: 40, role: 'mentor' }, body: { userIds: [999], title: 'Hi', message: 'Test' } },
      unrelatedTargetRes
    );
    assert.strictEqual(unrelatedTargetRes.statusCode, 403);

    // Student certificate access for non-owner and unrelated mentor -> 403
    const certReq = { user: { id: 40, role: 'mentor' }, params: { id: '12' } };
    const certRes = createMockRes();
    await getCertificate(certReq, certRes);
    assert.strictEqual(certRes.statusCode, 403);

    // College notifications list enforces announcements.college_id join
    const notifRes = createMockRes();
    await collegeNotificationsController.getNotifications(
      { user: { id: 20, role: 'college' }, params: {} },
      notifRes
    );
    assert.strictEqual(notifRes.statusCode, 200);
  });

  // Verify no dummy Resend API keys remain in notification/email services
  const notifServiceSrc = fs.readFileSync(
    path.resolve(__dirname, '../modules/company/services/companyNotification.service.js'),
    'utf8'
  );
  const emailServiceSrc = fs.readFileSync(
    path.resolve(__dirname, '../src/modules/company/services/email.service.js'),
    'utf8'
  );
  assert.ok(!notifServiceSrc.includes('re_dummy_123456789'));
  assert.ok(!emailServiceSrc.includes('re_dummy_123456789'));
});
