import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';

// Disable external-service credentials BEFORE importing any backend service modules
// so top-level dotenv.config() calls and email/push/Firebase/Judge0 clients cannot initialize.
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
const savedExternalEnv = {};
for (const key of EXTERNAL_ENV_KEYS) {
  savedExternalEnv[key] = process.env[key];
  process.env[key] = '';
}

const { pool } = await import('../config/db.js');
const { verifyLocalPgTarget } = await import('../utils/localDbGuard.js');
const { authorizePlacementDriveCreate, authorizePlacementDriveAccess } = await import(
  '../utils/placementDriveOwnership.js'
);
const { createPlacementDrive, deletePlacementDrive } = await import(
  '../models/placementDriveModel.js'
);
const companyInterviewService = await import(
  '../modules/company/services/companyInterview.service.js'
);
const studentInterviewService = await import('../services/studentInterview.service.js');
const companyOfferRepository = await import(
  '../modules/company/repositories/companyOffer.repository.js'
);
const notificationService = await import('../services/notification.service.js');
const { default: TrainingService } = await import('../services/trainingService.js');
const { gradeLearningSubmission } = await import(
  '../controllers/mentor.learningSubmissions.controller.js'
);

const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;

// Track every created record ID immediately for safe teardown after partial setup failures
const createdAuthIds = [];
const createdUserIds = [];
const createdCollegeIds = [];
const createdStudentIds = [];
const createdMentorIds = [];
const createdCompanyIds = [];
const createdRecruitmentDriveIds = [];
const createdPlacementDriveIds = [];
const createdSdpIds = [];
const createdInterviewIds = [];
const createdOfferIds = [];
const createdTrainingIds = [];
const createdAssessmentIds = [];
const createdQuizAttemptIds = [];

let college1Id = null;
let college2Id = null;
let college1UserId = null;
let college2UserId = null;
let studentId = null;
let studentUserId = null;
let mentorId = null;
let mentorUserId = null;
let companyId = null;
let companyUserId = null;
let driveId = null;
let sdpId = null;
let trainingId = null;
let quizAttemptId = null;

test.describe('Phase 4 Cross-Module Real PostgreSQL Persistence Integration', () => {
  before(async () => {
    await verifyLocalPgTarget(pool, {
      expectedDatabase: 'pragati_test',
      expectedPort: 5001,
    });

    const mkUser = async (tag, role) => {
      const email = `p4_${tag}_${suffix}@pragati.edu`;
      const au = await pool.query(
        `INSERT INTO auth_users (email, role, password_hash)
         VALUES ($1, $2, 'hash')
         RETURNING id`,
        [email, role]
      );
      const authId = au.rows[0].id;
      createdAuthIds.push(authId);

      const u = await pool.query(
        `INSERT INTO users (email, role, auth_user_id, full_name)
         VALUES ($1, $2, $3, $4)
         RETURNING id`,
        [email, role, authId, `P4 ${tag}`]
      );
      const userId = u.rows[0].id;
      createdUserIds.push(userId);
      return { email, authId, userId };
    };

    const c1 = await mkUser('col1', 'college');
    college1UserId = c1.userId;
    const col1Row = await pool.query(
      `INSERT INTO colleges (name, user_id, email, status)
       VALUES ($1, $2, $3, 'approved')
       RETURNING id`,
      [`P4 College 1 ${suffix}`, c1.authId, c1.email]
    );
    college1Id = col1Row.rows[0].id;
    createdCollegeIds.push(college1Id);

    const c2 = await mkUser('col2', 'college');
    college2UserId = c2.userId;
    const col2Row = await pool.query(
      `INSERT INTO colleges (name, user_id, email, status)
       VALUES ($1, $2, $3, 'approved')
       RETURNING id`,
      [`P4 College 2 ${suffix}`, c2.authId, c2.email]
    );
    college2Id = col2Row.rows[0].id;
    createdCollegeIds.push(college2Id);

    const stu = await mkUser('stu', 'student');
    studentUserId = stu.userId;
    const sRow = await pool.query(
      `INSERT INTO students (name, full_name, email, user_id, college_id, status, placement_status)
       VALUES ('P4 Student', 'P4 Student', $1, $2, $3, 'verified', 'Eligible')
       RETURNING id`,
      [stu.email, studentUserId, college1Id]
    );
    studentId = sRow.rows[0].id;
    createdStudentIds.push(studentId);

    const mnt = await mkUser('mnt', 'mentor');
    mentorUserId = mnt.userId;
    const mRow = await pool.query(
      `INSERT INTO mentors (name, email, user_id)
       VALUES ('P4 Mentor', $1, $2)
       RETURNING id`,
      [mnt.email, mentorUserId]
    );
    mentorId = mRow.rows[0].id;
    createdMentorIds.push(mentorId);

    const cmp = await mkUser('cmp', 'company');
    companyUserId = cmp.userId;
    const cmpRow = await pool.query(
      `INSERT INTO companies (name, email, user_id, status)
       VALUES ($1, $2, $3, 'approved')
       RETURNING id`,
      [`P4 Corp ${suffix}`, cmp.email, companyUserId]
    );
    companyId = cmpRow.rows[0].id;
    createdCompanyIds.push(companyId);

    // Canonical recruitment_drives columns & valid status ('active' | 'completed' | 'frozen')
    const rdRow = await pool.query(
      `INSERT INTO recruitment_drives (company_id, title, job_title, status, deadline, mentor_id)
       VALUES ($1, $2, 'SDE', 'active', CURRENT_DATE + INTERVAL '14 days', $3)
       RETURNING id`,
      [companyId, `P4 Drive ${suffix}`, mentorUserId]
    );
    driveId = rdRow.rows[0].id;
    createdRecruitmentDriveIds.push(driveId);

    const sdpRow = await pool.query(
      `INSERT INTO student_drive_progress (student_id, drive_id, company_id, college_id, stage, current_stage)
       VALUES ($1, $2, $3, $4, 'Shortlisted', 'shortlist')
       RETURNING id`,
      [studentId, driveId, companyId, college1Id]
    );
    sdpId = sdpRow.rows[0].id;
    createdSdpIds.push(sdpId);

    trainingId = `p4_trn_${suffix}`;
    createdTrainingIds.push(trainingId);
    await pool.query(
      `INSERT INTO trainings (training_id, company_id, title, duration, start_date, end_date, status)
       VALUES ($1, $2, 'P4 Cloud Training', 4, NOW(), NOW() + INTERVAL '28 days', 'ACTIVE')`,
      [trainingId, companyId]
    );
    await TrainingService.addCandidate(trainingId, { studentId }, companyId);

    // Canonical assessments schema requires difficulty and time_limit_minutes NOT NULL
    const aRow = await pool.query(
      `INSERT INTO assessments (
         title, type, difficulty, time_limit_minutes, total_marks,
         passing_percentage, created_by, activity_configuration, status, archived
       )
       VALUES ($1, 'MCQ', 'Medium', 30, 100, 40, $2, '{"quiz":true}'::jsonb, 'active', FALSE)
       RETURNING id`,
      [`P4 Quiz ${suffix}`, mentorUserId]
    );
    const assessmentId = aRow.rows[0].id;
    createdAssessmentIds.push(assessmentId);

    // Canonical quiz_attempts schema requires attempt_number NOT NULL
    const qaRow = await pool.query(
      `INSERT INTO quiz_attempts (assessment_id, student_id, attempt_number, started_at, completed_at, score)
       VALUES ($1, $2, 1, NOW(), NOW(), 85)
       RETURNING id`,
      [assessmentId, studentUserId]
    );
    quizAttemptId = qaRow.rows[0].id;
    createdQuizAttemptIds.push(quizAttemptId);
  });

  after(async () => {
    const safeDelete = async (label, fn) => {
      try {
        await fn();
      } catch (err) {
        console.warn(`[Phase 4 PG Cleanup Warning] ${label}:`, err.message);
      }
    };

    try {
      if (createdInterviewIds.length) {
        await safeDelete('interviews', () =>
          pool.query(`DELETE FROM interviews WHERE id = ANY($1::int[])`, [createdInterviewIds])
        );
      }
      if (createdOfferIds.length) {
        await safeDelete('offers', () =>
          pool.query(`DELETE FROM offers WHERE id = ANY($1::int[])`, [createdOfferIds])
        );
      }
      for (const pdId of createdPlacementDriveIds) {
        await safeDelete(`placement_drive_${pdId}`, () => deletePlacementDrive(pdId));
      }
      if (createdTrainingIds.length) {
        await safeDelete('mentor_feedback', () =>
          pool.query(`DELETE FROM mentor_feedback WHERE training_id = ANY($1::text[])`, [createdTrainingIds])
        );
        await safeDelete('training_progress', () =>
          pool.query(`DELETE FROM training_progress WHERE training_id = ANY($1::text[])`, [createdTrainingIds])
        );
        await safeDelete('trainings', () =>
          pool.query(`DELETE FROM trainings WHERE training_id = ANY($1::text[])`, [createdTrainingIds])
        );
      }
      if (createdQuizAttemptIds.length) {
        await safeDelete('quiz_attempts', () =>
          pool.query(`DELETE FROM quiz_attempts WHERE id = ANY($1::int[])`, [createdQuizAttemptIds])
        );
      }
      if (createdAssessmentIds.length) {
        await safeDelete('assessments', () =>
          pool.query(`DELETE FROM assessments WHERE id = ANY($1::int[])`, [createdAssessmentIds])
        );
      }
      if (createdSdpIds.length) {
        await safeDelete('student_drive_progress', () =>
          pool.query(`DELETE FROM student_drive_progress WHERE id = ANY($1::int[])`, [createdSdpIds])
        );
      }
      if (createdRecruitmentDriveIds.length) {
        await safeDelete('recruitment_drives', () =>
          pool.query(`DELETE FROM recruitment_drives WHERE id = ANY($1::int[])`, [createdRecruitmentDriveIds])
        );
      }
      if (createdUserIds.length) {
        await safeDelete('certificates', () =>
          pool.query(`DELETE FROM certificates WHERE student_id = ANY($1::int[])`, [createdUserIds])
        );
        await safeDelete('notifications', () =>
          pool.query(`DELETE FROM notifications WHERE user_id = ANY($1::int[])`, [createdUserIds])
        );
      }
      if (createdStudentIds.length) {
        await safeDelete('students', () =>
          pool.query(`DELETE FROM students WHERE id = ANY($1::int[])`, [createdStudentIds])
        );
      }
      if (createdMentorIds.length) {
        await safeDelete('mentors', () =>
          pool.query(`DELETE FROM mentors WHERE id = ANY($1::int[])`, [createdMentorIds])
        );
      }
      if (createdCompanyIds.length) {
        await safeDelete('companies', () =>
          pool.query(`DELETE FROM companies WHERE id = ANY($1::int[])`, [createdCompanyIds])
        );
      }
      if (createdCollegeIds.length) {
        await safeDelete('colleges', () =>
          pool.query(`DELETE FROM colleges WHERE id = ANY($1::int[])`, [createdCollegeIds])
        );
      }
      if (createdUserIds.length) {
        await safeDelete('users', () =>
          pool.query(`DELETE FROM users WHERE id = ANY($1::int[])`, [createdUserIds])
        );
      }
      if (createdAuthIds.length) {
        await safeDelete('auth_users', () =>
          pool.query(`DELETE FROM auth_users WHERE id = ANY($1::int[])`, [createdAuthIds])
        );
      }
    } finally {
      for (const key of EXTERNAL_ENV_KEYS) {
        if (savedExternalEnv[key] === undefined) delete process.env[key];
        else process.env[key] = savedExternalEnv[key];
      }
      await pool.end().catch(() => {});
    }
  });

  test('1. Migration 073 placement_drives.college_id persists on create and enforces cross-college write isolation', async () => {
    const reqCreate = {
      user: { id: college1UserId, userId: college1UserId, role: 'college' },
      body: {
        company: `P4 Placement ${suffix}`,
        role: 'SDE',
        package: '14 LPA',
        drive_date: '2026-12-20',
        deadline: '2026-12-15',
        status: 'Open',
        location: 'Pune',
        college_id: college2Id, // spoofing attempt must be overwritten
      },
    };
    await authorizePlacementDriveCreate(reqCreate);
    assert.strictEqual(reqCreate.body.college_id, college1Id);

    const created = await createPlacementDrive(reqCreate.body);
    createdPlacementDriveIds.push(created.id);
    assert.strictEqual(created.college_id, college1Id);

    // College 1 write succeeds
    const ownAccess = await authorizePlacementDriveAccess(
      { user: { id: college1UserId, userId: college1UserId, role: 'college' }, body: {} },
      created.id
    );
    assert.strictEqual(ownAccess.collegeId, college1Id);

    // College 2 write blocked with 403, nomination read permitted
    await assert.rejects(
      authorizePlacementDriveAccess(
        { user: { id: college2UserId, userId: college2UserId, role: 'college' }, body: {} },
        created.id
      ),
      (err) => err.statusCode === 403
    );
    const nomRead = await authorizePlacementDriveAccess(
      { user: { id: college2UserId, userId: college2UserId, role: 'college' }, body: {} },
      created.id,
      { mode: 'tenant_nomination' }
    );
    assert.strictEqual(nomRead.collegeId, college2Id);
  });

  test('2. Company interview schedule + outcome PASS + offer ACCEPTED persist across PostgreSQL student views', async () => {
    const interview = await companyInterviewService.scheduleInterview(companyId, {
      candidateId: sdpId,
      round: 'System Design',
      date: '2026-12-22',
      time: '11:00:00',
    });
    createdInterviewIds.push(interview.id);
    assert.strictEqual(interview.student_id, studentId);
    assert.strictEqual(interview.drive_id, driveId);

    const studentVisible = await studentInterviewService.listInterviews({
      id: studentUserId,
      userId: studentUserId,
      studentId,
      role: 'student',
    });
    assert.ok(studentVisible.some((i) => Number(i.id) === Number(interview.id)));

    await companyInterviewService.updateResult(interview.id, companyId, 'PASS', 'present');
    const offer = await companyOfferRepository.createOffer(companyId, {
      candidateId: sdpId,
      role: 'Backend Engineer',
      package: '16 LPA',
      status: 'SENT',
    });
    const resolvedOfferId = offer.offerId || offer.id;
    createdOfferIds.push(resolvedOfferId);

    await companyOfferRepository.updateOfferStatus(resolvedOfferId, 'ACCEPTED', companyId);

    const stuAfter = await pool.query(
      `SELECT placement_status, placed_at, package FROM students WHERE id = $1`,
      [studentId]
    );
    assert.strictEqual(stuAfter.rows[0].placement_status, 'Placed');
    assert.strictEqual(stuAfter.rows[0].placed_at, `P4 Corp ${suffix}`);

    const notifs = await notificationService.getNotifications({ userId: studentUserId });
    assert.ok(notifs.notifications.length >= 2, 'Expected persisted interview and offer notifications');
  });

  test('3. Company assigns mentor to training and mentor feedback + grading persist notifications in PostgreSQL', async () => {
    await TrainingService.assignMentor(trainingId, mentorId, companyId);
    const fb = await TrainingService.submitMentorFeedback(trainingId, {
      mentorId,
      candidateId: studentId,
      feedback: 'Solid PostgreSQL mastery',
      rating: 5,
    });
    assert.strictEqual(fb.trainingId, trainingId);

    const companyNotifs = await notificationService.getNotifications({ userId: companyUserId });
    assert.ok(
      companyNotifs.notifications.some((n) => n.type === 'training_feedback'),
      'Company must receive training_feedback notification'
    );

    let gradedStatus = 200;
    await gradeLearningSubmission(
      {
        user: { id: mentorUserId, userId: mentorUserId, role: 'mentor' },
        params: { source: 'quiz', id: String(quizAttemptId) },
        body: { score: 95, feedback: 'Great PostgreSQL triggers' },
      },
      {
        status(code) {
          gradedStatus = code;
          return this;
        },
        json(payload) {
          return payload;
        },
      }
    );
    assert.strictEqual(gradedStatus, 200);

    const studentNotifs = await notificationService.getNotifications({ userId: studentUserId });
    assert.ok(
      studentNotifs.notifications.some((n) => n.type === 'grade_update'),
      'Student must receive persisted grade_update notification'
    );
  });
});
