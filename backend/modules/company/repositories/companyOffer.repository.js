const { pool } = require("../../../config/db");

exports.createOffer = async (companyId, data) => {
  let driveId = data.drive_id || data.driveId;
  const studentId = parseInt(String(data.candidate_id || data.candidateId).replace(/\D/g, ''));

  if (isNaN(studentId)) {
    throw new Error("Invalid Candidate ID format");
  }

  if (!driveId) {
    const sdpResult = await pool.query(
      `SELECT drive_id FROM student_drive_progress WHERE student_id = $1 AND company_id = $2 LIMIT 1`,
      [studentId, companyId]
    );
    driveId = sdpResult.rows[0]?.drive_id;
    if (!driveId) {
      throw new Error("Candidate is not registered in any drive for your company");
    }
  }

  const jobTitle = data.role || data.job_title || data.title || "Software Engineer";
  const salary = data.package || data.salary || "8 LPA";
  const status = data.offer_status || data.status || "sent";

  const query = `
    INSERT INTO offers (
      company_id,
      drive_id,
      student_id,
      job_title,
      salary,
      status
    )
    VALUES ($1, $2, $3, $4, $5, $6)
    ON CONFLICT DO NOTHING
    RETURNING *;
  `;
  const values = [companyId, driveId, studentId, jobTitle, salary, status.toLowerCase()];
  const { rows } = await pool.query(query, values);
  return rows[0];
};

exports.getAllOffers = async (companyId) => {
  const query = `
    SELECT 
      o.id AS "id",
      o.id AS "offerId",
      o.drive_id AS "driveId",
      o.student_id AS "studentId",
      s.name AS "name",
      s.name AS "candidateName",
      COALESCE(d.title, o.job_title) AS "role",
      o.salary AS "package",
      o.status AS "status",
      o.offer_letter_url AS "offerLetterUrl",
      o.created_at AS "createdAt"
    FROM offers o
    LEFT JOIN students s ON s.id = o.student_id
    LEFT JOIN recruitment_drives d ON d.id = o.drive_id
    WHERE o.company_id = $1
    ORDER BY o.created_at DESC
  `;
  const { rows } = await pool.query(query, [companyId]);
  return rows;
};

exports.getOfferById = async (id, companyId) => {
  const query = `
    SELECT 
      o.id AS "id",
      o.id AS "offerId",
      o.drive_id AS "driveId",
      o.student_id AS "studentId",
      s.name AS "name",
      s.name AS "candidateName",
      COALESCE(d.title, o.job_title) AS "role",
      o.salary AS "package",
      o.status AS "status",
      o.offer_letter_url AS "offerLetterUrl"
    FROM offers o
    LEFT JOIN students s ON s.id = o.student_id
    LEFT JOIN recruitment_drives d ON d.id = o.drive_id
    WHERE o.id = $1 AND o.company_id = $2
  `;
  const { rows } = await pool.query(query, [id, companyId]);
  return rows[0];
};

exports.getOfferForDownload = async (id, companyId) => {
  const query = `
    SELECT 
      o.id AS "id",
      o.id AS "offerLetterNumber",
      o.drive_id AS "driveId",
      o.student_id AS "studentId",
      s.name AS "candidateName",
      s.email AS "candidateEmail",
      COALESCE(d.title, o.job_title) AS "role",
      c.name AS "companyName",
      o.salary AS "package",
      o.status AS "status",
      to_char(o.created_at, 'YYYY-MM-DD') AS "createdAt"
    FROM offers o
    LEFT JOIN students s ON s.id = o.student_id
    LEFT JOIN recruitment_drives d ON d.id = o.drive_id
    LEFT JOIN companies c ON c.id = o.company_id
    WHERE o.id = $1 AND o.company_id = $2
  `;
  const { rows } = await pool.query(query, [id, companyId]);
  return rows[0];
};

exports.updateOfferStatus = async (id, status, companyId) => {
  const query = `
    UPDATE offers
    SET status = $2
    WHERE id = $1 AND company_id = $3
    RETURNING id, status;
  `;
  const { rows } = await pool.query(query, [id, status.toLowerCase(), companyId]);
  return rows[0];
};

exports.deleteOffer = async (id, companyId) => {
  const query = `
    DELETE FROM offers
    WHERE id = $1 AND company_id = $2
    RETURNING id;
  `;
  const { rows } = await pool.query(query, [id, companyId]);
  return rows[0];
};
