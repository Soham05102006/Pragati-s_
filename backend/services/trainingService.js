import { randomUUID } from 'node:crypto';
import { pool } from '../config/db.js';
import { sendNotification } from './notification.service.js';

const notFoundError = (message = 'Training not found') => {
  const err = new Error(message);
  err.status = 404;
  return err;
};

class TrainingService {
  static async getTrainingPrograms(companyId, filters = {}) {
    const { status, mentorId = null, limit = 10, offset = 0 } = filters;
    const parsedLimit = Math.max(1, Math.min(100, parseInt(limit, 10) || 10));
    const parsedOffset = Math.max(0, parseInt(offset, 10) || 0);

    const conditions = [];
    const params = [];

    if (companyId !== null && companyId !== undefined) {
      params.push(companyId);
      conditions.push(`t.company_id = $${params.length}`);
    }
    if (mentorId !== null && mentorId !== undefined) {
      params.push(Number(mentorId));
      conditions.push(`t.mentor_id = $${params.length}`);
    }
    if (status) {
      params.push(String(status).toUpperCase());
      conditions.push(`t.status = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const countRes = await pool.query(`SELECT COUNT(*)::int AS total FROM trainings t ${whereClause}`, params);
    const total = countRes.rows[0]?.total || 0;

    const queryParams = [...params, parsedLimit, parsedOffset];
    const query = `
      SELECT
        t.training_id AS "trainingId",
        t.title,
        t.description,
        t.duration,
        t.start_date AS "startDate",
        t.end_date AS "endDate",
        t.status,
        m.id AS "mentorId",
        COALESCE(u.full_name, m.name) AS "mentorName",
        COALESCE(u.email, m.email) AS "mentorEmail",
        COUNT(tp.progress_id)::int AS "candidatesEnrolled",
        COALESCE(ROUND(AVG(tp.attendance)), 0)::int AS "attendancePercentage",
        COALESCE(ROUND(AVG(tp.readiness_score)), 0)::int AS "completionPercentage"
      FROM trainings t
      LEFT JOIN mentors m ON t.mentor_id = m.id
      LEFT JOIN users u ON m.user_id = u.id
      LEFT JOIN training_progress tp ON t.training_id = tp.training_id
      ${whereClause}
      GROUP BY t.training_id, m.id, u.full_name, u.email, m.name, m.email
      ORDER BY t.created_at DESC
      LIMIT $${queryParams.length - 1} OFFSET $${queryParams.length}
    `;

    const res = await pool.query(query, queryParams);
    const data = res.rows.map((r) => ({
      trainingId: r.trainingId,
      title: r.title,
      description: r.description,
      duration: r.duration,
      status: r.status,
      mentorAssigned: Boolean(r.mentorId),
      mentor: r.mentorId
        ? {
            mentorId: r.mentorId,
            name: r.mentorName || '',
            email: r.mentorEmail || '',
          }
        : null,
      candidatesEnrolled: r.candidatesEnrolled,
      completionPercentage: r.completionPercentage,
      attendancePercentage: r.attendancePercentage,
      startDate: r.startDate,
      endDate: r.endDate,
    }));

    return {
      data,
      pagination: {
        total,
        limit: parsedLimit,
        offset: parsedOffset,
      },
    };
  }

  static async getTrainingById(trainingId, companyId, { mentorId = null } = {}) {
    const params = [trainingId];
    let scopeClause = '';
    if (companyId !== null && companyId !== undefined) {
      params.push(companyId);
      scopeClause += ` AND t.company_id = $${params.length}`;
    }
    if (mentorId !== null && mentorId !== undefined) {
      params.push(Number(mentorId));
      scopeClause += ` AND t.mentor_id = $${params.length}`;
    }

    const res = await pool.query(
      `SELECT
         t.training_id AS "trainingId",
         t.title,
         t.description,
         t.duration,
         t.start_date AS "startDate",
         t.end_date AS "endDate",
         t.status,
         m.id AS "mentorId",
         COALESCE(u.full_name, m.name) AS "mentorName",
         COALESCE(u.email, m.email) AS "mentorEmail",
         COUNT(tp.progress_id)::int AS "enrolledCandidates"
       FROM trainings t
       LEFT JOIN mentors m ON t.mentor_id = m.id
       LEFT JOIN users u ON m.user_id = u.id
       LEFT JOIN training_progress tp ON t.training_id = tp.training_id
       WHERE t.training_id = $1${scopeClause}
       GROUP BY t.training_id, m.id, u.full_name, u.email, m.name, m.email`,
      params
    );

    const row = res.rows[0];
    if (!row) throw notFoundError();

    return {
      trainingId: row.trainingId,
      title: row.title,
      description: row.description,
      duration: row.duration,
      startDate: row.startDate,
      endDate: row.endDate,
      mentor: row.mentorId
        ? { mentorId: row.mentorId, name: row.mentorName || '', email: row.mentorEmail || '' }
        : null,
      enrolledCandidates: row.enrolledCandidates,
      status: row.status,
    };
  }

  static async getTrainingStats(companyId, { mentorId = null } = {}) {
    const conditions = [];
    const params = [];
    if (companyId !== null && companyId !== undefined) {
      params.push(companyId);
      conditions.push(`t.company_id = $${params.length}`);
    }
    if (mentorId !== null && mentorId !== undefined) {
      params.push(Number(mentorId));
      conditions.push(`t.mentor_id = $${params.length}`);
    }
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const res = await pool.query(
      `SELECT
         COUNT(DISTINCT t.training_id)::int AS "programCount",
         COALESCE(ROUND(AVG(tp.readiness_score)), 0)::int AS "completionRate",
         COALESCE(ROUND(AVG(tp.attendance)), 0)::int AS "attendanceRate",
         COALESCE(ROUND(AVG(tp.engagement_score)::numeric, 1), 0)::text AS "engagementScore",
         COALESCE(ROUND(AVG(tp.readiness_score)), 0)::int AS "jobReadiness"
       FROM trainings t
       LEFT JOIN training_progress tp ON tp.training_id = t.training_id
       ${whereClause}`,
      params
    );

    const row = res.rows[0] || {};
    return {
      programCount: row.programCount || 0,
      completionRate: Number(row.completionRate || 0),
      attendanceRate: Number(row.attendanceRate || 0),
      engagementScore: String(row.engagementScore || '0.0'),
      jobReadiness: Number(row.jobReadiness || 0),
      trends: {
        completion: '0%',
        attendance: '0%',
        engagement: '0.0',
        readiness: '0%',
      },
    };
  }

  static async getProgressAnalytics(trainingId, companyId, options = {}) {
    const training = await TrainingService.getTrainingById(trainingId, companyId, options);

    const progressRes = await pool.query(
      `SELECT
         tp.candidate_id AS id,
         COALESCE(NULLIF(s.full_name, ''), s.name, 'Student') AS name,
         s.email,
         tp.attendance,
         tp.assignment_score AS "assignmentScore",
         tp.engagement_score AS "engagementScore",
         tp.readiness_score AS "readinessScore",
         tp.status
       FROM training_progress tp
       JOIN students s ON s.id = tp.candidate_id
       WHERE tp.training_id = $1`,
      [trainingId]
    );

    const rows = progressRes.rows;
    const totalCandidates = rows.length;
    const completedCount = rows.filter((r) => r.status === 'COMPLETED').length;
    const attendanceRate = totalCandidates > 0
      ? Math.round(rows.reduce((sum, r) => sum + Number(r.attendance || 0), 0) / totalCandidates)
      : 0;
    const engagementScore = totalCandidates > 0
      ? Number((rows.reduce((sum, r) => sum + Number(r.engagementScore || 0), 0) / totalCandidates).toFixed(1))
      : 0;

    const scores = rows.map((r) => r.assignmentScore).filter((s) => s !== null && s !== undefined).map(Number);
    const avgScore = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
    const highestScore = scores.length > 0 ? Math.max(...scores) : 0;
    const lowestScore = scores.length > 0 ? Math.min(...scores) : 0;

    let mentorFeedback = null;
    try {
      const fbRes = await pool.query(
        `SELECT feedback FROM mentor_feedback WHERE training_id = $1 ORDER BY created_at DESC LIMIT 1`,
        [trainingId]
      );
      mentorFeedback = fbRes.rows[0]?.feedback || null;
    } catch {
      mentorFeedback = null;
    }

    const atRiskCandidates = rows
      .filter((r) => Number(r.attendance || 0) < 60 || Number(r.readinessScore || 0) < 50)
      .map((r) => ({ id: r.id, name: r.name, email: r.email, attendance: r.attendance, status: r.status }));

    return {
      trainingId,
      title: training.title,
      totalCandidates,
      completionPercentage: totalCandidates > 0 ? Math.round((completedCount / totalCandidates) * 100) : 0,
      attendanceRate,
      assignmentSubmissions: {
        completed: scores.length,
        pending: Math.max(0, totalCandidates - scores.length),
      },
      engagementScore,
      performanceMetrics: {
        average: avgScore,
        highest: highestScore,
        lowest: lowestScore,
      },
      mentorFeedback,
      atRiskCandidates,
    };
  }

  static async assignMentor(trainingId, mentorId, companyId) {
    const parsedMentorId = Number(mentorId);
    if (!Number.isSafeInteger(parsedMentorId) || parsedMentorId <= 0) {
      const err = new Error('Valid mentorId is required');
      err.status = 400;
      throw err;
    }

    const mentorRes = await pool.query(
      `SELECT m.id AS "mentorId", COALESCE(u.full_name, m.name) AS name, COALESCE(u.email, m.email) AS email
       FROM mentors m
       LEFT JOIN users u ON u.id = m.user_id
       WHERE m.id = $1`,
      [parsedMentorId]
    );
    const selectedMentor = mentorRes.rows[0];
    if (!selectedMentor) {
      throw notFoundError('Mentor not found');
    }

    const params = [parsedMentorId, trainingId];
    let scopeClause = '';
    if (companyId !== null && companyId !== undefined) {
      params.push(companyId);
      scopeClause = ` AND company_id = $3`;
    }

    const updated = await pool.query(
      `UPDATE trainings SET mentor_id = $1, updated_at = NOW() WHERE training_id = $2${scopeClause} RETURNING training_id`,
      params
    );
    if (updated.rowCount === 0) throw notFoundError();

    return { success: true, message: 'Mentor assigned successfully', mentor: selectedMentor };
  }

  static async getCandidates(trainingId, companyId, options = {}) {
    await TrainingService.getTrainingById(trainingId, companyId, options);
    const res = await pool.query(
      `SELECT
         tp.candidate_id AS id,
         COALESCE(NULLIF(s.full_name, ''), s.name, 'Student') AS name,
         s.email,
         tp.attendance,
         tp.status
       FROM training_progress tp
       JOIN students s ON s.id = tp.candidate_id
       WHERE tp.training_id = $1
       ORDER BY tp.created_at DESC`,
      [trainingId]
    );
    return res.rows;
  }

  static async addCandidate(trainingId, { name, studentId }, companyId) {
    await TrainingService.getTrainingById(trainingId, companyId);

    let studentRow = null;
    if (studentId && Number.isSafeInteger(Number(studentId))) {
      const r = await pool.query(
        `SELECT id, COALESCE(NULLIF(full_name, ''), name) AS name, email FROM students WHERE id = $1`,
        [Number(studentId)]
      );
      studentRow = r.rows[0] || null;
    } else if (name && String(name).trim()) {
      const r = await pool.query(
        `SELECT id, COALESCE(NULLIF(full_name, ''), name) AS name, email
         FROM students
         WHERE LOWER(COALESCE(NULLIF(full_name, ''), name, '')) = LOWER($1)
            OR LOWER(COALESCE(email, '')) = LOWER($1)
         ORDER BY id ASC
         LIMIT 2`,
        [String(name).trim()]
      );
      if (r.rows.length > 1) {
        const err = new Error('Multiple students matched this name; please specify a unique email or studentId');
        err.status = 400;
        throw err;
      }
      studentRow = r.rows[0] || null;
    }

    if (!studentRow) {
      throw notFoundError('Matching student record not found');
    }

    const existing = await pool.query(
      `SELECT progress_id FROM training_progress WHERE training_id = $1 AND candidate_id = $2 LIMIT 1`,
      [trainingId, studentRow.id]
    );
    if (existing.rows.length > 0) {
      const err = new Error('Student is already enrolled in this training');
      err.status = 409;
      throw err;
    }

    const progressId = `prg_${randomUUID()}`;
    await pool.query(
      `INSERT INTO training_progress (progress_id, training_id, candidate_id, attendance, status)
       VALUES ($1, $2, $3, 0, 'ENROLLED')`,
      [progressId, trainingId, studentRow.id]
    );

    return {
      id: studentRow.id,
      name: studentRow.name,
      email: studentRow.email,
      attendance: 0,
      status: 'ENROLLED',
    };
  }

  static async removeCandidate(trainingId, candidateId, companyId) {
    await TrainingService.getTrainingById(trainingId, companyId);
    const del = await pool.query(
      `DELETE FROM training_progress WHERE training_id = $1 AND candidate_id = $2`,
      [trainingId, Number(candidateId)]
    );
    if (del.rowCount === 0) throw notFoundError('Candidate enrollment not found');
    return { success: true, message: 'Candidate removed successfully' };
  }

  static async updateTrainingProgram(trainingId, companyId, updateData) {
    const title = typeof (updateData.program ?? updateData.title) === 'string'
      ? (updateData.program ?? updateData.title).trim()
      : null;
    const status = typeof updateData.status === 'string'
      ? updateData.status.trim().toUpperCase()
      : null;
    const mentorId = Number.isSafeInteger(Number(updateData.mentorId))
      ? Number(updateData.mentorId)
      : null;

    const params = [title, status, mentorId, trainingId];
    let scopeClause = '';
    if (companyId !== null && companyId !== undefined) {
      params.push(companyId);
      scopeClause = ` AND company_id = $5`;
    }

    const res = await pool.query(
      `UPDATE trainings
       SET title = COALESCE($1, title),
           status = COALESCE($2, status),
           mentor_id = COALESCE($3, mentor_id),
           updated_at = NOW()
       WHERE training_id = $4${scopeClause}
       RETURNING training_id AS "trainingId", title, status, mentor_id AS "mentorId"`,
      params
    );

    if (res.rowCount === 0) throw notFoundError();
    return { success: true, message: 'Training program updated successfully', data: res.rows[0] };
  }

  static async deleteTrainingProgram(trainingId, companyId) {
    const params = [trainingId];
    let scopeClause = '';
    if (companyId !== null && companyId !== undefined) {
      params.push(companyId);
      scopeClause = ` AND company_id = $2`;
    }

    const res = await pool.query(
      `DELETE FROM trainings WHERE training_id = $1${scopeClause}`,
      params
    );
    if (res.rowCount === 0) throw notFoundError();
    return { success: true, message: 'Training program deleted successfully' };
  }

  static async submitMentorFeedback(trainingId, { mentorId, candidateId, feedback, rating, isAdmin = false }) {
    const trimmedFeedback = typeof feedback === 'string' ? feedback.trim() : '';
    const parsedRating = Number(rating);
    const parsedCandidateId = Number(candidateId);

    if (!trimmedFeedback) {
      const err = new Error('Feedback text is required');
      err.status = 400;
      throw err;
    }
    if (!Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5) {
      const err = new Error('Rating must be an integer between 1 and 5');
      err.status = 400;
      throw err;
    }
    if (!Number.isInteger(parsedCandidateId) || parsedCandidateId <= 0) {
      const err = new Error('Valid enrolled candidateId is required');
      err.status = 400;
      throw err;
    }

    const trainingRes = await pool.query(
      `SELECT t.training_id, t.title, t.mentor_id, c.user_id AS company_user_id
       FROM trainings t
       LEFT JOIN companies c ON c.id = t.company_id
       WHERE t.training_id = $1
       LIMIT 1`,
      [trainingId]
    );
    const training = trainingRes.rows[0];
    if (!training) throw notFoundError();

    if (!isAdmin && Number(training.mentor_id) !== Number(mentorId)) {
      const err = new Error('Forbidden: Mentor is not assigned to this training program');
      err.status = 403;
      throw err;
    }

    const enrolledRes = await pool.query(
      `SELECT progress_id FROM training_progress WHERE training_id = $1 AND candidate_id = $2 LIMIT 1`,
      [trainingId, parsedCandidateId]
    );
    if (!enrolledRes.rows.length) {
      throw notFoundError('Candidate is not enrolled in this training program');
    }

    const feedbackId = `mfb_${randomUUID()}`;
    const insertRes = await pool.query(
      `INSERT INTO mentor_feedback (feedback_id, training_id, mentor_id, candidate_id, feedback, rating, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
       RETURNING feedback_id AS "feedbackId", training_id AS "trainingId", mentor_id AS "mentorId", candidate_id AS "candidateId", feedback, rating, created_at AS "createdAt"`,
      [feedbackId, trainingId, mentorId, parsedCandidateId, trimmedFeedback, parsedRating]
    );

    if (training.company_user_id) {
      try {
        await sendNotification({
          userIds: [training.company_user_id],
          title: `Mentor Feedback Submitted: ${training.title}`,
          message: `Assigned mentor submitted feedback (rating ${parsedRating}/5) for ${training.title}.`,
          type: 'training_feedback',
          linkUrl: '/company/training',
          sendEmail: false,
          sendPush: false,
        });
      } catch (notifErr) {
        console.warn('[TrainingService] Mentor feedback saved, notification failed:', notifErr.message);
      }
    }

    return insertRes.rows[0];
  }

  static async getMentors() {
    const res = await pool.query(
      `SELECT m.id AS "mentorId",
              COALESCE(NULLIF(u.full_name, ''), m.name, 'Mentor') AS name,
              COALESCE(u.email, m.email, '') AS email
       FROM mentors m
       LEFT JOIN users u ON u.id = m.user_id
       ORDER BY name ASC`
    );
    return res.rows;
  }
}

export default TrainingService;
