import { pool } from '../../../config/db.js';
import { syncRecruitmentProgressToCollege } from '../../../services/recruitmentStatusSync.service.js';
import { sendNotification } from '../../../services/notification.service.js';
import { sendTemplatedEmail } from '../../../services/emailService.js';
import { renderPlacementStatusEmail } from '../../../templates/placementEmail.js';

const notifyStudentStageChange = async (studentId, stage, jobTitle = null) => {
  try {
    const userRes = await pool.query(
      `SELECT user_id FROM students WHERE id = $1 LIMIT 1`,
      [studentId]
    );
    const userId = userRes.rows[0]?.user_id;
    if (!userId) return;

    const stageLabel = String(stage || 'Updated').trim() || 'Updated';
    const lower = stageLabel.toLowerCase();
    const roleText = jobTitle ? ` for ${jobTitle}` : '';
    const title = lower.includes('shortlist')
      ? 'Application Shortlisted'
      : lower.includes('reject')
        ? 'Application Update'
        : 'Application Status Updated';
    const message = lower.includes('shortlist')
      ? `Good news! Your application${roleText} has been shortlisted.`
      : `Update on your application${roleText}: status is now ${stageLabel}.`;

    await sendNotification({
      userIds: [Number(userId)],
      title,
      message,
      type: 'platform_announcement',
      linkUrl: '/student/placement',
      sendEmail: false,
      sendPush: false,
    });
  } catch (err) {
    console.warn('[companyCandidate] Student stage notification failed:', err.message);
  }
};


const notifyCandidatePlacementStatus = async ({ candidateId, companyId, status, notes = '' }) => {
  try {
    const res = await pool.query(
      `SELECT s.id AS student_id, s.name AS student_name, s.email AS student_email,
              u.id AS user_id, c.name AS company_name,
              COALESCE(rd.job_title, rd.title, 'Placement Drive') AS drive_title
       FROM student_drive_progress sdp
       JOIN students s ON s.id = sdp.student_id
       LEFT JOIN users u ON LOWER(u.email) = LOWER(s.email)
       JOIN companies c ON c.id = sdp.company_id
       LEFT JOIN recruitment_drives rd ON rd.id = sdp.drive_id
       WHERE sdp.id = $1 AND sdp.company_id = $2
       LIMIT 1`,
      [candidateId, companyId]
    );
    const row = res.rows[0];
    if (!row || !row.student_email) return;

    await sendTemplatedEmail({
      to: row.student_email,
      template: renderPlacementStatusEmail({
        studentName: row.student_name || 'Student',
        companyName: row.company_name || 'Company',
        driveTitle: row.drive_title,
        status,
        notes,
      }),
      module: 'company',
      eventType: `candidate_${String(status || 'updated').toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
      userId: row.user_id || null,
      metadata: { candidateId, companyId, studentId: row.student_id, status },
    });
  } catch (err) {
    console.warn('[companyCandidate] Placement status email deferred:', err.message);
  }
};

const listCandidates = async (companyId, filters = {}, pagination = {}) => {
  let query = `
    SELECT 
      sdp.id AS "id",
      sdp.student_id AS "studentId",
      s.name AS "name",
      s.email AS "email",
      s.phone AS "phone",
      COALESCE(s.cgpa, 0.00) AS "gpa",
      s.skills AS "skills",
      c.name AS "college",
      COALESCE(rd.job_title, rd.title) AS "role",
      '[]'::json AS "certifications",
      COALESCE(sdp.assessment_score, 0.00) AS "score",
      sdp.stage AS "current_stage",
      sdp.stage AS "status",
      0.00 AS "trainingProgress"
    FROM student_drive_progress sdp
    JOIN students s ON s.id = sdp.student_id
    LEFT JOIN colleges c ON c.id = s.college_id
    JOIN recruitment_drives rd ON rd.id = sdp.drive_id
    WHERE sdp.company_id = $1
  `;
  
  const values = [companyId];
  let paramCount = 1;

  if (filters.skills) {
    paramCount++;
    query += ` AND $${paramCount} = ANY(s.skills)`;
    values.push(filters.skills);
  }

  if (filters.college) {
    paramCount++;
    query += ` AND c.name ILIKE $${paramCount}`;
    values.push(`%${filters.college}%`);
  }

  if (filters.role) {
    paramCount++;
    query += ` AND COALESCE(rd.job_title, rd.title) ILIKE $${paramCount}`;
    values.push(`%${filters.role}%`);
  }

  if (filters.gpa) {
    paramCount++;
    query += ` AND s.cgpa >= $${paramCount}`;
    values.push(parseFloat(filters.gpa));
  }

  if (filters.search) {
    paramCount++;
    query += ` AND (
      s.name ILIKE $${paramCount}
      OR c.name ILIKE $${paramCount}
      OR s.email ILIKE $${paramCount}
      OR COALESCE(rd.job_title, rd.title) ILIKE $${paramCount}
    )`;
    values.push(`%${filters.search}%`);
  }

  if (filters.status) {
    paramCount++;
    query += ` AND sdp.stage = $${paramCount}`;
    values.push(filters.status);
  }

  query += ` ORDER BY sdp.updated_at DESC`;

  if (!pagination.page || !pagination.limit) {
    const result = await pool.query(query, values);
    return result.rows.map(row => {
      const avatar = row.name
        ? row.name.split(' ').map(n => n[0]).join('').toUpperCase()
        : 'C';
      return { ...row, avatar };
    });
  }

  const page = Math.max(parseInt(pagination.page, 10) || 1, 1);
  const limit = Math.max(parseInt(pagination.limit, 10) || 10, 1);
  const offset = (page - 1) * limit;

  const countQuery = `
    SELECT COUNT(*)::int AS total
    FROM student_drive_progress sdp
    JOIN students s ON s.id = sdp.student_id
    LEFT JOIN colleges c ON c.id = s.college_id
    JOIN recruitment_drives rd ON rd.id = sdp.drive_id
    WHERE sdp.company_id = $1
    ${query.split('WHERE sdp.company_id = $1')[1].split('ORDER BY')[0]}
  `;

  const countResult = await pool.query(countQuery, values);
  const totalItems = countResult.rows[0].total;

  const paginatedQuery = `
    ${query}
    LIMIT $${values.length + 1}
    OFFSET $${values.length + 2}
  `;

  const result = await pool.query(
    paginatedQuery,
    [...values, limit, offset]
  );

  const totalPages = Math.ceil(totalItems / limit);

  const formatted = result.rows.map(row => {
    const avatar = row.name
      ? row.name.split(' ').map(n => n[0]).join('').toUpperCase()
      : 'C';
    return { ...row, avatar };
  });

  return {
    candidates: formatted,
    pagination: {
      page,
      limit,
      totalItems,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  };
};

const getCandidateById = async (candidateId, companyId) => {
  const query = `
    SELECT 
      sdp.id AS "id",
      sdp.student_id AS "studentId",
      s.name AS "name",
      s.email AS "email",
      s.phone AS "phone",
      COALESCE(s.cgpa, 0.00) AS "gpa",
      s.skills AS "skills",
      c.name AS "college",
      COALESCE(rd.job_title, rd.title) AS "role",
      '[]'::json AS "certifications",
      COALESCE(sdp.assessment_score, 0.00) AS "score",
      sdp.stage AS "current_stage",
      sdp.stage AS "status",
      0.00 AS "trainingProgress"
    FROM student_drive_progress sdp
    JOIN students s ON s.id = sdp.student_id
    LEFT JOIN colleges c ON c.id = s.college_id
    JOIN recruitment_drives rd ON rd.id = sdp.drive_id
    WHERE sdp.id = $1 AND sdp.company_id = $2
  `;

  const result = await pool.query(query, [candidateId, companyId]);
  if (result.rows.length === 0) return null;

  const row = result.rows[0];
  const avatar = row.name
    ? row.name.split(' ').map(n => n[0]).join('').toUpperCase()
    : 'C';

  return { ...row, avatar };
};

const updateCandidateProfile = async (candidateId, companyId, fields) => {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const candidateResult = await client.query(
      `SELECT sdp.id, sdp.student_id, sdp.assessment_score,
              s.name AS student_name, c.name AS college_name
       FROM student_drive_progress sdp
       JOIN students s ON s.id = sdp.student_id
       LEFT JOIN colleges c ON c.id = s.college_id
       WHERE sdp.id = $1 AND sdp.company_id = $2
       FOR UPDATE OF sdp`,
      [candidateId, companyId]
    );

    if (!candidateResult.rows.length) {
      await client.query('ROLLBACK');
      return null;
    }

    const existing = candidateResult.rows[0];

    if (
      (fields.name !== undefined &&
        fields.name.trim() !== (existing.student_name || '').trim()) ||
      (fields.college !== undefined &&
        fields.college.trim().toLowerCase() !== (existing.college_name || '').trim().toLowerCase())
    ) {
      const err = new Error('Company users cannot modify student or college academic identity fields');
      err.statusCode = 403;
      throw err;
    }

    let updatedScore = existing.assessment_score;
    if (fields.score !== undefined) {
      const scoreResult = await client.query(
        `UPDATE student_drive_progress
         SET assessment_score = $1,
             updated_at = NOW()
         WHERE id = $2 AND company_id = $3
         RETURNING assessment_score`,
        [fields.score, candidateId, companyId]
      );
      updatedScore = scoreResult.rows[0]?.assessment_score ?? fields.score;
    }

    await client.query('COMMIT');

    return {
      id: candidateId,
      name: existing.student_name,
      college: existing.college_name,
      score: updatedScore,
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

const syncNominationStage = async (db, studentIds, companyId, stage, round = null) => {
  await syncRecruitmentProgressToCollege(db, {
    studentIds,
    companyId,
    stage,
    round,
  });
};

const shortlistCandidate = async (candidateId, companyId) => {
  const query = `
    UPDATE student_drive_progress
    SET stage = 'Shortlisted', updated_at = NOW()
    WHERE id = $1 AND company_id = $2
    RETURNING *
  `;
  const result = await pool.query(query, [candidateId, companyId]);
  if (result.rows[0]) {
    await syncNominationStage(pool, [result.rows[0].student_id], companyId, 'Shortlisted', 'Initial');
    await notifyStudentStageChange(result.rows[0].student_id, 'Shortlisted');
    notifyCandidatePlacementStatus({ candidateId, companyId, status: 'Shortlisted' }).catch(() => {});
  }
  return result.rows[0] || null;
};

const rejectCandidate = async (candidateId, companyId) => {
  const query = `
    UPDATE student_drive_progress
    SET stage = 'Rejected', updated_at = NOW()
    WHERE id = $1 AND company_id = $2
    RETURNING *
  `;
  const result = await pool.query(query, [candidateId, companyId]);
  if (result.rows[0]) {
    await syncNominationStage(pool, [result.rows[0].student_id], companyId, 'Rejected');
    await notifyStudentStageChange(result.rows[0].student_id, 'Rejected');
    notifyCandidatePlacementStatus({ candidateId, companyId, status: 'Rejected' }).catch(() => {});
  }
  return result.rows[0] || null;
};

// const moveCandidateStage = async (candidateId, companyId, currentStage, stage, notes) => {
//   let query = `UPDATE student_drive_progress SET updated_at = NOW(), stage = $1 WHERE id = $2 AND company_id = $3 RETURNING *`;
//   const result = await pool.query(query, [stage || currentStage, candidateId, companyId]);
//   return result.rows[0] || null;
// };

const moveCandidateStage = async (
  candidateId,
  companyId,
  currentStage,
  stage,
  notes
) => {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 1. Get candidate and recruitment drive details
    const candidateResult = await client.query(
      `
        SELECT
          sdp.id,
          sdp.student_id,
          sdp.drive_id,
          COALESCE(rd.job_title, rd.title, 'Software Engineer') AS job_title
        FROM student_drive_progress sdp
        JOIN recruitment_drives rd ON rd.id = sdp.drive_id
        WHERE sdp.id = $1
          AND sdp.company_id = $2
        FOR UPDATE OF sdp
      `,
      [candidateId, companyId]
    );

    if (!candidateResult.rows.length) {
      await client.query('ROLLBACK');
      return null;
    }

    const candidate = candidateResult.rows[0];

    const newStage = String(stage || currentStage || '').trim();

    if (!newStage) {
      throw new Error('Candidate stage is required');
    }

    // 2. Update candidate status
    const updateResult = await client.query(
      `
        UPDATE student_drive_progress
        SET stage = $1,
            updated_at = NOW()
        WHERE id = $2 AND company_id = $3
        RETURNING *
      `,
      [newStage, candidateId, companyId]
    );

    // 3. If candidate status is Offered, create an offer
    if (newStage.toLowerCase() === 'offered') {
      const offerLetterNumber =
        `OFF-${candidate.drive_id}-${candidate.student_id}`;

      await client.query(
        `
          INSERT INTO offers (
            company_id,
            drive_id,
            student_id,
            job_title,
            salary,
            package,
            offer_letter_number,
            status,
            offer_status,
            created_at,
            updated_at
          )
          VALUES (
            $1, $2, $3, $4, $5, $5, $6,
            'pending', 'PENDING', NOW(), NOW()
          )
          ON CONFLICT (drive_id, student_id) DO NOTHING
        `,
        [
          companyId,
          candidate.drive_id,
          candidate.student_id,
          candidate.job_title,
          'TBD',
          offerLetterNumber
        ]
      );
    }

    await syncNominationStage(client, [candidate.student_id], companyId, newStage, newStage);
    await notifyStudentStageChange(candidate.student_id, newStage, candidate.job_title);

    await client.query('COMMIT');

    if (updateResult.rows[0]) {
      notifyCandidatePlacementStatus({ candidateId, companyId, status: newStage, notes: notes || '' }).catch(() => {});
    }
    return updateResult.rows[0];

  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};


const bulkShortlistCandidates = async (ids, companyId) => {
  const query = `
    UPDATE student_drive_progress
    SET stage = 'Shortlisted', updated_at = NOW()
    WHERE id = ANY($1::int[]) AND company_id = $2
    RETURNING id, student_id
  `;
  const result = await pool.query(query, [ids, companyId]);
  if (result.rows.length > 0) {
    await syncNominationStage(
      pool,
      result.rows.map((r) => r.student_id),
      companyId,
      'Shortlisted',
      'Initial'
    );
    for (const row of result.rows) {
      await notifyStudentStageChange(row.student_id, 'Shortlisted');
    }
  }
  for (const row of result.rows) {
    notifyCandidatePlacementStatus({ candidateId: row.id, companyId, status: 'Shortlisted' }).catch(() => {});
  }
  return result.rows;
};

const bulkRejectCandidates = async (ids, companyId) => {
  const query = `
    UPDATE student_drive_progress
    SET stage = 'Rejected', updated_at = NOW()
    WHERE id = ANY($1::int[]) AND company_id = $2
    RETURNING id, student_id
  `;
  const result = await pool.query(query, [ids, companyId]);
  if (result.rows.length > 0) {
    await syncNominationStage(
      pool,
      result.rows.map((r) => r.student_id),
      companyId,
      'Rejected'
    );
    for (const row of result.rows) {
      await notifyStudentStageChange(row.student_id, 'Rejected');
    }
  }
  for (const row of result.rows) {
    notifyCandidatePlacementStatus({ candidateId: row.id, companyId, status: 'Rejected' }).catch(() => {});
  }
  return result.rows;
};

const bulkMoveCandidatesStage = async (ids, companyId, currentStage, stage) => {
  const targetStage = String(stage || currentStage || '').trim() || null;
  const query = `
    UPDATE student_drive_progress
    SET stage = COALESCE($1, stage), updated_at = NOW()
    WHERE id = ANY($2::int[]) AND company_id = $3
    RETURNING id, student_id, drive_id, stage
  `;
  const result = await pool.query(query, [targetStage, ids, companyId]);
  if (result.rows.length > 0 && targetStage) {
    await syncNominationStage(
      pool,
      result.rows.map((r) => r.student_id),
      companyId,
      targetStage,
      targetStage
    );
    for (const row of result.rows) {
      await notifyStudentStageChange(row.student_id, row.stage || targetStage);
    }
  }
  return result.rows;
};

export {
  listCandidates,
  getCandidateById,
  shortlistCandidate,
  rejectCandidate,
  moveCandidateStage,
  bulkShortlistCandidates,
  bulkRejectCandidates,
  bulkMoveCandidatesStage,
  updateCandidateProfile,
};