import { pool } from '../../../config/db.js';

export const createOffer = async (companyId, data) => {
  const rawCandidateId = String(data.candidate_id || data.candidateId || '').trim();
  const parsedId = parseInt(rawCandidateId.replace(/\D/g, ''), 10);

  if (isNaN(parsedId)) {
    throw new Error("Invalid Candidate ID format");
  }

  let studentId = parsedId;
  let driveId = data.drive_id || data.driveId;

  // 1. Resolve studentId & driveId from student_drive_progress
  // Try treating parsedId as SDP id first
  const sdpById = await pool.query(
    `SELECT id, student_id, drive_id FROM student_drive_progress WHERE id = $1 AND company_id = $2 LIMIT 1`,
    [parsedId, companyId]
  );

  if (sdpById.rows.length > 0) {
    studentId = sdpById.rows[0].student_id;
    driveId = driveId || sdpById.rows[0].drive_id;
  } else {
    // Try treating parsedId as student_id
    const sdpByStudent = await pool.query(
      `SELECT id, student_id, drive_id FROM student_drive_progress WHERE student_id = $1 AND company_id = $2 ORDER BY updated_at DESC LIMIT 1`,
      [parsedId, companyId]
    );
    if (sdpByStudent.rows.length > 0) {
      studentId = sdpByStudent.rows[0].student_id;
      driveId = driveId || sdpByStudent.rows[0].drive_id;
    }
  }

  // 2. If driveId is still not found, fallback to any drive belonging to this company
  if (!driveId) {
    const driveRes = await pool.query(
      `SELECT id FROM recruitment_drives WHERE company_id = $1 ORDER BY id DESC LIMIT 1`,
      [companyId]
    );
    driveId = driveRes.rows[0]?.id;
    if (!driveId) {
      throw new Error("Candidate is not registered in any drive for your company");
    }
  }

  const jobTitle = (data.role || data.job_title || data.title || "Software Engineer").trim();
  const salaryPkg = (data.package || data.salary || "8 LPA").trim();

  // Status handling: offer_status enum CHECK ('PENDING', 'SENT', 'ACCEPTED', 'DECLINED', 'REVOKED', 'EXPIRED')
  const validStatuses = ['PENDING', 'SENT', 'ACCEPTED', 'DECLINED', 'REVOKED', 'EXPIRED'];
  const rawStatus = (data.offer_status || data.status || "SENT").toString().toUpperCase();
  const offerStatusUpper = validStatuses.includes(rawStatus) ? rawStatus : 'PENDING';
  const statusLower = offerStatusUpper.toLowerCase();

  // Sanitize joining_date: avoid invalid date format / empty string error in Postgres
  let joiningDate = null;
  const rawJoining = (data.joining || data.joining_date || '').toString().trim();
  if (rawJoining && !isNaN(Date.parse(rawJoining))) {
    joiningDate = rawJoining;
  }

  const offerLetterNumber = (data.offer_letter_number || `OFF-${Date.now()}-${companyId}-${studentId}`).trim();

  const query = `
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
      joining_date,
      created_at,
      updated_at
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())
    ON CONFLICT (drive_id, student_id) DO UPDATE SET
      company_id = EXCLUDED.company_id,
      job_title = EXCLUDED.job_title,
      salary = EXCLUDED.salary,
      package = EXCLUDED.package,
      offer_letter_number = EXCLUDED.offer_letter_number,
      status = EXCLUDED.status,
      offer_status = EXCLUDED.offer_status,
      joining_date = COALESCE(EXCLUDED.joining_date, offers.joining_date),
      updated_at = NOW()
    RETURNING *;
  `;
  const values = [
    companyId,
    driveId,
    studentId,
    jobTitle,
    salaryPkg,
    salaryPkg,
    offerLetterNumber,
    statusLower,
    offerStatusUpper,
    joiningDate,
  ];

  const { rows } = await pool.query(query, values);
  const offer = rows[0];

  // Also update student_drive_progress to stage 'selected' / current_stage 'selection'
  try {
    await pool.query(
      `UPDATE student_drive_progress 
       SET stage = 'selected', current_stage = 'selection', updated_at = NOW() 
       WHERE student_id = $1 AND (drive_id = $2 OR company_id = $3)`,
      [studentId, driveId, companyId]
    );
  } catch (sdpErr) {
    console.warn("Could not update student_drive_progress on offer creation:", sdpErr.message);
  }

  // Create notification for student
  try {
    const studentUserRes = await pool.query(`SELECT user_id FROM students WHERE id = $1`, [studentId]);
    const studentUserId = studentUserRes.rows[0]?.user_id;
    if (studentUserId) {
      await pool.query(
        `INSERT INTO notifications (user_id, title, message, type, link_url, created_at)
         VALUES ($1, $2, $3, $4, $5, NOW())`,
        [
          studentUserId,
          `New Job Offer: ${jobTitle}`,
          `Congratulations! You have received a job offer for the role of ${jobTitle} (${salaryPkg}).`,
          'success',
          '/student/placement',
        ]
      );
    }
  } catch (notifErr) {
    console.warn("Could not create student notification on offer creation:", notifErr.message);
  }

  return offer;
};

export const getAllOffers = async (companyId) => {
  const query = `
    SELECT 
      o.id AS "id",
      o.id AS "offerId",
      o.drive_id AS "driveId",
      o.student_id AS "studentId",
      COALESCE(s.name, 'Candidate') AS "name",
      COALESCE(s.name, 'Candidate') AS "candidateName",
      s.email AS "candidateEmail",
      COALESCE(o.job_title, d.title, d.job_title, 'Software Engineer') AS "role",
      COALESCE(o.package, o.salary, '8 LPA') AS "package",
      COALESCE(o.salary, o.package, '8 LPA') AS "salary",
      COALESCE(o.offer_status, UPPER(o.status), 'PENDING') AS "status",
      o.offer_letter_number AS "offerLetterNumber",
      to_char(o.joining_date, 'YYYY-MM-DD') AS "joining",
      to_char(o.joining_date, 'YYYY-MM-DD') AS "joiningDate",
      o.offer_letter_url AS "offerLetterUrl",
      o.created_at AS "createdAt"
    FROM offers o
    LEFT JOIN students s ON s.id = o.student_id
    LEFT JOIN recruitment_drives d ON d.id = o.drive_id
    WHERE o.company_id = $1 OR d.company_id = $1
    ORDER BY o.created_at DESC
  `;
  const { rows } = await pool.query(query, [companyId]);
  return rows;
};

export const getOfferById = async (id, companyId) => {
  const query = `
    SELECT 
      o.id AS "id",
      o.id AS "offerId",
      o.drive_id AS "driveId",
      o.student_id AS "studentId",
      COALESCE(s.name, 'Candidate') AS "name",
      COALESCE(s.name, 'Candidate') AS "candidateName",
      s.email AS "candidateEmail",
      COALESCE(o.job_title, d.title, d.job_title, 'Software Engineer') AS "role",
      COALESCE(o.package, o.salary, '8 LPA') AS "package",
      COALESCE(o.salary, o.package, '8 LPA') AS "salary",
      COALESCE(o.offer_status, UPPER(o.status), 'PENDING') AS "status",
      o.offer_letter_number AS "offerLetterNumber",
      to_char(o.joining_date, 'YYYY-MM-DD') AS "joining",
      to_char(o.joining_date, 'YYYY-MM-DD') AS "joiningDate",
      o.offer_letter_url AS "offerLetterUrl",
      o.created_at AS "createdAt"
    FROM offers o
    LEFT JOIN students s ON s.id = o.student_id
    LEFT JOIN recruitment_drives d ON d.id = o.drive_id
    WHERE o.id = $1 AND (o.company_id = $2 OR d.company_id = $2)
  `;
  const { rows } = await pool.query(query, [id, companyId]);
  return rows[0];
};

export const getOfferForDownload = async (id, companyId) => {
  const query = `
    SELECT 
      o.id AS "id",
      COALESCE(o.offer_letter_number, 'OFF-' || o.id) AS "offerLetterNumber",
      o.drive_id AS "driveId",
      o.student_id AS "studentId",
      COALESCE(s.name, 'Candidate') AS "candidateName",
      s.email AS "candidateEmail",
      COALESCE(o.job_title, d.title, d.job_title, 'Software Engineer') AS "role",
      COALESCE(c.name, 'Company') AS "companyName",
      COALESCE(o.package, o.salary, '8 LPA') AS "package",
      COALESCE(o.offer_status, UPPER(o.status), 'PENDING') AS "status",
      to_char(COALESCE(o.joining_date, CURRENT_DATE + INTERVAL '90 days'), 'YYYY-MM-DD') AS "joiningDate",
      to_char(o.created_at, 'YYYY-MM-DD') AS "createdAt"
    FROM offers o
    LEFT JOIN students s ON s.id = o.student_id
    LEFT JOIN recruitment_drives d ON d.id = o.drive_id
    LEFT JOIN companies c ON c.id = COALESCE(o.company_id, d.company_id)
    WHERE o.id = $1 AND (o.company_id = $2 OR d.company_id = $2)
  `;
  const { rows } = await pool.query(query, [id, companyId]);
  return rows[0];
};

export const updateOfferStatus = async (id, statusOrData, companyId) => {
  const data = typeof statusOrData === 'object' && statusOrData !== null ? statusOrData : { status: statusOrData };
  const rawStatus = (data.status || data.offer_status || 'PENDING').toString().toUpperCase();
  const validStatuses = ['PENDING', 'SENT', 'ACCEPTED', 'DECLINED', 'REVOKED', 'EXPIRED'];
  const offerStatusUpper = validStatuses.includes(rawStatus) ? rawStatus : 'PENDING';
  const statusLower = offerStatusUpper.toLowerCase();

  const pkg = data.package ? data.package.trim() : null;
  const role = data.role ? data.role.trim() : null;
  let joining = null;
  if (data.joining && !isNaN(Date.parse(data.joining))) {
    joining = data.joining;
  }

  const query = `
    UPDATE offers
    SET 
      status = $2,
      offer_status = $3,
      package = COALESCE($4, package),
      salary = COALESCE($4, salary),
      job_title = COALESCE($5, job_title),
      joining_date = COALESCE($6, joining_date),
      updated_at = NOW()
    WHERE id = $1 AND (company_id = $7 OR drive_id IN (SELECT id FROM recruitment_drives WHERE company_id = $7))
    RETURNING *;
  `;
  const { rows } = await pool.query(query, [id, statusLower, offerStatusUpper, pkg, role, joining, companyId]);
  return rows[0];
};

export const updateOffer = async (id, data, companyId) => {
  return await updateOfferStatus(id, data, companyId);
};
export const deleteOffer = async (id, companyId) => {
  const query = `
    DELETE FROM offers
    WHERE id = $1 AND (company_id = $2 OR drive_id IN (SELECT id FROM recruitment_drives WHERE company_id = $2))
    RETURNING id;
  `;
  const { rows } = await pool.query(query, [id, companyId]);
  return rows[0];
};

