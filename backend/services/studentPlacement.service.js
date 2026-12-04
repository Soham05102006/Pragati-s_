import { pool } from '../config/db.js';
import { resolveStudentId } from '../utils/studentProfileIdentity.js';
import { sendNotification } from './notification.service.js';
import { syncRecruitmentProgressToCollege } from './recruitmentStatusSync.service.js';
import { sendTemplatedEmail } from './emailService.js';
import {
  renderApplicationConfirmationEmail,
  renderPlacementStatusEmail,
} from '../templates/placementEmail.js';

const notifyStudentPlacementEmail = async ({ studentId, type, companyName, jobTitle, status, note, applicationId }) => {
  try {
    const sRes = await pool.query(
      `SELECT name, email, user_id FROM students WHERE id = $1 LIMIT 1`,
      [Number(studentId)]
    );
    const student = sRes.rows[0];
    if (!student?.email) return;

    const template =
      type === 'applied'
        ? renderApplicationConfirmationEmail({
          studentName: student.name || 'Student',
          companyName,
          jobTitle,
        })
        : renderPlacementStatusEmail({
          studentName: student.name || 'Student',
          companyName,
          driveTitle: jobTitle,
          status,
          notes: note || '',
        });

    await sendTemplatedEmail({
      to: student.email,
      template,
      module: 'student',
      eventType: type === 'applied' ? 'application_submitted' : 'application_status_updated',
      userId: student.user_id || null,
      idempotencyKey: applicationId ? `job-app:${applicationId}:${type}:${status || 'APPLIED'}` : null,
      metadata: { studentId, applicationId, companyName, jobTitle, status },
    });
  } catch (err) {
    console.warn('[studentPlacement] Placement email deferred:', err.message);
  }
};

const APPLICATION_STATUSES = new Set([
  'APPLIED',
  'SHORTLISTED',
  'ASSESSMENT',
  'TECHNICAL_INTERVIEW',
  'HR_INTERVIEW',
  'SELECTED',
  'REJECTED',
  'WITHDRAWN',
]);

const normalizeUserStudent = async (user) => Number(await resolveStudentId(user));

const getStudentEligibilityProfile = async (studentId) => {
  const result = await pool.query(
    `SELECT cgpa, gpa, department, COALESCE(skills, ARRAY[]::text[]) AS skills
     FROM students WHERE id = $1 LIMIT 1`,
    [Number(studentId)],
  );
  const row = result.rows[0];
  if (!row) return null;
  const numeric = (v) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  return {
    score: numeric(row.cgpa) ?? numeric(row.gpa),
    department: row.department ? String(row.department).trim().toLowerCase() : null,
    skills: Array.isArray(row.skills) ? row.skills.map((s) => String(s).trim().toLowerCase()).filter(Boolean) : [],
  };
};

const departmentMatches = (studentDept, driveDept) => {
  if (!driveDept) return true;
  if (!studentDept) return false;
  const d = String(driveDept).trim().toLowerCase();
  return studentDept === d || studentDept.includes(d) || d.includes(studentDept);
};

const evaluateDriveEligibility = (drive, profile) => {
  const reasons = [];
  const minGpa = Number(drive.minGpa);
  if (Number.isFinite(minGpa) && minGpa > 0) {
    if (profile.score === null || profile.score < minGpa) {
      reasons.push(`Minimum GPA ${minGpa} required`);
    }
  }
  if (!departmentMatches(profile.department, drive.department)) {
    reasons.push(`Department ${drive.department} required`);
  }
  const requiredSkills = Array.isArray(drive.requiredSkills) ? drive.requiredSkills : [];
  const missingSkills = requiredSkills.filter(
    (skill) => !profile.skills.includes(String(skill).trim().toLowerCase()),
  );
  return { eligible: reasons.length === 0, reasons, missingSkills };
};

const applicationDto = (row) => ({
  applicationId: Number(row.id),
  companyName: row.company_name,
  jobTitle: row.job_title,
  jobId: row.job_id,
  status: row.status,
  appliedDate: row.applied_date,
  notes: row.notes,
  history: Array.isArray(row.history) ? row.history : [],
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export async function getPlacementDashboard(user) {
  const studentId = await normalizeUserStudent(user);
  const [applications, interviews, skills, recommendations] = await Promise.all([
    getApplications(studentId),
    getPlacementInterviews(studentId),
    getSkillReadiness(studentId),
    getCareerRecommendations(studentId),
  ]);

  const counts = applications.reduce(
    (acc, application) => {
      acc.total += 1;
      if (['SHORTLISTED', 'ASSESSMENT', 'TECHNICAL_INTERVIEW', 'HR_INTERVIEW', 'SELECTED'].includes(application.status)) acc.shortlisted += 1;
      if (application.status === 'SELECTED') acc.selected += 1;
      if (application.status === 'REJECTED') acc.rejected += 1;
      if (application.status === 'WITHDRAWN') acc.withdrawn += 1;
      return acc;
    },
    { total: 0, shortlisted: 0, selected: 0, rejected: 0, withdrawn: 0 },
  );

  const interviewCounts = interviews.reduce(
    (acc, interview) => {
      acc.total += 1;
      if (interview.status === 'SCHEDULED') acc.scheduled += 1;
      if (interview.status === 'COMPLETED') acc.completed += 1;
      if (interview.status === 'CANCELLED') acc.cancelled += 1;
      return acc;
    },
    { total: 0, scheduled: 0, completed: 0, cancelled: 0 },
  );

  return {
    applications,
    applicationStatistics: counts,
    interviewStatistics: interviewCounts,
    selectionRate: counts.total ? Math.round((counts.selected / counts.total) * 100) : 0,
    upcomingInterviews: interviews
      .filter((interview) => new Date(interview.dateTime).getTime() >= Date.now() && interview.status !== 'CANCELLED')
      .slice(0, 5),
    skillReadiness: skills,
    careerRecommendations: recommendations,
    analytics: await getPlacementAnalytics(studentId),
  };
}

const normalizeDriveStageToAppStatus = (stage, currentStage) => {
  const raw = String(stage || currentStage || 'applied').trim().toLowerCase();
  if (['selected', 'hired', 'offered'].includes(raw)) return 'SELECTED';
  if (['rejected', 'declined'].includes(raw)) return 'REJECTED';
  if (raw === 'withdrawn') return 'WITHDRAWN';
  if (['hr_interview', 'hr'].includes(raw)) return 'HR_INTERVIEW';
  if (['interview', 'interviews', 'technical_interview'].includes(raw)) return 'TECHNICAL_INTERVIEW';
  if (['assessment', 'training'].includes(raw)) return 'ASSESSMENT';
  if (['shortlisted', 'shortlist'].includes(raw)) return 'SHORTLISTED';
  return 'APPLIED';
};

const sdpApplicationDto = (row) => ({
  applicationId: `sdp_${row.id}`,
  driveProgressId: Number(row.id),
  driveId: Number(row.drive_id),
  companyName: row.company_name,
  jobTitle: row.job_title,
  jobId: `DRIVE-${row.drive_id}`,
  status: normalizeDriveStageToAppStatus(row.stage, row.current_stage),
  appliedDate: row.created_at,
  notes: row.stage ? `Drive stage: ${row.stage}` : null,
  history: [],
  source: 'recruitment_drive',
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export async function getApplications(studentId, filters = {}) {
  const values = [Number(studentId)];
  const clauses = ['student_id = $1'];
  let filterStatus = null;
  let searchTerm = null;

  if (filters.status) {
    const status = String(filters.status).toUpperCase();
    if (!APPLICATION_STATUSES.has(status)) {
      const error = new Error('Invalid application status');
      error.statusCode = 400;
      throw error;
    }
    filterStatus = status;
    values.push(status);
    clauses.push(`status = $${values.length}`);
  }

  if (filters.search) {
    searchTerm = String(filters.search).trim().toLowerCase();
    values.push(`%${searchTerm}%`);
    clauses.push(`(company_name ILIKE $${values.length} OR job_title ILIKE $${values.length})`);
  }

  const [jobAppsRes, sdpRes] = await Promise.all([
    pool.query(
      `SELECT id, company_name, job_title, job_id, status, applied_date, notes, history, created_at, updated_at
       FROM job_applications
       WHERE ${clauses.join(' AND ')}
       ORDER BY created_at DESC, id DESC`,
      values,
    ),
    pool.query(
      `SELECT sdp.id, sdp.drive_id, sdp.stage, sdp.current_stage, sdp.created_at, sdp.updated_at,
              COALESCE(c.name, 'Company') AS company_name,
              COALESCE(rd.job_title, rd.title, 'Recruitment Drive') AS job_title
       FROM student_drive_progress sdp
       JOIN recruitment_drives rd ON rd.id = sdp.drive_id
       LEFT JOIN companies c ON c.id = COALESCE(sdp.company_id, rd.company_id)
       WHERE sdp.student_id = $1
       ORDER BY sdp.created_at DESC, sdp.id DESC`,
      [Number(studentId)],
    ),
  ]);

  let sdpApps = sdpRes.rows.map(sdpApplicationDto);
  if (filterStatus) {
    sdpApps = sdpApps.filter((a) => a.status === filterStatus);
  }
  if (searchTerm) {
    sdpApps = sdpApps.filter(
      (a) =>
        a.companyName.toLowerCase().includes(searchTerm) ||
        a.jobTitle.toLowerCase().includes(searchTerm),
    );
  }

  return [...sdpApps, ...jobAppsRes.rows.map(applicationDto)].sort(
    (a, b) => new Date(b.appliedDate || b.createdAt).getTime() - new Date(a.appliedDate || a.createdAt).getTime(),
  );
}

export async function getApplicationById(studentId, applicationId) {
  const result = await pool.query(
    `SELECT id, company_name, job_title, job_id, status, applied_date, notes, history, created_at, updated_at
     FROM job_applications WHERE id = $1 AND student_id = $2 LIMIT 1`,
    [Number(applicationId), Number(studentId)],
  );
  if (!result.rows[0]) {
    const error = new Error('Application not found');
    error.statusCode = 404;
    throw error;
  }
  const createdApp = applicationDto(result.rows[0]);
  notifyStudentPlacementEmail({
    studentId,
    type: 'applied',
    companyName,
    jobTitle,
    status: 'APPLIED',
    applicationId: createdApp.applicationId,
  }).catch(() => { });
  return createdApp;
}

export async function createApplication(studentId, payload) {
  const companyName = String(payload?.companyName || '').trim();
  const jobTitle = String(payload?.jobTitle || '').trim();
  const jobId = payload?.jobId ? String(payload.jobId).trim() : null;
  const notes = payload?.notes ? String(payload.notes).trim() : null;

  if (!companyName || !jobTitle) {
    const error = new Error('companyName and jobTitle are required');
    error.statusCode = 400;
    throw error;
  }

  const existing = await pool.query(
    `SELECT 1 FROM job_applications
     WHERE student_id = $1
       AND LOWER(company_name) = LOWER($2)
       AND LOWER(job_title) = LOWER($3)
       AND status NOT IN ('WITHDRAWN', 'REJECTED')
     LIMIT 1`,
    [Number(studentId), companyName, jobTitle],
  );
  if (existing.rows[0]) {
    const error = new Error('An active application already exists for this company and position');
    error.statusCode = 409;
    throw error;
  }

  const history = JSON.stringify([
    { status: 'APPLIED', changedAt: new Date().toISOString(), note: 'Application submitted' },
  ]);
  const result = await pool.query(
    `INSERT INTO job_applications (student_id, company_name, job_title, job_id, status, applied_date, notes, history)
     VALUES ($1, $2, $3, $4, 'APPLIED', COALESCE($5::timestamptz, NOW()), $6, $7::jsonb)
     RETURNING id, company_name, job_title, job_id, status, applied_date, notes, history, created_at, updated_at`,
    [Number(studentId), companyName, jobTitle, jobId, payload?.appliedDate || null, notes, history],
  );
  const createdApp = applicationDto(result.rows[0]);
  notifyStudentPlacementEmail({
    studentId,
    type: 'applied',
    companyName,
    jobTitle,
    status: 'APPLIED',
    applicationId: createdApp.applicationId,
  }).catch(() => { });
  return createdApp;
}

export async function updateApplicationStatus(studentId, applicationId, status, note = '') {
  const targetStatus = String(status || '').toUpperCase();
  if (!APPLICATION_STATUSES.has(targetStatus)) {
    const error = new Error('Invalid application status');
    error.statusCode = 400;
    throw error;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const current = await client.query(
      `SELECT id, status, history FROM job_applications WHERE id = $1 AND student_id = $2 FOR UPDATE`,
      [Number(applicationId), Number(studentId)],
    );
    if (!current.rows[0]) {
      const error = new Error('Application not found');
      error.statusCode = 404;
      throw error;
    }

    if (current.rows[0].status === targetStatus) {
      await client.query('ROLLBACK');
      return getApplicationById(studentId, applicationId);
    }

    const history = Array.isArray(current.rows[0].history) ? current.rows[0].history : [];
    history.push({
      status: targetStatus,
      previousStatus: current.rows[0].status,
      changedAt: new Date().toISOString(),
      note: String(note || '').trim() || `Status updated to ${targetStatus}`,
    });

    const updated = await client.query(
      `UPDATE job_applications SET status = $1, history = $2::jsonb, updated_at = NOW()
       WHERE id = $3 AND student_id = $4
       RETURNING id, company_name, job_title, job_id, status, applied_date, notes, history, created_at, updated_at`,
      [targetStatus, JSON.stringify(history), Number(applicationId), Number(studentId)],
    );
    await client.query('COMMIT');
    const updatedApp = applicationDto(updated.rows[0]);
    notifyStudentPlacementEmail({
      studentId,
      type: 'status',
      companyName: updatedApp.companyName,
      jobTitle: updatedApp.jobTitle,
      status: targetStatus,
      note,
      applicationId: updatedApp.applicationId,
    }).catch(() => { });
    return updatedApp;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function withdrawApplication(studentId, applicationId) {
  return updateApplicationStatus(studentId, applicationId, 'WITHDRAWN', 'Application withdrawn by student');
}

export async function getPlacementInterviews(studentId, filters = {}) {
  const params = [Number(studentId)];
  let statusClause = '';
  let normalizedFilterStatus = null;
  if (filters.status && String(filters.status).toLowerCase() !== 'all') {
    normalizedFilterStatus = String(filters.status).toUpperCase();
    params.push(normalizedFilterStatus);
    statusClause = `AND status = $${params.length}`;
  }

  const [placementRes, companyRes] = await Promise.all([
    pool.query(
      `SELECT id, application_id, company_name, job_title, date_time, location, type, status, feedback, score,
              created_at, updated_at
       FROM placement_interviews
       WHERE student_id = $1 ${statusClause}
       ORDER BY date_time ASC, id ASC`,
      params,
    ),
    pool.query(
      `SELECT i.id, i.application_id, COALESCE(c.name, 'Company') AS company_name,
              COALESCE(rd.job_title, rd.title, i.title, 'Interview') AS job_title,
              i.scheduled_at AS date_time, i.meeting_link AS location,
              COALESCE(i.interview_type, 'Technical') AS type,
              UPPER(COALESCE(i.status, 'SCHEDULED')) AS status,
              i.feedback, NULL::numeric AS score, i.created_at, i.updated_at
       FROM interviews i
       LEFT JOIN student_drive_progress sdp ON sdp.id = i.application_id
       LEFT JOIN recruitment_drives rd ON rd.id = COALESCE(i.drive_id, sdp.drive_id)
       LEFT JOIN companies c ON c.id = rd.company_id
       WHERE COALESCE(i.student_id, sdp.student_id) = $1
       ORDER BY i.scheduled_at ASC NULLS LAST, i.id ASC`,
      [Number(studentId)],
    ),
  ]);

  const mapRow = (row, prefix = '') => {
    const dateTime = new Date(row.date_time);
    const joinableAt = new Date(dateTime.getTime() - 15 * 60 * 1000);
    return {
      interviewId: prefix ? `${prefix}${row.id}` : Number(row.id),
      applicationId: row.application_id ? Number(row.application_id) : null,
      companyName: row.company_name,
      jobTitle: row.job_title,
      dateTime: row.date_time,
      location: row.location,
      type: row.type,
      status: row.status,
      feedback: row.feedback,
      score: row.score == null ? null : Number(row.score),
      joinable: Date.now() >= joinableAt.getTime() && Date.now() <= dateTime.getTime() + 2 * 60 * 60 * 1000 && row.status !== 'CANCELLED',
      joinableAt: Number.isNaN(joinableAt.getTime()) ? null : joinableAt.toISOString(),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  };

  let companyInterviews = companyRes.rows.map((r) => mapRow(r, 'int_'));
  if (normalizedFilterStatus) {
    companyInterviews = companyInterviews.filter((i) => i.status === normalizedFilterStatus);
  }
  return [...companyInterviews, ...placementRes.rows.map((r) => mapRow(r))];
}

export async function getSkillReadiness(studentId) {
  const result = await pool.query(
    `SELECT id, skill_name, current_score, target_score, priority, category, last_evaluated_at
     FROM skill_readiness WHERE student_id = $1
     ORDER BY CASE priority WHEN 'HIGH' THEN 1 WHEN 'MEDIUM' THEN 2 ELSE 3 END, current_score ASC, skill_name ASC`,
    [Number(studentId)],
  );
  return result.rows.map((row) => ({
    id: Number(row.id),
    skillName: row.skill_name,
    currentScore: Number(row.current_score),
    targetScore: Number(row.target_score),
    gap: Math.max(Number(row.target_score) - Number(row.current_score), 0),
    priority: row.priority,
    category: row.category,
    lastEvaluatedAt: row.last_evaluated_at,
  }));
}

export async function getSkillGaps(studentId) {
  const skills = await getSkillReadiness(studentId);
  return skills.filter((skill) => skill.gap > 0);
}

export async function getCareerRecommendations(studentId) {
  const result = await pool.query(
    `SELECT id, title, priority, reason, current_state, target_state, recommended_action, created_at, updated_at
     FROM career_recommendations WHERE student_id = $1 ORDER BY created_at DESC, id DESC`,
    [Number(studentId)],
  );
  return result.rows.map((row) => ({
    id: Number(row.id),
    title: row.title,
    priority: row.priority,
    reason: row.reason,
    currentState: row.current_state,
    targetState: row.target_state,
    recommendedAction: row.recommended_action,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export async function getPlacementAnalytics(studentId) {
  const [allApplications, allInterviews, skillSummary] = await Promise.all([
    getApplications(studentId),
    getPlacementInterviews(studentId),
    pool.query(
      `SELECT COALESCE(AVG(current_score),0)::numeric AS average_score,
              COUNT(*) FILTER (WHERE current_score < target_score)::int AS gaps
       FROM skill_readiness WHERE student_id = $1`,
      [Number(studentId)],
    ),
  ]);

  const apps = allApplications.reduce(
    (acc, a) => {
      acc.total += 1;
      if (['SHORTLISTED', 'ASSESSMENT', 'TECHNICAL_INTERVIEW', 'HR_INTERVIEW', 'SELECTED'].includes(a.status)) acc.shortlisted += 1;
      if (a.status === 'SELECTED') acc.selected += 1;
      if (a.status === 'REJECTED') acc.rejected += 1;
      if (a.status === 'WITHDRAWN') acc.withdrawn += 1;
      return acc;
    },
    { total: 0, shortlisted: 0, selected: 0, rejected: 0, withdrawn: 0 },
  );
  const rounds = allInterviews.reduce(
    (acc, i) => {
      acc.total += 1;
      if (i.status === 'COMPLETED') acc.completed += 1;
      if (['SCHEDULED', 'CONFIRMED', 'INVITED'].includes(i.status)) acc.scheduled += 1;
      return acc;
    },
    { total: 0, completed: 0, scheduled: 0 },
  );
  const skills = skillSummary.rows[0];
  return {
    applications: {
      total: Number(apps.total),
      shortlisted: Number(apps.shortlisted),
      selected: Number(apps.selected),
      rejected: Number(apps.rejected),
      withdrawn: Number(apps.withdrawn),
    },
    interviews: {
      total: Number(rounds.total),
      scheduled: Number(rounds.scheduled),
      completed: Number(rounds.completed),
    },
    skills: {
      averageScore: Number(skills.average_score || 0),
      gapCount: Number(skills.gaps || 0),
    },
    conversionRates: {
      shortlistConversionRate: Number(apps.total) ? Math.round((Number(apps.shortlisted) / Number(apps.total)) * 100) : 0,
      selectionConversionRate: Number(apps.total) ? Math.round((Number(apps.selected) / Number(apps.total)) * 100) : 0,
    },
  };
}

export async function getStudentPlacementDashboard(user) {
  return getPlacementDashboard(user);
}

export async function getAvailableDrives(studentId) {
  const result = await pool.query(
    `SELECT
       rd.id AS "driveId",
       rd.company_id AS "companyId",
       c.name AS "companyName",
       c.industry AS "industry",
       COALESCE(rd.job_title, rd.title) AS "jobTitle",
       rd.department AS "department",
       rd.min_gpa AS "minGpa",
       COALESCE(rd.required_skills, ARRAY[]::text[]) AS "requiredSkills",
       rd.salary_package AS "salaryPackage",
       COALESCE(rd.work_mode, 'Onsite') AS "workMode",
       rd.location AS "location",
       COALESCE(rd.deadline, rd.application_deadline) AS "deadline",
       UPPER(rd.status) AS "status",
       sdp.id AS "applicationId",
       sdp.stage AS "applicationStage",
       (sdp.id IS NOT NULL) AS "hasApplied"
     FROM recruitment_drives rd
     JOIN companies c ON c.id = rd.company_id
     LEFT JOIN student_drive_progress sdp
       ON sdp.drive_id = rd.id AND sdp.student_id = $1
     WHERE LOWER(COALESCE(rd.status, '')) = 'active'
       AND COALESCE(rd.frozen, false) = false
       AND LOWER(COALESCE(c.status, '')) = 'approved'
     ORDER BY rd.created_at DESC, rd.id DESC`,
    [Number(studentId)],
  );

  const profile = await getStudentEligibilityProfile(studentId);

  return result.rows
    .map((row) => {
      const eligibility = evaluateDriveEligibility(row, profile || { score: null, department: null, skills: [] });
      return {
        ...row,
        driveId: Number(row.driveId),
        companyId: Number(row.companyId),
        applicationId: row.applicationId ? Number(row.applicationId) : null,
        hasApplied: Boolean(row.hasApplied),
        eligible: eligibility.eligible,
        ineligibilityReasons: eligibility.reasons,
        missingSkills: eligibility.missingSkills,
      };
    })
    .filter((drive) => drive.eligible || drive.hasApplied);
}

export async function applyToRecruitmentDrive(studentId, driveId) {
  const parsedDriveId = Number(driveId);
  if (!Number.isInteger(parsedDriveId) || parsedDriveId <= 0) {
    const error = new Error('A valid driveId is required');
    error.statusCode = 400;
    throw error;
  }

  const client = await pool.connect();
  let inserted = null;
  let companyUserId = null;
  let companyName = null;
  let jobTitle = null;
  let studentName = null;

  try {
    await client.query('BEGIN');

    const driveRes = await client.query(
      `SELECT rd.id, rd.company_id, COALESCE(rd.job_title, rd.title, 'Software Engineer') AS job_title,
              rd.status, COALESCE(rd.frozen, false) AS frozen,
              rd.min_gpa, rd.department, COALESCE(rd.required_skills, ARRAY[]::text[]) AS required_skills,
              LOWER(COALESCE(c.status, '')) AS company_status,
              c.name AS company_name, c.user_id AS company_user_id
       FROM recruitment_drives rd
       JOIN companies c ON c.id = rd.company_id
       WHERE rd.id = $1
       FOR UPDATE OF rd`,
      [parsedDriveId],
    );

    if (!driveRes.rows[0]) {
      const error = new Error('Recruitment drive not found');
      error.statusCode = 404;
      throw error;
    }

    const drive = driveRes.rows[0];
    if (String(drive.status || '').toLowerCase() !== 'active' || drive.frozen) {
      const error = new Error('This recruitment drive is not accepting applications');
      error.statusCode = 409;
      throw error;
    }

    if (String(drive.company_status || '') !== 'approved') {
      const error = new Error('This company is not currently accepting applications');
      error.statusCode = 403;
      throw error;
    }

    const profile = await getStudentEligibilityProfile(studentId);
    const eligibility = evaluateDriveEligibility(
      {
        minGpa: drive.min_gpa,
        department: drive.department,
        requiredSkills: drive.required_skills,
      },
      profile || { score: null, department: null, skills: [] },
    );
    if (!eligibility.eligible) {
      const error = new Error(`You are not eligible for this drive: ${eligibility.reasons.join('; ')}`);
      error.statusCode = 403;
      throw error;
    }

    const studentRes = await client.query(
      `SELECT id, college_id, COALESCE(NULLIF(full_name, ''), name, email) AS student_name
       FROM students
       WHERE id = $1
       LIMIT 1`,
      [Number(studentId)],
    );
    if (!studentRes.rows[0]) {
      const error = new Error('Student profile not found');
      error.statusCode = 404;
      throw error;
    }

    const student = studentRes.rows[0];
    studentName = student.student_name;
    companyUserId = drive.company_user_id ? Number(drive.company_user_id) : null;
    companyName = drive.company_name;
    jobTitle = drive.job_title;

    const existing = await client.query(
      `SELECT id FROM student_drive_progress
       WHERE student_id = $1 AND drive_id = $2
       LIMIT 1`,
      [Number(studentId), parsedDriveId],
    );
    if (existing.rows[0]) {
      const error = new Error('You have already applied to this recruitment drive');
      error.statusCode = 409;
      throw error;
    }

    const progressRes = await client.query(
      `INSERT INTO student_drive_progress (
         student_id, drive_id, company_id, college_id,
         stage, current_stage, created_at, updated_at
       )
       VALUES ($1, $2, $3, $4, 'applied', 'application', NOW(), NOW())
       RETURNING id, student_id AS "studentId", drive_id AS "driveId",
                 company_id AS "companyId", college_id AS "collegeId",
                 stage, current_stage AS "currentStage", created_at AS "createdAt"`,
      [Number(studentId), parsedDriveId, drive.company_id, student.college_id],
    );
    inserted = progressRes.rows[0];

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  if (companyUserId) {
    try {
      await sendNotification({
        userIds: [companyUserId],
        title: `New Drive Application: ${jobTitle}`,
        message: `${studentName || 'A student'} applied to ${jobTitle} (${companyName}).`,
        type: 'platform_announcement',
        linkUrl: '/company/candidates',
        sendEmail: false,
        sendPush: false,
      });
    } catch (notifyErr) {
      console.warn('Drive application notification failed:', notifyErr.message);
    }
  }

  return inserted;
}

export async function getStudentOffers(studentId) {
  const result = await pool.query(
    `SELECT
       o.id AS "offerId",
       o.drive_id AS "driveId",
       COALESCE(o.company_id, rd.company_id) AS "companyId",
       COALESCE(c.name, 'Company') AS "companyName",
       COALESCE(o.job_title, rd.job_title, rd.title, 'Software Engineer') AS "jobTitle",
       COALESCE(o.package, o.salary) AS "package",
       COALESCE(o.offer_status, UPPER(o.status), 'PENDING') AS "status",
       o.offer_letter_number AS "offerLetterNumber",
       o.offer_letter_url AS "offerLetterUrl",
       TO_CHAR(o.joining_date, 'YYYY-MM-DD') AS "joiningDate",
       o.created_at AS "createdAt",
       o.updated_at AS "updatedAt"
     FROM offers o
     LEFT JOIN recruitment_drives rd ON rd.id = o.drive_id
     LEFT JOIN companies c ON c.id = COALESCE(o.company_id, rd.company_id)
     WHERE o.student_id = $1
     ORDER BY o.created_at DESC, o.id DESC`,
    [Number(studentId)],
  );

  return result.rows.map((row) => ({
    ...row,
    offerId: Number(row.offerId),
    driveId: row.driveId ? Number(row.driveId) : null,
    companyId: row.companyId ? Number(row.companyId) : null,
  }));
}

export async function respondToOffer(studentId, offerId, decision) {
  const parsedOfferId = Number(offerId);
  if (!Number.isInteger(parsedOfferId) || parsedOfferId <= 0) {
    const error = new Error('A valid offerId is required');
    error.statusCode = 400;
    throw error;
  }

  const normalizedDecision = String(decision || '').trim().toUpperCase();
  if (!['ACCEPTED', 'DECLINED'].includes(normalizedDecision)) {
    const error = new Error('Offer decision must be ACCEPTED or DECLINED');
    error.statusCode = 400;
    throw error;
  }

  const client = await pool.connect();
  let updatedOffer = null;
  let companyUserId = null;
  let collegeUserId = null;
  let companyName = null;
  let studentName = null;

  try {
    await client.query('BEGIN');

    const offerRes = await client.query(
      `SELECT o.*,
              COALESCE(o.company_id, rd.company_id) AS resolved_company_id,
              c.name AS company_name,
              c.user_id AS company_user_id,
              s.college_id AS student_college_id,
              COALESCE(NULLIF(s.full_name, ''), s.name, s.email) AS student_name,
              col_u.id AS college_user_id
       FROM offers o
       LEFT JOIN recruitment_drives rd ON rd.id = o.drive_id
       LEFT JOIN companies c ON c.id = COALESCE(o.company_id, rd.company_id)
       LEFT JOIN students s ON s.id = o.student_id
       LEFT JOIN colleges col ON col.id = s.college_id
       LEFT JOIN users col_u ON col_u.auth_user_id = col.user_id
       WHERE o.id = $1 AND o.student_id = $2
       FOR UPDATE OF o`,
      [parsedOfferId, Number(studentId)],
    );

    if (!offerRes.rows[0]) {
      const error = new Error('Offer not found');
      error.statusCode = 404;
      throw error;
    }

    const offer = offerRes.rows[0];
    const currentStatus = String(offer.offer_status || offer.status || 'PENDING').toUpperCase();
    if (['ACCEPTED', 'DECLINED', 'REVOKED', 'EXPIRED'].includes(currentStatus)) {
      const error = new Error(`Offer has already been ${currentStatus.toLowerCase()} and cannot be changed`);
      error.statusCode = 409;
      throw error;
    }

    const statusLower = normalizedDecision.toLowerCase();
    const updateRes = await client.query(
      `UPDATE offers
       SET status = $2,
           offer_status = $3,
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [parsedOfferId, statusLower, normalizedDecision],
    );
    updatedOffer = updateRes.rows[0];

    companyName = offer.company_name || null;
    companyUserId = offer.company_user_id ? Number(offer.company_user_id) : null;
    collegeUserId = offer.college_user_id ? Number(offer.college_user_id) : null;
    studentName = offer.student_name || 'Student';

    if (normalizedDecision === 'ACCEPTED') {
      await client.query(
        `UPDATE students
         SET placement_status = 'Placed',
             placed_at = COALESCE($2, placed_at),
             package = COALESCE($3, package),
             updated_at = NOW()
         WHERE id = $1`,
        [Number(studentId), companyName, offer.package || offer.salary || null],
      );

      if (offer.drive_id) {
        await client.query(
          `UPDATE student_drive_progress
           SET stage = 'selected', current_stage = 'selection', updated_at = NOW()
           WHERE student_id = $1 AND drive_id = $2`,
          [Number(studentId), offer.drive_id],
        );
      }

      if (offer.resolved_company_id) {
        await syncRecruitmentProgressToCollege(client, {
          studentIds: [Number(studentId)],
          companyId: offer.resolved_company_id,
          stage: 'Selected',
          round: 'Offer Accepted',
        });
      }
    } else {
      if (offer.drive_id) {
        await client.query(
          `UPDATE student_drive_progress
           SET stage = 'declined', updated_at = NOW()
           WHERE student_id = $1 AND drive_id = $2`,
          [Number(studentId), offer.drive_id],
        );
      }
      if (offer.resolved_company_id) {
        await syncRecruitmentProgressToCollege(client, {
          studentIds: [Number(studentId)],
          companyId: offer.resolved_company_id,
          stage: 'declined',
          round: 'Offer Declined',
        });
      }
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  const notifyTargets = [companyUserId, collegeUserId].filter((id) => Number.isInteger(id) && id > 0);
  if (notifyTargets.length > 0) {
    try {
      await sendNotification({
        userIds: notifyTargets,
        title: `Offer ${normalizedDecision}: ${updatedOffer.job_title || 'Placement Offer'}`,
        message: `${studentName} has ${normalizedDecision.toLowerCase()} the offer${companyName ? ` from ${companyName}` : ''}.`,
        type: 'platform_announcement',
        linkUrl: '/company/offers',
        sendEmail: false,
        sendPush: false,
      });
    } catch (notifyErr) {
      console.warn('Offer response notification failed:', notifyErr.message);
    }
  }

  return {
    offerId: Number(updatedOffer.id),
    driveId: updatedOffer.drive_id ? Number(updatedOffer.drive_id) : null,
    companyId: updatedOffer.company_id ? Number(updatedOffer.company_id) : null,
    status: updatedOffer.offer_status || normalizedDecision,
    jobTitle: updatedOffer.job_title,
    package: updatedOffer.package || updatedOffer.salary,
    updatedAt: updatedOffer.updated_at,
  };
}

export default {
  getPlacementDashboard,
  getApplications,
  getApplicationById,
  createApplication,
  updateApplicationStatus,
  withdrawApplication,
  getPlacementInterviews,
  getSkillReadiness,
  getSkillGaps,
  getCareerRecommendations,
  getPlacementAnalytics,
  getStudentPlacementDashboard,
  getAvailableDrives,
  applyToRecruitmentDrive,
  getStudentOffers,
  respondToOffer,
};
