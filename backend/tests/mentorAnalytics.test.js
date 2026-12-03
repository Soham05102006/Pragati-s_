import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { pool } from '../config/db.js';
import { getMentorAnalytics, getAnalyticsEntities } from '../controllers/mentor.analytics.controller.js';

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; },
  };
}

after(async () => {
  await pool.end();
});

test('Mentor Analytics: dynamic KPIs, velocity, filters, RBAC & tenant isolation', async () => {
  const tag = `ma_${Date.now()}`;

  // Provision isolated mentor, foreign mentor, students in 2 batches, assignments, quiz, activity, project
  const au1 = (await pool.query(`INSERT INTO auth_users (email, password_hash, role) VALUES ($1, 'x', 'mentor') RETURNING id, uuid_id`, [`${tag}_m1@pragati.test`])).rows[0];
  const u1 = (await pool.query(`INSERT INTO users (auth_user_id, email, role, full_name) VALUES ($1, $2, 'mentor', $3) RETURNING id`, [au1.id, `${tag}_m1@pragati.test`, `Mentor One ${tag}`])).rows[0].id;
  const m1 = (await pool.query(`INSERT INTO mentors (user_id, verified, status) VALUES ($1, true, 'approved') RETURNING id`, [u1])).rows[0].id;

  const au2 = (await pool.query(`INSERT INTO auth_users (email, password_hash, role) VALUES ($1, 'x', 'mentor') RETURNING id`, [`${tag}_m2@pragati.test`])).rows[0].id;
  const u2 = (await pool.query(`INSERT INTO users (auth_user_id, email, role, full_name) VALUES ($1, $2, 'mentor', $3) RETURNING id`, [au2, `${tag}_m2@pragati.test`, `Mentor Two ${tag}`])).rows[0].id;
  const m2 = (await pool.query(`INSERT INTO mentors (user_id, verified, status) VALUES ($1, true, 'approved') RETURNING id`, [u2])).rows[0].id;

  const auS1 = (await pool.query(`INSERT INTO auth_users (email, password_hash, role) VALUES ($1, 'x', 'student') RETURNING id`, [`${tag}_s1@pragati.test`])).rows[0].id;
  const uS1 = (await pool.query(`INSERT INTO users (auth_user_id, email, role, full_name) VALUES ($1, $2, 'student', 'Student Alpha') RETURNING id`, [auS1, `${tag}_s1@pragati.test`])).rows[0].id;
  const s1 = (await pool.query(`INSERT INTO students (user_id, name, full_name, email, enrollment_no, batch) VALUES ($1, 'Student Alpha', 'Student Alpha', $2, $3, '2026') RETURNING id`, [uS1, `${tag}_s1@pragati.test`, `E1_${tag}`])).rows[0].id;

  const auS2 = (await pool.query(`INSERT INTO auth_users (email, password_hash, role) VALUES ($1, 'x', 'student') RETURNING id`, [`${tag}_s2@pragati.test`])).rows[0].id;
  const uS2 = (await pool.query(`INSERT INTO users (auth_user_id, email, role, full_name) VALUES ($1, $2, 'student', 'Student Beta') RETURNING id`, [auS2, `${tag}_s2@pragati.test`])).rows[0].id;
  const s2 = (await pool.query(`INSERT INTO students (user_id, name, full_name, email, enrollment_no, batch) VALUES ($1, 'Student Beta', 'Student Beta', $2, $3, '2025') RETURNING id`, [uS2, `${tag}_s2@pragati.test`, `E2_${tag}`])).rows[0].id;

  const auForeign = (await pool.query(`INSERT INTO auth_users (email, password_hash, role) VALUES ($1, 'x', 'student') RETURNING id`, [`${tag}_sf@pragati.test`])).rows[0].id;
  const uForeign = (await pool.query(`INSERT INTO users (auth_user_id, email, role, full_name) VALUES ($1, $2, 'student', 'Foreign Student') RETURNING id`, [auForeign, `${tag}_sf@pragati.test`])).rows[0].id;
  const sForeign = (await pool.query(`INSERT INTO students (user_id, name, full_name, email, enrollment_no, batch) VALUES ($1, 'Foreign Student', 'Foreign Student', $2, $3, '2026') RETURNING id`, [uForeign, `${tag}_sf@pragati.test`, `EF_${tag}`])).rows[0].id;

  let asg1, asg2, asgSub1, asgGrade1, quizId, quizAttemptId, foreignQuizId, projId, spId, psId;

  try {
    const now = new Date();
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 10, 12, 0, 0);
    const dueBeforeLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 5, 12, 0, 0);
    const reviewedAfterLastMonth = new Date(lastMonth.getTime() + 2 * 3600 * 1000); // +2.0h

    asg1 = (await pool.query(
      `INSERT INTO assignments (mentor_id, student_id, title, subject, total_marks, due_date, grace_days, created_at)
       VALUES ($1, $2, $3, 'CS', 100, $4::date, 0, $5) RETURNING id`,
      [m1, s1, `Asg 1 ${tag}`, dueBeforeLastMonth.toISOString().slice(0, 10), lastMonth]
    )).rows[0].id;

    asg2 = (await pool.query(
      `INSERT INTO assignments (mentor_id, student_id, title, subject, total_marks, due_date, grace_days, created_at)
       VALUES ($1, $2, $3, 'CS', 100, $4::date, 0, $5) RETURNING id`,
      [m1, s2, `Asg 2 ${tag}`, dueBeforeLastMonth.toISOString().slice(0, 10), lastMonth]
    )).rows[0].id;

    // Submit only asg1 (late) + grade 80/100 (+2h review time)
    asgSub1 = (await pool.query(
      `INSERT INTO assignment_submissions (assignment_id, student_id, status, submitted_at)
       VALUES ($1, $2, 'Submitted', $3) RETURNING id`,
      [asg1, s1, lastMonth]
    )).rows[0].id;
    asgGrade1 = (await pool.query(
      `INSERT INTO assignment_grades (assignment_id, student_id, score, created_at)
       VALUES ($1, $2, 80, $3) RETURNING id`,
      [asg1, s1, reviewedAfterLastMonth]
    )).rows[0].id;

    // Quiz created by mentor 1, attempted by s2 (batch 2025) today -> 60/100 (pass >= 50)
    quizId = (await pool.query(
      `INSERT INTO assessments (title, type, difficulty, time_limit_minutes, created_by, total_marks, passing_percentage, activity_configuration, archived, status)
       VALUES ($1, 'MCQ', 'Medium', 30, $2, 100, 50, '{"quiz": {}}'::jsonb, FALSE, 'active') RETURNING id`,
      [`Quiz ${tag}`, u1]
    )).rows[0].id;
    quizAttemptId = (await pool.query(
      `INSERT INTO quiz_attempts (assessment_id, student_id, attempt_number, score, started_at, completed_at)
       VALUES ($1, $2, 1, 60, NOW(), NOW()) RETURNING id`,
      [quizId, uS2]
    )).rows[0].id;

    // Foreign quiz owned by mentor 2
    foreignQuizId = (await pool.query(
      `INSERT INTO assessments (title, type, difficulty, time_limit_minutes, created_by, total_marks, passing_percentage, activity_configuration, archived, status)
       VALUES ($1, 'MCQ', 'Medium', 30, $2, 100, 50, '{"quiz": {}}'::jsonb, FALSE, 'active') RETURNING id`,
      [`Foreign Quiz ${tag}`, u2]
    )).rows[0].id;

    // Project & submission for mentor 1
    projId = `proj_${tag}`;
    await pool.query(
      `INSERT INTO mentor_projects (id, title, status, created_by, mentor_user_id)
       VALUES ($1, $2, 'Active', $3, $4)`,
      [projId, `Project ${tag}`, String(u1), u1]
    );
    spId = (await pool.query(
      `INSERT INTO student_projects (student_id, title, mentor_name, status)
       VALUES ($1, $2, $3, 'submitted') RETURNING id`,
      [s1, `Project ${tag}`, `Mentor One ${tag}`]
    )).rows[0].id;
    psId = (await pool.query(
      `INSERT INTO project_submissions (project_id, student_id, github_url, status, submitted_at)
       VALUES ($1, $2, 'https://github.com/test/repo', 'submitted', $3) RETURNING id`,
      [spId, s1, lastMonth]
    )).rows[0].id;

    // 1. Entities endpoint includes mentor's project, mentees, quiz, and batches
    const entRes = createMockRes();
    await getAnalyticsEntities({ user: { id: u1, role: 'mentor' } }, entRes);
    assert.strictEqual(entRes.statusCode, 200);
    assert.ok(entRes.body.data.projects.some((p) => p.id === projId));
    assert.ok(entRes.body.data.assessments.some((a) => a.id === quizId));
    assert.ok(!entRes.body.data.assessments.some((a) => a.id === foreignQuizId), 'Must not expose foreign mentor assessments');
    assert.ok(!entRes.body.data.mentees.some((m) => m.id === sForeign), 'Must not expose foreign mentor students');

    // 2. Global Scope + All Time includes historical (lastMonth) + current submissions & submissionRate
    const allRes = createMockRes();
    await getMentorAnalytics({ user: { id: u1, role: 'mentor' }, query: { period: 'All Time' } }, allRes);
    assert.strictEqual(allRes.statusCode, 200);
    assert.strictEqual(allRes.body.kpis.submissionRate, 50); // 1 of 2 assignments submitted
    assert.strictEqual(allRes.body.kpis.avgScore, 70); // avg(80, 60)
    assert.strictEqual(allRes.body.kpis.avgReviewTime, '2.0h');
    assert.ok(allRes.body.kpis.lateRate === 50 || allRes.body.kpis.lateRate === 100);
    assert.strictEqual(allRes.body.kpis.passRate, 100); // 1 of 1 quiz >= 50
    assert.strictEqual(allRes.body.totalSubmissions, 3); // asg1 + quiz + project submission
    assert.strictEqual(allRes.body.velocity.reduce((a, b) => a + b, 0), 3);

    // 3. Timeframe filter ("This Week") excludes lastMonth submissions and retains today's quiz
    const weekRes = createMockRes();
    await getMentorAnalytics({ user: { id: u1, role: 'mentor' }, query: { period: 'This Week' } }, weekRes);
    assert.strictEqual(weekRes.statusCode, 200);
    assert.strictEqual(weekRes.body.totalSubmissions, 1);
    assert.strictEqual(weekRes.body.kpis.avgScore, 60);

    // 4. Batch filter ("Batch 2025") isolates to s2's quiz
    const batchRes = createMockRes();
    await getMentorAnalytics({ user: { id: u1, role: 'mentor' }, query: { period: 'All Time', batch: 'Batch 2025' } }, batchRes);
    assert.strictEqual(batchRes.statusCode, 200);
    assert.strictEqual(batchRes.body.totalSubmissions, 1);
    assert.strictEqual(batchRes.body.kpis.avgScore, 60);

    // 5. Project scope returns real project submission
    const projRes = createMockRes();
    await getMentorAnalytics({ user: { id: u1, role: 'mentor' }, query: { contextType: 'project', projectId: projId, period: 'All Time' } }, projRes);
    assert.strictEqual(projRes.statusCode, 200);
    assert.strictEqual(projRes.body.totalSubmissions, 1);

    // 6. RBAC & Tenant Isolation: non-mentor -> 403; foreign mentee / foreign assessment -> 404
    const nonMentorRes = createMockRes();
    await getMentorAnalytics({ user: { id: uS1, role: 'student' }, query: {} }, nonMentorRes);
    assert.strictEqual(nonMentorRes.statusCode, 403);

    const foreignMenteeRes = createMockRes();
    await getMentorAnalytics({ user: { id: u1, role: 'mentor' }, query: { contextType: 'mentee', menteeId: String(sForeign) } }, foreignMenteeRes);
    assert.strictEqual(foreignMenteeRes.statusCode, 404);

    const foreignAssessRes = createMockRes();
    await getMentorAnalytics({ user: { id: u1, role: 'mentor' }, query: { contextType: 'assessment', assessmentId: String(foreignQuizId) } }, foreignAssessRes);
    assert.strictEqual(foreignAssessRes.statusCode, 404);

    // 7. Real login JWT shape (userId = auth_users.uuid_id, contextType=global, omitted period -> All Time)
    const uuidLoginRes = createMockRes();
    await getMentorAnalytics({ user: { id: u1, uid: u1, userId: au1.uuid_id, authUserId: au1.id, role: 'mentor' }, query: { contextType: 'global' } }, uuidLoginRes);
    assert.strictEqual(uuidLoginRes.statusCode, 200);
    assert.strictEqual(uuidLoginRes.body.totalSubmissions, 3);
    assert.strictEqual(uuidLoginRes.body.kpis.submissionRate, 50);
  } finally {
    if (psId) await pool.query('DELETE FROM project_submissions WHERE id = $1', [psId]);
    if (spId) await pool.query('DELETE FROM student_projects WHERE id = $1', [spId]);
    if (projId) await pool.query('DELETE FROM mentor_projects WHERE id = $1', [projId]);
    if (quizAttemptId) await pool.query('DELETE FROM quiz_attempts WHERE id = $1', [quizAttemptId]);
    if (quizId) await pool.query('DELETE FROM assessments WHERE id = $1', [quizId]);
    if (foreignQuizId) await pool.query('DELETE FROM assessments WHERE id = $1', [foreignQuizId]);
    if (asgGrade1) await pool.query('DELETE FROM assignment_grades WHERE id = $1', [asgGrade1]);
    if (asgSub1) await pool.query('DELETE FROM assignment_submissions WHERE id = $1', [asgSub1]);
    if (asg1) await pool.query('DELETE FROM assignments WHERE id = $1', [asg1]);
    if (asg2) await pool.query('DELETE FROM assignments WHERE id = $1', [asg2]);
    await pool.query('DELETE FROM students WHERE id = ANY($1::int[])', [[s1, s2, sForeign]]);
    await pool.query('DELETE FROM mentors WHERE id = ANY($1::int[])', [[m1, m2]]);
    await pool.query('DELETE FROM users WHERE id = ANY($1::int[])', [[u1, u2, uS1, uS2, uForeign]]);
    await pool.query('DELETE FROM auth_users WHERE id = ANY($1::int[])', [[au1.id, au2, auS1, auS2, auForeign]]);
  }
});
