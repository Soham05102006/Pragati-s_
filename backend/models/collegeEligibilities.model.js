import { pool } from '../config/db.js';
import { MIN_CGPA_FOR_ELIGIBILITY } from '../constants/collegeStudentNominations.constants.js';

// ─── Get eligible students (non-drive-scoped, global pool) ───────────────────
// eligible_students is a VIEW over the students table.
// No manual sync needed — every student in the student database is automatically
// visible here as soon as they meet the CGPA threshold.

export const getEligibleStudents = async ({ department, batch, collegeId, driveId, limit, offset }) => {
  if (!collegeId) {
    const error = new Error('College tenant context is required to query eligible students');
    error.statusCode = 403;
    throw error;
  }

  const params = [MIN_CGPA_FOR_ELIGIBILITY, collegeId];
  let idx = 2;

  let conditions = [
    `students.placement_status != 'Placed'`,
    `students.college_id = $2`,
  ];

  let parsedPlacementDriveId = null;
  let parsedRecruitmentDriveId = null;

  if (driveId) {
    const rawDrive = String(driveId).trim();
    if (rawDrive.startsWith('rec_')) {
      const recId = Number(rawDrive.slice(4));
      if (!Number.isInteger(recId) || recId <= 0) {
        const error = new Error('Invalid recruitment drive ID');
        error.statusCode = 400;
        throw error;
      }
      parsedRecruitmentDriveId = recId;
    } else {
      const numId = Number(rawDrive);
      if (!Number.isInteger(numId) || numId <= 0) {
        const error = new Error('Invalid drive ID');
        error.statusCode = 400;
        throw error;
      }
      parsedPlacementDriveId = numId;
    }
  }

  if (parsedPlacementDriveId) {
    idx++;
    params.push(parsedPlacementDriveId);
    const driveIdx = idx;
    conditions.push(`
      cgpa >= (
        SELECT COALESCE(MAX(de.cgpa_cutoff), $1)
        FROM drive_eligibility de
        WHERE de.drive_id = $${driveIdx}
      )
    `);
    conditions.push(`
      (
        NOT EXISTS (
          SELECT 1 FROM drive_eligibility de
          WHERE de.drive_id = $${driveIdx}
            AND de.allowed_branches IS NOT NULL
            AND array_length(de.allowed_branches, 1) > 0
        )
        OR department = ANY(
          SELECT UNNEST(de.allowed_branches)
          FROM drive_eligibility de
          WHERE de.drive_id = $${driveIdx}
        )
      )
    `);
    // Batch: empty eligible_batches = no restriction
    conditions.push(`
      (
        NOT EXISTS (
          SELECT 1 FROM drive_eligibility de
          WHERE de.drive_id = $${driveIdx}
            AND de.eligible_batches IS NOT NULL
            AND array_length(de.eligible_batches, 1) > 0
        )
        OR students.batch::text = ANY(
          SELECT UNNEST(de.eligible_batches)
          FROM drive_eligibility de
          WHERE de.drive_id = $${driveIdx}
        )
      )
    `);
    // Course: empty eligible_courses = no restriction
    conditions.push(`
      (
        NOT EXISTS (
          SELECT 1 FROM drive_eligibility de
          WHERE de.drive_id = $${driveIdx}
            AND de.eligible_courses IS NOT NULL
            AND array_length(de.eligible_courses, 1) > 0
        )
        OR LOWER(TRIM(students.course)) = ANY(
          SELECT LOWER(TRIM(c))
          FROM drive_eligibility de, UNNEST(de.eligible_courses) AS c
          WHERE de.drive_id = $${driveIdx}
        )
      )
    `);
  } else {
    conditions.push(`students.cgpa >= $1`);
    conditions.push(`students.id NOT IN (
      SELECT student_id 
      FROM student_nominations
      WHERE status NOT IN ('Rejected', 'Withdrawn')
    )`);
  }

  if (department && department !== 'All') {
    idx++;
    conditions.push(`department = $${idx}`);
    params.push(department);
  }

  if (batch && batch !== 'All') {
    idx++;
    conditions.push(`batch = $${idx}`);
    params.push(batch);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  // Count query
  const countResult = await pool.query(
    `SELECT COUNT(*) FROM students ${whereClause}`,
    params
  );

  const total = parseInt(countResult.rows[0].count);

  // Data query
  const dataParams = [...params, limit, offset];
  const limitIdx = dataParams.length - 1;
  const offsetIdx = dataParams.length;
  let joinClause = '';
  let alreadyNominatedSelect = 'false AS already_nominated';

  if (parsedPlacementDriveId) {
    const driveParamIdx = params.indexOf(parsedPlacementDriveId) + 1;
    alreadyNominatedSelect = `CASE WHEN dn.id IS NOT NULL THEN true ELSE false END AS already_nominated`;
    joinClause = `LEFT JOIN drive_nominations dn ON dn.student_id = students.id AND dn.drive_id = $${driveParamIdx}`;
  } else if (parsedRecruitmentDriveId) {
    // Push recruitment drive ID into dataParams only so countResult ($1, $2, ...) stays unaffected
    const recParamIdx = dataParams.length + 1;
    dataParams.push(parsedRecruitmentDriveId);
    alreadyNominatedSelect = `CASE WHEN sdp.id IS NOT NULL THEN true ELSE false END AS already_nominated`;
    joinClause = `LEFT JOIN student_drive_progress sdp ON sdp.student_id = students.id AND sdp.drive_id = $${recParamIdx}`;
  }

  const result = await pool.query(
    `SELECT students.*, ${alreadyNominatedSelect}
     FROM students
     ${joinClause}
     ${whereClause}
     ORDER BY students.cgpa DESC
     LIMIT $${limitIdx}
     OFFSET $${offsetIdx}`,
    dataParams
  );

  return {
    rows: result.rows,
    total,
  };
};


// ─── Check if a single student is eligible ───────────────────────────────────

export const checkEligibility = async (studentId, collegeId, executor = pool) => {
  if (!collegeId) {
    const error = new Error('College tenant context is required to check eligibility');
    error.statusCode = 403;
    throw error;
  }

  const result = await executor.query(
    `SELECT *
     FROM eligible_students
     WHERE id = $1
     AND college_id = $2
     AND cgpa >= $3
     AND placement_status != 'Placed'`,
    [
      studentId,
      collegeId,
      MIN_CGPA_FOR_ELIGIBILITY
    ]
  );

  return result.rows[0] || null;
};


// ─── Distinct departments from eligible pool ────────────────────────────────

export const getEligibleDepartments = async (collegeId) => {
  if (!collegeId) {
    const error = new Error('College tenant context is required');
    error.statusCode = 403;
    throw error;
  }

  const result = await pool.query(
    `SELECT DISTINCT department
     FROM eligible_students
     WHERE college_id = $1
     ORDER BY department`,
    [collegeId]
  );

  return result.rows.map((r) => r.department);
};


// ─── Distinct batches from eligible pool ────────────────────────────────────

export const getEligibleBatches = async (collegeId) => {
  if (!collegeId) {
    const error = new Error('College tenant context is required');
    error.statusCode = 403;
    throw error;
  }

  const result = await pool.query(
    `SELECT DISTINCT batch
     FROM eligible_students
     WHERE college_id = $1
     ORDER BY batch DESC`,
    [collegeId]
  );

  return result.rows.map((r) => r.batch);
};


// NOTE:
// eligible_students is a VIEW.
// Students automatically appear when they satisfy eligibility criteria.
