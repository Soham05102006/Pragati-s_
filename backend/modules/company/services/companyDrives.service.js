const { pool } = require('../../../config/db');

const listCompanyDrives = async (companyId) => {
  const query = `
    SELECT 
      id::text AS "driveId",
      title AS "jobTitle",
      '' AS "department",
      '[]'::json AS "requiredSkills",
      '' AS "salaryPackage",
      'Onsite' AS "workMode",
      '' AS "location",
      NULL AS "deadline",
      UPPER(status) AS "status",
      'OPEN' AS "currentStage",
      false AS "frozen",
      (SELECT COUNT(*)::int FROM student_drive_progress WHERE drive_id = recruitment_drives.id) AS "candidateCount"
    FROM recruitment_drives
    WHERE company_id = $1
    ORDER BY created_at DESC
  `;
  const result = await pool.query(query, [companyId]);
  return result.rows;
};

const createCompanyDrive = async (companyId, driveData) => {
  const query = `
    INSERT INTO recruitment_drives (
      company_id, title
    )
    VALUES ($1, $2)
    RETURNING id::text AS "driveId"
  `;
  const result = await pool.query(query, [
    companyId,
    driveData.jobTitle || 'New Drive'
  ]);
  return result.rows[0];
};

const getCompanyDriveById = async (companyId, driveId) => {
  const query = `
    SELECT 
      id::text AS "driveId",
      title AS "jobTitle",
      '' AS "department",
      '[]'::json AS "requiredSkills",
      '' AS "salaryPackage",
      'Onsite' AS "workMode",
      '' AS "location",
      NULL AS "deadline",
      UPPER(status) AS "status",
      'OPEN' AS "currentStage",
      false AS "frozen",
      (SELECT COUNT(*)::int FROM student_drive_progress WHERE drive_id = recruitment_drives.id) AS "candidateCount"
    FROM recruitment_drives
    WHERE company_id = $1 AND id = $2
  `;
  const result = await pool.query(query, [companyId, driveId]);
  return result.rows[0] || null;
};

const updateCompanyDrive = async (companyId, driveId, driveData) => {
  const query = `
    UPDATE recruitment_drives
    SET 
      title = COALESCE($3, title)
    WHERE company_id = $1 AND id = $2
    RETURNING id::text AS "driveId"
  `;
  const result = await pool.query(query, [
    companyId,
    driveId,
    driveData.jobTitle || null
  ]);
  return result.rows.length > 0;
};

const closeCompanyDrive = async (companyId, driveId) => {
  const query = `
    UPDATE recruitment_drives
    SET status = 'closed'
    WHERE company_id = $1 AND id = $2
    RETURNING id::text AS "driveId"
  `;
  const result = await pool.query(query, [companyId, driveId]);
  return result.rows.length > 0;
};

const pauseCompanyDrive = async (companyId, driveId) => {
  const query = `
    UPDATE recruitment_drives
    SET status = 'paused'
    WHERE company_id = $1 AND id = $2
    RETURNING id::text AS "driveId"
  `;
  const result = await pool.query(query, [companyId, driveId]);
  return result.rows.length > 0;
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

module.exports = {
  listCompanyDrives,
  createCompanyDrive,
  getCompanyDriveById,
  updateCompanyDrive,
  closeCompanyDrive,
  pauseCompanyDrive,
  listCompanyDriveCandidates
};
