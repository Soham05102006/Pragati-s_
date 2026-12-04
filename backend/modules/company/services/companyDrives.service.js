import { pool } from '../../../config/db.js';
import { sendNotification } from '../../../services/notification.service.js';

const driveSelect = `
  SELECT
    id::text AS "driveId",
    COALESCE(job_title, title) AS "jobTitle",
    department AS "department",
    COALESCE(required_skills, ARRAY[]::text[]) AS "requiredSkills",
    salary_package AS "salaryPackage",
    COALESCE(work_mode, 'Onsite') AS "workMode",
    location AS "location",
    COALESCE(deadline, application_deadline) AS "deadline",
    UPPER(status) AS "status",
    UPPER(current_stage) AS "currentStage",
    frozen AS "frozen",
    (SELECT COUNT(*)::int
      FROM student_drive_progress
      WHERE drive_id = recruitment_drives.id
    ) AS "candidateCount"
  FROM recruitment_drives
`;

const listCompanyDrives = async (companyId) => {
  const query = `
    ${driveSelect}
    WHERE company_id = $1
    ORDER BY created_at DESC
  `;
  const result = await pool.query(query, [companyId]);
  return result.rows;
};

const createCompanyDrive = async (companyId, driveData) => {
  const jobTitle = driveData.jobTitle || 'New Drive';
  const deadline = driveData.deadline || null;

  const query = `
    INSERT INTO recruitment_drives (
      company_id,
      title,
      job_title,
      department,
      required_skills,
      salary_package,
      work_mode,
      location,
      deadline,
      application_deadline
    )
    VALUES ($1, $2, $2, $3, $4, $5, $6, $7, $8, $8)
    RETURNING id::text AS "driveId"
  `;

  const result = await pool.query(query, [
    companyId,
    jobTitle,
    driveData.department || null,
    Array.isArray(driveData.requiredSkills)
      ? driveData.requiredSkills
      : [],
    driveData.salaryPackage || null,
    driveData.workMode || 'Onsite',
    driveData.location || null,
    deadline
  ]);

  try {
    await sendNotification({
      role: 'college',
      title: 'New Placement Drive',
      message: `A new placement drive "${jobTitle}" has been published and is open for student applications.`,
      type: 'platform_announcement',
      linkUrl: '/college/drives',
      sendEmail: false,
      sendPush: false,
    });
    await sendNotification({
      role: 'student',
      title: 'New Placement Drive',
      message: `A new placement drive "${jobTitle}" is now open for applications. Check the Placement page to apply.`,
      type: 'platform_announcement',
      linkUrl: '/student/placement',
      sendEmail: false,
      sendPush: false,
    });
  } catch (notifyErr) {
    console.warn('[companyDrives] Drive notifications failed:', notifyErr.message);
  }

  return result.rows[0];
};

const getCompanyDriveById = async (companyId, driveId) => {
  const query = `
    ${driveSelect}
    WHERE company_id = $1 AND id = $2
  `;
  const result = await pool.query(query, [companyId, driveId]);
  return result.rows[0] || null;
};

const updateCompanyDrive = async (companyId, driveId, driveData) => {
  const jobTitle = driveData.jobTitle || null;
  const deadline = driveData.deadline || null;

  const query = `
    UPDATE recruitment_drives
    SET
      title = COALESCE($3, title),
      job_title = COALESCE($3, job_title),
      department = COALESCE($4, department),
      required_skills = COALESCE($5, required_skills),
      salary_package = COALESCE($6, salary_package),
      work_mode = COALESCE($7, work_mode),
      location = COALESCE($8, location),
      deadline = COALESCE($9, deadline),
      application_deadline = COALESCE($9, application_deadline),
      updated_at = NOW()
    WHERE company_id = $1 AND id = $2
    RETURNING id::text AS "driveId"
  `;

  const result = await pool.query(query, [
    companyId,
    driveId,
    jobTitle,
    driveData.department ?? null,
    Array.isArray(driveData.requiredSkills)
      ? driveData.requiredSkills
      : null,
    driveData.salaryPackage ?? null,
    driveData.workMode ?? null,
    driveData.location ?? null,
    deadline
  ]);

  return result.rows.length > 0;
};

const closeCompanyDrive = async (companyId, driveId) => {
  const query = `
    UPDATE recruitment_drives
    SET status = 'completed'
    WHERE company_id = $1 AND id = $2
    RETURNING id::text AS "driveId"
  `;
  const result = await pool.query(query, [companyId, driveId]);
  return result.rows.length > 0;
};

const pauseCompanyDrive = async (companyId, driveId) => {
  const query = `
    UPDATE recruitment_drives
    SET status = 'frozen'
    WHERE company_id = $1 AND id = $2
    RETURNING id::text AS "driveId"
  `;
  const result = await pool.query(query, [companyId, driveId]);
  return result.rows.length > 0;
};

const activateCompanyDrive = async (companyId, driveId) => {
  const query = `
    UPDATE recruitment_drives
    SET status = 'active'
    WHERE company_id = $1 AND id = $2
    RETURNING id::text AS "driveId"
  `;
  const result = await pool.query(query, [companyId, driveId]);
  return result.rows.length > 0;
};

// Permanently deletes the drive (and its child candidate-progress rows)
const deleteCompanyDrive = async (companyId, driveId) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Make sure the drive belongs to this company
    const check = await client.query(
      'SELECT id FROM recruitment_drives WHERE company_id = $1 AND id = $2',
      [companyId, driveId]
    );
    if (check.rows.length === 0) {
      await client.query('ROLLBACK');
      return false;
    }

    // Delete child records first (avoids foreign key errors)
    await client.query(
      'DELETE FROM student_drive_progress WHERE drive_id = $1',
      [driveId]
    );

    // If other tables also reference drive_id (interviews, offers, assessments...),
    // delete from them here too, or use ON DELETE CASCADE in the DB.

    await client.query(
      'DELETE FROM recruitment_drives WHERE company_id = $1 AND id = $2',
      [companyId, driveId]
    );

    await client.query('COMMIT');
    return true;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

const listCompanyDriveCandidates = async (companyId, driveId) => {
  const query = `
    SELECT
      s.id::text AS "candidateId",
      s.name,
      UPPER(sdp.stage) AS "status"
    FROM student_drive_progress sdp
    JOIN students s ON s.id = sdp.student_id
    WHERE sdp.company_id = $1 AND sdp.drive_id = $2
  `;
  const result = await pool.query(query, [companyId, driveId]);
  return result.rows;
};

export {
  listCompanyDrives,
  createCompanyDrive,
  getCompanyDriveById,
  updateCompanyDrive,
  closeCompanyDrive,
  pauseCompanyDrive,
  activateCompanyDrive,
  deleteCompanyDrive,
  listCompanyDriveCandidates
};