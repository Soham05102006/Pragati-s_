import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';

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

const { pool } = await import('../config/db.js');
const { verifyLocalPgTarget } = await import('../utils/localDbGuard.js');
const adminCollegeService = await import('../services/admin.college.service.js');
const adminCompanyService = await import('../services/company.service.js');
const adminDashboardService = await import('../services/admin.dashboard.service.js');
const collegeNominationsService = await import('../services/collegeNominations.service.js');
const collegeAnalyticsModel = await import('../models/collegeAnalytics.model.js');
const companyDrivesService = await import('../modules/company/services/companyDrives.service.js');
const companyCandidateService = await import('../modules/company/services/companyCandidate.service.js');
const companyInterviewService = await import('../modules/company/services/companyInterview.service.js');
const companyOfferRepo = await import('../modules/company/repositories/companyOffer.repository.js');
const studentPlacementService = await import('../services/studentPlacement.service.js');
const studentInterviewService = await import('../services/studentInterview.service.js');
const { gradeLearningSubmission } = await import('../controllers/mentor.learningSubmissions.controller.js');

const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;

const created = {
  authIds: [],
  userIds: [],
  collegeIds: [],
  studentIds: [],
  mentorIds: [],
  companyIds: [],
  driveIds: [],
  sdpIds: [],
  interviewIds: [],
  offerIds: [],
  assessmentIds: [],
  quizAttemptIds: [],
};

let college1Id;
let college2Id;
let college1UserId;
let companyId;
let companyUserId;
let mentorId;
let mentorUserId;
let student1Id;
let student1UserId;
let student2Id;
let student2UserId;
let driveId;
let frozenDriveId;
let offer1Id;

const createUserWithAuth = async ({ email, fullName, role }) => {
  const authRes = await pool.query(
    `INSERT INTO auth_users (email, password_hash, role)
     VALUES ($1, 'hashed_test_pw', $2)
     RETURNING id`,
    [email, role],
  );
  const authId = authRes.rows[0].id;
  created.authIds.push(authId);

  const userRes = await pool.query(
    `INSERT INTO users (auth_user_id, email, full_name, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [authId, email, fullName, role],
  );
  const userId = userRes.rows[0].id;
  created.userIds.push(userId);
  return { authId, userId };
};

before(async () => {
  await verifyLocalPgTarget(pool, {
    expectedDatabase: 'pragati_interconnect_test',
    expectedPort: 5001,
  });

  const col1Auth = await createUserWithAuth({
    email: `e2e_col1_${suffix}@test.edu`,
    fullName: `E2E College 1 ${suffix}`,
    role: 'college',
  });
  college1UserId = col1Auth.userId;

  const col1Res = await pool.query(
    `INSERT INTO colleges (name, email, location, user_id, status)
     VALUES ($1, $2, 'Bengaluru', $3, 'pending')
     RETURNING id`,
    [`E2E College 1 ${suffix}`, `e2e_col1_${suffix}@test.edu`, col1Auth.authId],
  );
  college1Id = col1Res.rows[0].id;
  created.collegeIds.push(college1Id);

  const col2Auth = await createUserWithAuth({
    email: `e2e_col2_${suffix}@test.edu`,
    fullName: `E2E College 2 ${suffix}`,
    role: 'college',
  });
  const col2Res = await pool.query(
    `INSERT INTO colleges (name, email, location, user_id, status)
     VALUES ($1, $2, 'Pune', $3, 'approved')
     RETURNING id`,
    [`E2E College 2 ${suffix}`, `e2e_col2_${suffix}@test.edu`, col2Auth.authId],
  );
  college2Id = col2Res.rows[0].id;
  created.collegeIds.push(college2Id);

  const compAuth = await createUserWithAuth({
    email: `e2e_comp_${suffix}@test.com`,
    fullName: `E2E Company ${suffix}`,
    role: 'company',
  });
  companyUserId = compAuth.userId;

  const compRes = await pool.query(
    `INSERT INTO companies (name, email, industry, location, user_id, status)
     VALUES ($1, $2, 'Software', 'Hyderabad', $3, 'pending')
     RETURNING id`,
    [`E2E Company ${suffix}`, `e2e_comp_${suffix}@test.com`, companyUserId],
  );
  companyId = compRes.rows[0].id;
  created.companyIds.push(companyId);

  const mentorAuth = await createUserWithAuth({
    email: `e2e_mentor_${suffix}@test.edu`,
    fullName: `E2E Mentor ${suffix}`,
    role: 'mentor',
  });
  mentorUserId = mentorAuth.userId;

  const mentorRes = await pool.query(
    `INSERT INTO mentors (user_id, name, email, is_active)
     VALUES ($1, $2, $3, true)
     RETURNING id`,
    [mentorUserId, `E2E Mentor ${suffix}`, `e2e_mentor_${suffix}@test.edu`],
  );
  mentorId = mentorRes.rows[0].id;
  created.mentorIds.push(mentorId);

  const stu1Auth = await createUserWithAuth({
    email: `e2e_stu1_${suffix}@test.edu`,
    fullName: `E2E Student One ${suffix}`,
    role: 'student',
  });
  student1UserId = stu1Auth.userId;

  const stu1Res = await pool.query(
    `INSERT INTO students (
       user_id, enrollment_no, name, full_name, email, department, course, semester, batch,
       cgpa, placement_status, college, college_id
     )
     VALUES ($1, $2, $3, $3, $4, 'CSE', 'B.Tech', 8, '2026', 8.9, 'Eligible', $5, $6)
     RETURNING id`,
    [
      student1UserId,
      `ENR1_${suffix}`,
      `E2E Student One ${suffix}`,
      `e2e_stu1_${suffix}@test.edu`,
      `E2E College 1 ${suffix}`,
      college1Id,
    ],
  );
  student1Id = stu1Res.rows[0].id;
  created.studentIds.push(student1Id);

  const stu2Auth = await createUserWithAuth({
    email: `e2e_stu2_${suffix}@test.edu`,
    fullName: `E2E Student Two ${suffix}`,
    role: 'student',
  });
  student2UserId = stu2Auth.userId;

  const stu2Res = await pool.query(
    `INSERT INTO students (
       user_id, enrollment_no, name, full_name, email, department, course, semester, batch,
       cgpa, placement_status, college, college_id
     )
     VALUES ($1, $2, $3, $3, $4, 'CSE', 'B.Tech', 8, '2026', 8.4, 'Eligible', $5, $6)
     RETURNING id`,
    [
      student2UserId,
      `ENR2_${suffix}`,
      `E2E Student Two ${suffix}`,
      `e2e_stu2_${suffix}@test.edu`,
      `E2E College 1 ${suffix}`,
      college1Id,
    ],
  );
  student2Id = stu2Res.rows[0].id;
  created.studentIds.push(student2Id);
});

after(async () => {
  try {
    if (created.offerIds.length) {
      await pool.query('DELETE FROM offers WHERE id = ANY($1::int[])', [created.offerIds]);
    }
    if (created.interviewIds.length) {
      await pool.query('DELETE FROM interviews WHERE id = ANY($1::int[])', [created.interviewIds]);
    }
    if (created.studentIds.length) {
      await pool.query('DELETE FROM student_nominations WHERE student_id = ANY($1::int[])', [created.studentIds]);
      await pool.query('DELETE FROM shortlisted_students WHERE student_id = ANY($1::int[])', [created.studentIds]);
      await pool.query('DELETE FROM student_drive_progress WHERE student_id = ANY($1::int[])', [created.studentIds]);
    }
    if (created.quizAttemptIds.length) {
      await pool.query('DELETE FROM quiz_attempts WHERE id = ANY($1::int[])', [created.quizAttemptIds]);
    }
    if (created.assessmentIds.length) {
      await pool.query('DELETE FROM assessments WHERE id = ANY($1::int[])', [created.assessmentIds]);
    }
    if (created.driveIds.length) {
      await pool.query('DELETE FROM recruitment_drives WHERE id = ANY($1::int[])', [created.driveIds]);
    }
    if (created.userIds.length) {
      await pool.query('DELETE FROM notifications WHERE user_id = ANY($1::int[])', [created.userIds]);
    }
    if (created.studentIds.length) {
      await pool.query('DELETE FROM students WHERE id = ANY($1::int[])', [created.studentIds]);
    }
    if (created.mentorIds.length) {
      await pool.query('DELETE FROM mentors WHERE id = ANY($1::int[])', [created.mentorIds]);
    }
    if (created.companyIds.length) {
      await pool.query('DELETE FROM companies WHERE id = ANY($1::int[])', [created.companyIds]);
    }
    if (created.collegeIds.length) {
      await pool.query('DELETE FROM colleges WHERE id = ANY($1::int[])', [created.collegeIds]);
    }
    if (created.userIds.length) {
      await pool.query('DELETE FROM users WHERE id = ANY($1::int[])', [created.userIds]);
    }
    if (created.authIds.length) {
      await pool.query('DELETE FROM auth_users WHERE id = ANY($1::int[])', [created.authIds]);
    }
  } finally {
    await pool.end().catch(() => {});
  }
});

test('1. Admin approves pending College & Company and delivers in-app notifications', async () => {
  const approvedCollege = await adminCollegeService.approveCollege(college1Id);
  assert.equal(approvedCollege.status, 'approved');

  const approvedCompany = await adminCompanyService.approveCompany(companyId, 1);
  assert.equal(approvedCompany.status, 'approved');

  const notifRes = await pool.query(
    `SELECT user_id, title FROM notifications WHERE user_id = ANY($1::int[])`,
    [[college1UserId, companyUserId]],
  );
  assert.ok(notifRes.rows.some((r) => Number(r.user_id) === college1UserId && r.title.includes('Approved')));
  assert.ok(notifRes.rows.some((r) => Number(r.user_id) === companyUserId && r.title.includes('Approved')));
});

test('2. Mentor grades student quiz -> student receives notification & Admin stats reflect live counts', async () => {
  const assessRes = await pool.query(
    `INSERT INTO assessments (title, type, difficulty, time_limit_minutes, total_marks, created_by, status, activity_configuration)
     VALUES ($1, 'MCQ', 'Medium', 30, 100, $2, 'active', '{"quiz": true}'::jsonb)
     RETURNING id`,
    [`E2E Quiz ${suffix}`, mentorUserId],
  );
  const assessmentId = assessRes.rows[0].id;
  created.assessmentIds.push(assessmentId);

  const qaRes = await pool.query(
    `INSERT INTO quiz_attempts (assessment_id, student_id, attempt_number, score, started_at, completed_at)
     VALUES ($1, $2, 1, 0, NOW() - INTERVAL '10 minutes', NOW())
     RETURNING id`,
    [assessmentId, student1UserId],
  );
  const quizAttemptId = qaRes.rows[0].id;
  created.quizAttemptIds.push(quizAttemptId);

  let statusCode = null;
  let body = null;
  const req = {
    user: { id: mentorUserId, role: 'mentor' },
    params: { source: 'quiz', id: String(quizAttemptId) },
    body: { score: 88, feedback: 'Strong algorithmic reasoning' },
  };
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      body = payload;
      return this;
    },
  };

  await gradeLearningSubmission(req, res);
  assert.equal(statusCode, 200);
  assert.equal(body.success, true);

  const updatedQa = await pool.query('SELECT score, mentor_feedback FROM quiz_attempts WHERE id = $1', [quizAttemptId]);
  assert.equal(Number(updatedQa.rows[0].score), 88);
  assert.equal(updatedQa.rows[0].mentor_feedback, 'Strong algorithmic reasoning');

  const stuNotifs = await pool.query(
    `SELECT title FROM notifications WHERE user_id = $1`,
    [student1UserId],
  );
  assert.ok(stuNotifs.rows.some((r) => r.title.includes('Grade') || r.title.includes('E2E Quiz')));

  const adminStats = await adminDashboardService.getStats();
  assert.ok(adminStats.totalStudents >= 2);
  assert.ok(adminStats.totalCompanies >= 1);
  assert.ok(adminStats.totalColleges >= 2);
});

test('3. Company creates drive -> College nominates Student 1 -> Student 2 applies -> Company shortlists & interviews -> Student accepts offer -> College & Admin stats update', async () => {
  const drive = await companyDrivesService.createCompanyDrive(companyId, {
    jobTitle: `E2E Platform Engineer ${suffix}`,
    department: 'Engineering',
    requiredSkills: ['Node.js', 'PostgreSQL'],
    salaryPackage: '12 LPA',
    workMode: 'Hybrid',
    location: 'Bengaluru',
  });
  driveId = Number(drive.driveId);
  created.driveIds.push(driveId);

  // Student sees the active drive
  const available = await studentPlacementService.getAvailableDrives(student1Id);
  const foundDrive = available.find((d) => d.driveId === driveId);
  assert.ok(foundDrive, 'Active recruitment drive should be visible to students');
  assert.equal(foundDrive.hasApplied, false);

  // College 1 nominates Student 1 -> syncs into student_drive_progress & notifies student + company
  const nomination = await collegeNominationsService.nominateStudentService({
    student_id: student1Id,
    college_id: college1Id,
    company_id: companyId,
    drive_id: driveId,
    role: `E2E Platform Engineer ${suffix}`,
    package: '12 LPA',
    nominated_by: college1UserId,
  });
  assert.equal(Number(nomination.student_id), student1Id);

  // Student 2 applies directly -> creates student_drive_progress
  const sdp2 = await studentPlacementService.applyToRecruitmentDrive(student2Id, driveId);
  assert.equal(sdp2.stage, 'applied');

  // Duplicate application by Student 2 -> 409
  await assert.rejects(
    () => studentPlacementService.applyToRecruitmentDrive(student2Id, driveId),
    (err) => err.statusCode === 409,
  );

  // Company lists candidates -> sees BOTH nominated Student 1 and applied Student 2
  const candidateList = await companyCandidateService.listCandidates(
    companyId,
    { driveId },
    { limit: 50, page: 1 },
  );
  const cand1 = candidateList.candidates.find((c) => Number(c.studentId) === student1Id);
  const cand2 = candidateList.candidates.find((c) => Number(c.studentId) === student2Id);
  assert.ok(cand1, 'Company should see College-nominated student in candidates');
  assert.ok(cand2, 'Company should see directly-applied student in candidates');

  // Company shortlists Student 1 -> syncs student_nominations.status = 'Shortlisted'
  await companyCandidateService.shortlistCandidate(cand1.id, companyId);
  const nomAfterShortlist = await pool.query(
    `SELECT status FROM student_nominations WHERE student_id = $1 AND company_id = $2`,
    [student1Id, companyId],
  );
  assert.equal(nomAfterShortlist.rows[0].status, 'Shortlisted');

  // Company schedules interview -> Student sees & confirms interview
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const interview = await companyInterviewService.scheduleInterview(companyId, {
    candidateId: cand1.id,
    round: 'Technical Round 1',
    date: tomorrow,
    time: '11:00',
    meetingLink: 'https://meet.example.com/e2e',
  });
  created.interviewIds.push(interview.id);

  const stuInterviews = await studentInterviewService.default.listInterviews({ id: student1UserId });
  assert.ok(stuInterviews.some((i) => Number(i.id) === Number(interview.id)));

  const confirmed = await studentInterviewService.default.confirmInterview({ id: student1UserId }, interview.id);
  assert.equal(confirmed.status, 'confirmed');

  // Company issues offer to Student 1
  const offer = await companyOfferRepo.createOffer(companyId, {
    candidateId: cand1.id,
    driveId,
    role: `E2E Platform Engineer ${suffix}`,
    package: '12 LPA',
  });
  offer1Id = Number(offer.id);
  created.offerIds.push(offer1Id);

  // Student 1 lists offers & accepts offer
  const stuOffers = await studentPlacementService.getStudentOffers(student1Id);
  assert.ok(stuOffers.some((o) => o.offerId === offer1Id && o.status === 'PENDING'));

  const accepted = await studentPlacementService.respondToOffer(student1Id, offer1Id, 'ACCEPTED');
  assert.equal(accepted.status, 'ACCEPTED');

  // Verify DB state across offers, students, student_drive_progress, student_nominations
  const [offerRow, stuRow, sdpRow, nomRow] = await Promise.all([
    pool.query('SELECT status, offer_status FROM offers WHERE id = $1', [offer1Id]),
    pool.query('SELECT placement_status, placed_at, package FROM students WHERE id = $1', [student1Id]),
    pool.query('SELECT stage, current_stage FROM student_drive_progress WHERE id = $1', [cand1.id]),
    pool.query('SELECT status FROM student_nominations WHERE student_id = $1 AND company_id = $2', [student1Id, companyId]),
  ]);
  assert.equal(offerRow.rows[0].offer_status, 'ACCEPTED');
  assert.equal(stuRow.rows[0].placement_status, 'Placed');
  assert.equal(stuRow.rows[0].placed_at, `E2E Company ${suffix}`);
  assert.equal(stuRow.rows[0].package, '12 LPA');
  assert.equal(sdpRow.rows[0].stage, 'selected');
  assert.equal(sdpRow.rows[0].current_stage, 'selection');
  assert.equal(nomRow.rows[0].status, 'Selected');

  // Verify College Analytics & Admin Funnel reflect the placement
  const collegeAnalytics = await collegeAnalyticsModel.getDashboardAnalytics(college1Id);
  assert.equal(collegeAnalytics.total_placed, 1);
  assert.equal(collegeAnalytics.average_package, 12);

  const funnel = await adminDashboardService.getFunnel();
  const selectedStage = funnel.find((f) => f.stage === 'Selected');
  assert.ok(selectedStage && selectedStage.count >= 1);
});

test('4. Security, tenant isolation, invalid state transitions, and frozen-drive rollback guards', async () => {
  // Cross-student offer access denied (404)
  await assert.rejects(
    () => studentPlacementService.respondToOffer(student2Id, offer1Id, 'DECLINED'),
    (err) => err.statusCode === 404,
  );

  // Re-responding to already ACCEPTED offer rejected (409)
  await assert.rejects(
    () => studentPlacementService.respondToOffer(student1Id, offer1Id, 'DECLINED'),
    (err) => err.statusCode === 409,
  );

  // Invalid decision rejected (400)
  await assert.rejects(
    () => studentPlacementService.respondToOffer(student1Id, offer1Id, 'MAYBE'),
    (err) => err.statusCode === 400,
  );

  // Cross-college nomination blocked (403)
  await assert.rejects(
    () =>
      collegeNominationsService.nominateStudentService({
        student_id: student1Id,
        college_id: college2Id,
        company_id: companyId,
        drive_id: driveId,
        nominated_by: 1,
      }),
    (err) => err.statusCode === 403,
  );

  // Frozen drive application blocked (409) and leaves no student_drive_progress row
  const frozenDrive = await companyDrivesService.createCompanyDrive(companyId, {
    jobTitle: `Frozen Drive ${suffix}`,
    department: 'Engineering',
  });
  frozenDriveId = Number(frozenDrive.driveId);
  created.driveIds.push(frozenDriveId);
  await pool.query('UPDATE recruitment_drives SET frozen = true WHERE id = $1', [frozenDriveId]);

  await assert.rejects(
    () => studentPlacementService.applyToRecruitmentDrive(student2Id, frozenDriveId),
    (err) => err.statusCode === 409,
  );

  const sdpCheck = await pool.query(
    'SELECT id FROM student_drive_progress WHERE student_id = $1 AND drive_id = $2',
    [student2Id, frozenDriveId],
  );
  assert.equal(sdpCheck.rows.length, 0);
});
