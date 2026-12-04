
import { pool } from '../../../config/db.js';
import { syncRecruitmentProgressToCollege } from '../../../services/recruitmentStatusSync.service.js';

const VALID_STATUSES = [
  'PENDING',
  'SENT',
  'ACCEPTED',
  'DECLINED',
  'REVOKED',
  'EXPIRED',
];

// Validate and normalize joining date
const normalizeJoiningDate = (value) => {
  if (!value) return null;

  const date = String(value).trim();

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error('Invalid joining date');
  }

  const parsedDate = new Date(`${date}T00:00:00.000Z`);

  if (
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== date
  ) {
    throw new Error('Invalid joining date');
  }

  return date;
};

// Normalize offer status
const normalizeStatus = (value, defaultStatus = 'PENDING') => {
  const status = String(value || defaultStatus).trim().toUpperCase();

  if (!VALID_STATUSES.includes(status)) {
    throw new Error('Invalid offer status');
  }

  return status;
};

// =====================================================
// CREATE OFFER
// =====================================================

export const createOffer = async (companyId, data) => {
  const client = await pool.connect();
  let transactionStarted = false;

  try {
    await client.query('BEGIN');
    transactionStarted = true;

    // 1. Validate candidate ID
    const rawCandidateId = String(
      data.candidateId || data.candidate_id || ''
    ).trim();

    if (!/^\d+$/.test(rawCandidateId) || Number(rawCandidateId) <= 0) {
      throw new Error('Invalid candidate ID');
    }

    const candidateId = Number(rawCandidateId);

    // 2. Find candidate's student-drive record
    let sdpResult = await client.query(
      `SELECT id, student_id, drive_id, company_id
       FROM student_drive_progress
       WHERE id = $1 AND company_id = $2
       LIMIT 1`,
      [candidateId, companyId]
    );

    // If candidate ID is a student ID, find the corresponding drive record
    if (sdpResult.rows.length === 0) {
      sdpResult = await client.query(
        `SELECT id, student_id, drive_id, company_id
         FROM student_drive_progress
         WHERE student_id = $1 AND company_id = $2
         ORDER BY updated_at DESC NULLS LAST, id DESC
         LIMIT 1`,
        [candidateId, companyId]
      );
    }

    if (sdpResult.rows.length === 0) {
      throw new Error(
        'This candidate is not registered in any recruitment drive belonging to your company'
      );
    }

    const candidate = sdpResult.rows[0];

    const studentId = candidate.student_id;
    const driveId = data.driveId || data.drive_id || candidate.drive_id;

    if (!studentId || !driveId) {
      throw new Error('Student ID or recruitment drive ID is missing');
    }

    // 3. Verify recruitment drive belongs to the company
    const driveResult = await client.query(
      `SELECT id
       FROM recruitment_drives
       WHERE id = $1 AND company_id = $2
       LIMIT 1`,
      [driveId, companyId]
    );

    if (driveResult.rows.length === 0) {
      throw new Error('Invalid recruitment drive for this company');
    }

    // 4. Verify student exists
    const studentResult = await client.query(
      `SELECT id, name, email
       FROM students
       WHERE id = $1
       LIMIT 1`,
      [studentId]
    );

    if (studentResult.rows.length === 0) {
      throw new Error('Student record not found');
    }

    // 5. Prepare offer details
    const jobTitle = String(
      data.role || data.job_title || data.title || 'Software Engineer'
    ).trim();

    const salaryPackage = String(
      data.package || data.salary || ''
    ).trim();

    if (!salaryPackage) {
      throw new Error('Offer package is required');
    }

    const offerStatus = normalizeStatus(
      data.offer_status || data.status,
      'PENDING'
    );

    const statusLower = offerStatus.toLowerCase();

    const joiningDate = normalizeJoiningDate(
      data.joining || data.joining_date
    );

    const offerLetterNumber =
      data.offer_letter_number ||
      `OFF-${Date.now()}-${companyId}-${studentId}`;

    // 6. Check whether an offer already exists
    const existingOffer = await client.query(
      `SELECT id
       FROM offers
       WHERE drive_id = $1 AND student_id = $2
       LIMIT 1
       FOR UPDATE`,
      [driveId, studentId]
    );

    let offer;

    if (existingOffer.rows.length > 0) {
      // Update existing offer
      const updateResult = await client.query(
        `UPDATE offers
         SET
           company_id = $1,
           job_title = $2,
           salary = $3,
           package = $3,
           offer_letter_number = $4,
           status = $5,
           offer_status = $6,
           joining_date = COALESCE($7, joining_date),
           updated_at = NOW()
         WHERE id = $8
         RETURNING *`,
        [
          companyId,
          jobTitle,
          salaryPackage,
          offerLetterNumber,
          statusLower,
          offerStatus,
          joiningDate,
          existingOffer.rows[0].id,
        ]
      );

      offer = updateResult.rows[0];
    } else {
      // Create new offer
      const insertResult = await client.query(
        `INSERT INTO offers (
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
        VALUES (
          $1, $2, $3, $4, $5, $6,
          $7, $8, $9, $10, NOW(), NOW()
        )
        RETURNING *`,
        [
          companyId,
          driveId,
          studentId,
          jobTitle,
          salaryPackage,
          salaryPackage,
          offerLetterNumber,
          statusLower,
          offerStatus,
          joiningDate,
        ]
      );

      offer = insertResult.rows[0];
    }

    // 7. Update candidate placement stage
    await client.query(
      `UPDATE student_drive_progress
       SET
         stage = 'selected',
         current_stage = 'selection',
         updated_at = NOW()
       WHERE id = $1 AND company_id = $2`,
      [candidate.id, companyId]
    );

    await syncRecruitmentProgressToCollege(client, {
      studentIds: [studentId],
      companyId,
      stage: offerStatus === 'ACCEPTED' ? 'Selected' : 'Offered',
      round: offerStatus === 'ACCEPTED' ? 'Offer Accepted' : 'Offer Extended',
    });

    await client.query('COMMIT');
    transactionStarted = false;

    // 8. Create student notification after offer creation
    try {
      const userResult = await pool.query(
        `SELECT user_id
         FROM students
         WHERE id = $1`,
        [studentId]
      );

      const studentUserId = userResult.rows[0]?.user_id;

      if (studentUserId) {
        await pool.query(
          `INSERT INTO notifications (
            user_id,
            title,
            message,
            type,
            link_url,
            created_at
          )
          VALUES ($1, $2, $3, $4, $5, NOW())`,
          [
            studentUserId,
            `New Job Offer: ${jobTitle}`,
            `Congratulations! You have received a job offer for ${jobTitle} (${salaryPackage}).`,
            'success',
            '/student/placement',
          ]
        );
      }
    } catch (notificationError) {
      console.warn(
        'Offer created, but notification failed:',
        notificationError.message
      );
    }

    return offer;
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('Offer rollback failed:', rollbackError.message);
      }
    }

    console.error('CREATE OFFER ERROR:', error.message);
    throw error;
  } finally {
    client.release();
  }
};

// =====================================================
// GET ALL OFFERS
// =====================================================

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

      COALESCE(
        o.job_title,
        d.title,
        d.job_title,
        'Software Engineer'
      ) AS "role",

      COALESCE(o.package, o.salary, '8 LPA') AS "package",
      COALESCE(o.salary, o.package, '8 LPA') AS "salary",

      COALESCE(
        o.offer_status,
        UPPER(o.status),
        'PENDING'
      ) AS "status",

      o.offer_letter_number AS "offerLetterNumber",

      TO_CHAR(o.joining_date, 'YYYY-MM-DD') AS "joining",
      TO_CHAR(o.joining_date, 'YYYY-MM-DD') AS "joiningDate",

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

// =====================================================
// GET OFFER BY ID
// =====================================================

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

      COALESCE(
        o.job_title,
        d.title,
        d.job_title,
        'Software Engineer'
      ) AS "role",

      COALESCE(o.package, o.salary, '8 LPA') AS "package",
      COALESCE(o.salary, o.package, '8 LPA') AS "salary",

      COALESCE(
        o.offer_status,
        UPPER(o.status),
        'PENDING'
      ) AS "status",

      o.offer_letter_number AS "offerLetterNumber",

      TO_CHAR(o.joining_date, 'YYYY-MM-DD') AS "joining",
      TO_CHAR(o.joining_date, 'YYYY-MM-DD') AS "joiningDate",

      o.offer_letter_url AS "offerLetterUrl",
      o.created_at AS "createdAt"

    FROM offers o
    LEFT JOIN students s ON s.id = o.student_id
    LEFT JOIN recruitment_drives d ON d.id = o.drive_id

    WHERE o.id = $1
      AND (o.company_id = $2 OR d.company_id = $2)

    LIMIT 1
  `;

  const { rows } = await pool.query(query, [id, companyId]);

  return rows[0] || null;
};

// =====================================================
// GET OFFER DATA FOR DOWNLOAD
// =====================================================

export const getOfferForDownload = async (id, companyId) => {
  const query = `
    SELECT
      o.id AS "id",

      COALESCE(
        o.offer_letter_number,
        'OFF-' || o.id
      ) AS "offerLetterNumber",

      o.drive_id AS "driveId",
      o.student_id AS "studentId",

      COALESCE(s.name, 'Candidate') AS "candidateName",
      s.email AS "candidateEmail",

      COALESCE(
        o.job_title,
        d.title,
        d.job_title,
        'Software Engineer'
      ) AS "role",

      COALESCE(c.name, 'Company') AS "companyName",

      COALESCE(o.package, o.salary, '8 LPA') AS "package",

      COALESCE(
        o.offer_status,
        UPPER(o.status),
        'PENDING'
      ) AS "status",

      TO_CHAR(
        COALESCE(
          o.joining_date,
          CURRENT_DATE + INTERVAL '90 days'
        ),
        'YYYY-MM-DD'
      ) AS "joiningDate",

      TO_CHAR(o.created_at, 'YYYY-MM-DD') AS "createdAt"

    FROM offers o
    LEFT JOIN students s ON s.id = o.student_id
    LEFT JOIN recruitment_drives d ON d.id = o.drive_id
    LEFT JOIN companies c
      ON c.id = COALESCE(o.company_id, d.company_id)

    WHERE o.id = $1
      AND (o.company_id = $2 OR d.company_id = $2)

    LIMIT 1
  `;

  const { rows } = await pool.query(query, [id, companyId]);

  return rows[0] || null;
};

// =====================================================
// UPDATE OFFER STATUS / DETAILS
// =====================================================

export const updateOfferStatus = async (id, statusOrData, companyId) => {
  const data =
    typeof statusOrData === 'object' && statusOrData !== null
      ? statusOrData
      : { status: statusOrData };

  const offerStatus = normalizeStatus(
    data.status || data.offer_status,
    'PENDING'
  );

  const statusLower = offerStatus.toLowerCase();

  const packageValue =
    data.package || data.salary
      ? String(data.package || data.salary).trim()
      : null;

  const roleValue =
    data.role || data.job_title || data.title
      ? String(data.role || data.job_title || data.title).trim()
      : null;

  const joiningDate = normalizeJoiningDate(
    data.joining || data.joining_date
  );

  const client = await pool.connect();
  let updatedOffer = null;
  let studentUserId = null;
  let companyName = null;

  try {
    await client.query('BEGIN');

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

      WHERE id = $1
        AND (
          company_id = $7
          OR drive_id IN (
            SELECT id
            FROM recruitment_drives
            WHERE company_id = $7
          )
        )

      RETURNING *
    `;

    const { rows } = await client.query(query, [
      id,
      statusLower,
      offerStatus,
      packageValue,
      roleValue,
      joiningDate,
      companyId,
    ]);

    updatedOffer = rows[0] || null;
    if (!updatedOffer) {
      await client.query('ROLLBACK');
      return null;
    }

    const metaRes = await client.query(
      `SELECT s.user_id, c.name AS company_name
       FROM students s
       LEFT JOIN companies c ON c.id = $2
       WHERE s.id = $1
       LIMIT 1`,
      [updatedOffer.student_id, companyId]
    );
    studentUserId = metaRes.rows[0]?.user_id || null;
    companyName = metaRes.rows[0]?.company_name || null;

    if (offerStatus === 'ACCEPTED') {
      await client.query(
        `UPDATE students
         SET placement_status = 'Placed',
             placed_at = COALESCE($2, placed_at),
             package = COALESCE($3, package)
         WHERE id = $1`,
        [updatedOffer.student_id, companyName, updatedOffer.package || updatedOffer.salary || null]
      );
      if (updatedOffer.drive_id) {
        await client.query(
          `UPDATE student_drive_progress
           SET stage = 'selected', current_stage = 'selection', updated_at = NOW()
           WHERE student_id = $1 AND drive_id = $2`,
          [updatedOffer.student_id, updatedOffer.drive_id]
        );
      }
      await syncRecruitmentProgressToCollege(client, {
        studentIds: [updatedOffer.student_id],
        companyId,
        stage: 'Selected',
        round: 'Offer Accepted',
      });
    } else if (['DECLINED', 'REVOKED', 'EXPIRED'].includes(offerStatus)) {
      if (updatedOffer.drive_id) {
        await client.query(
          `UPDATE student_drive_progress
           SET stage = $3, updated_at = NOW()
           WHERE student_id = $1 AND drive_id = $2`,
          [updatedOffer.student_id, updatedOffer.drive_id, statusLower]
        );
      }
      await syncRecruitmentProgressToCollege(client, {
        studentIds: [updatedOffer.student_id],
        companyId,
        stage: statusLower,
        round: `Offer ${offerStatus}`,
      });
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  try {
    if (studentUserId) {
      await pool.query(
        `INSERT INTO notifications (user_id, title, message, type, link_url, created_at)
         VALUES ($1, $2, $3, 'offer_status', '/student/placement', NOW())`,
        [
          studentUserId,
          `Offer Status Updated: ${offerStatus}`,
          `Your offer${updatedOffer.job_title ? ` for ${updatedOffer.job_title}` : ''} is now ${offerStatus}.`,
        ]
      );
    }
  } catch (syncError) {
    console.warn('Offer status updated, but notification failed:', syncError.message);
  }

  return updatedOffer;
};

// =====================================================
// UPDATE OFFER
// =====================================================

export const updateOffer = async (id, data, companyId) => {
  return updateOfferStatus(id, data, companyId);
};

// =====================================================
// DELETE OFFER
// =====================================================

export const deleteOffer = async (id, companyId) => {
  const query = `
    DELETE FROM offers
    WHERE id = $1
      AND (
        company_id = $2
        OR drive_id IN (
          SELECT id
          FROM recruitment_drives
          WHERE company_id = $2
        )
      )
    RETURNING id
  `;

  const { rows } = await pool.query(query, [id, companyId]);

  return rows[0] || null;
};
