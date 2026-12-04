import bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';
import jwt from 'jsonwebtoken';
import { pool } from '../config/db.js';
import { sendWelcomeAndVerificationEmail } from './authEmail.service.js';

const MENTOR_CODE_REGEX = /^[A-Za-z0-9][A-Za-z0-9_-]{2,39}$/;

export const normalizeExpertise = (expertise) => {
  if (Array.isArray(expertise)) {
    return expertise.map((e) => String(e).trim()).filter(Boolean);
  }
  if (typeof expertise === 'string' && expertise.trim()) {
    return expertise.split(',').map((e) => e.trim()).filter(Boolean);
  }
  return [];
};

export const generateUniqueMentorCode = async (client = pool, associationType = 'platform') => {
  const prefix = associationType === 'college' ? 'MNT-COL' : 'MNT-PLT';
  const seqRes = await client.query(`SELECT COALESCE(MAX(id), 0) + 1 AS next_id FROM mentors`);
  const baseNum = 1000 + Number(seqRes.rows[0]?.next_id || 1);
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const code = `${prefix}-${String(baseNum + attempt).padStart(4, '0')}`;
    const exists = await client.query(
      `SELECT 1 FROM mentors WHERE UPPER(mentor_code) = UPPER($1) LIMIT 1`,
      [code]
    );
    if (exists.rowCount === 0) return code;
  }
  return `${prefix}-${Date.now().toString().slice(-6)}`;
};

export const createMentorRecord = async ({
  mentorCode,
  autoGenerateCode = true,
  name,
  email,
  phone,
  department,
  designation,
  expertise,
  bio,
  associationType = 'platform',
  collegeId = null,
  creationSource = 'platform_admin',
  createdByUserId = null,
  password = null,
}) => {
  const cleanName = String(name || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const normalizedAssoc = associationType === 'college' || creationSource === 'college_admin' ? 'college' : 'platform';
  const normalizedSource = creationSource === 'college_admin' ? 'college_admin' : 'platform_admin';

  if (!cleanName || cleanName.length < 2) {
    const err = new Error('Mentor full name is required');
    err.statusCode = 400;
    throw err;
  }
  if (!cleanEmail || !/^\S+@\S+\.\S+$/.test(cleanEmail)) {
    const err = new Error('Valid email address is required');
    err.statusCode = 400;
    throw err;
  }
  if (normalizedAssoc === 'college' && !collegeId) {
    const err = new Error('College selection is required for college-associated mentors');
    err.statusCode = 400;
    throw err;
  }

  const expertiseList = normalizeExpertise(expertise);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    if (normalizedAssoc === 'college') {
      const colRes = await client.query(`SELECT id, status FROM colleges WHERE id = $1 LIMIT 1`, [Number(collegeId)]);
      if (colRes.rowCount === 0) {
        const err = new Error('Selected college was not found');
        err.statusCode = 404;
        throw err;
      }
    }

    const emailDup = await client.query(
      `SELECT id FROM mentors WHERE LOWER(email) = LOWER($1)
       UNION
       SELECT id FROM users WHERE LOWER(email) = LOWER($1)
       UNION
       SELECT id FROM auth_users WHERE LOWER(email) = LOWER($1)
       LIMIT 1`,
      [cleanEmail]
    );
    if (emailDup.rowCount > 0) {
      const err = new Error('A mentor or account with this email already exists');
      err.statusCode = 409;
      throw err;
    }

    let finalCode = String(mentorCode || '').trim().toUpperCase();
    if (!finalCode) {
      if (!autoGenerateCode) {
        const err = new Error('Mentor ID is required');
        err.statusCode = 400;
        throw err;
      }
      finalCode = await generateUniqueMentorCode(client, normalizedAssoc);
    } else {
      if (!MENTOR_CODE_REGEX.test(finalCode)) {
        const err = new Error('Mentor ID must be 3-40 alphanumeric characters (letters, numbers, hyphens, underscores)');
        err.statusCode = 400;
        throw err;
      }
      const codeDup = await client.query(
        `SELECT id FROM mentors WHERE UPPER(mentor_code) = UPPER($1) LIMIT 1`,
        [finalCode]
      );
      if (codeDup.rowCount > 0) {
        const err = new Error(`Mentor ID "${finalCode}" already exists`);
        err.statusCode = 409;
        throw err;
      }
    }

    let userId = null;
    let regStatus = 'Not Registered';
    let activatedAt = null;
    let mentorStatus = 'pending';
    let verified = false;

    // Backward-compatible optional direct password provisioning by Admin
    if (password && String(password).trim().length >= 8) {
      const hashedPassword = await bcrypt.hash(String(password), 12);
      const authRes = await client.query(
        `INSERT INTO auth_users (email, password_hash, role, uuid_id)
         VALUES ($1, $2, 'mentor', $3)
         RETURNING id`,
        [cleanEmail, hashedPassword, randomUUID()]
      );
      const userRes = await client.query(
        `INSERT INTO users (full_name, auth_user_id, email, phone, department, designation, role)
         VALUES ($1, $2, $3, $4, $5, $6, 'mentor')
         RETURNING id`,
        [
          cleanName,
          authRes.rows[0].id,
          cleanEmail,
          phone ? String(phone).trim() : null,
          department ? String(department).trim() : null,
          designation ? String(designation).trim() : null,
        ]
      );
      userId = userRes.rows[0].id;
      regStatus = 'Account Active';
      activatedAt = new Date();
      mentorStatus = 'active';
      verified = true;
    }

    const mentorRes = await client.query(
      `INSERT INTO mentors (
         user_id, college_id, mentor_code, creation_source, association_type,
         name, email, phone, department, designation, bio,
         expertise, expertise_tags, is_active, status, verified,
         registration_status, created_by_user_id, account_activated_at
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$12,TRUE,$13,$14,$15,$16,$17)
       RETURNING *`,
      [
        userId,
        normalizedAssoc === 'college' ? Number(collegeId) : null,
        finalCode,
        normalizedSource,
        normalizedAssoc,
        cleanName,
        cleanEmail,
        phone ? String(phone).trim() : null,
        department ? String(department).trim() : null,
        designation ? String(designation).trim() : null,
        bio ? String(bio).trim() : null,
        expertiseList.length ? expertiseList : null,
        mentorStatus,
        verified,
        regStatus,
        createdByUserId || null,
        activatedAt,
      ]
    );

    await client.query('COMMIT');
    return mentorRes.rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

export const registerMentorAccount = async ({
  collegeId,
  collegeCode,
  mentorId,
  mentorCode,
  email,
  password,
  fullName,
}) => {
  const rawMentorCode = String(mentorCode || mentorId || '').trim();
  const rawCollegeIdentifier = String(collegeCode || collegeId || '').trim();
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const providedName = String(fullName || '').trim();

  if (!rawMentorCode) {
    const err = new Error('Mentor ID is required for mentor registration');
    err.statusCode = 400;
    throw err;
  }
  if (!normalizedEmail || !/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
    const err = new Error('Valid registered email is required');
    err.statusCode = 400;
    throw err;
  }
  if (
    String(password || '').length < 8 ||
    !/[A-Z]/.test(password) ||
    !/[0-9]/.test(password) ||
    !/[^A-Za-z0-9]/.test(password)
  ) {
    const err = new Error(
      'Password must be at least 8 characters and include an uppercase letter, digit, and special character'
    );
    err.statusCode = 422;
    throw err;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // SECURITY: Determine creation_source, association_type, and college_id strictly from DB
    const mentorRes = await client.query(
      `SELECT m.*, c.profile_code AS college_profile_code, c.name AS college_name, c.status AS college_status
       FROM mentors m
       LEFT JOIN colleges c ON c.id = m.college_id
       WHERE UPPER(BTRIM(COALESCE(m.mentor_code, ''))) = UPPER($1)
       LIMIT 1
       FOR UPDATE OF m`,
      [rawMentorCode]
    );

    if (mentorRes.rowCount === 0) {
      const err = new Error('Mentor ID not found. Please contact your College or Platform Administrator.');
      err.statusCode = 404;
      throw err;
    }

    const mentor = mentorRes.rows[0];
    const isCollegeAssociated = mentor.association_type === 'college' || mentor.college_id != null;

    if (isCollegeAssociated) {
      if (!rawCollegeIdentifier) {
        const err = new Error('College ID is required for college-associated mentor registration.');
        err.statusCode = 400;
        throw err;
      }

      const colRes = await client.query(
        `SELECT id, name, profile_code, status
         FROM colleges
         WHERE UPPER(BTRIM(COALESCE(profile_code, ''))) = UPPER($1)
            OR ($1 ~ '^[0-9]+$' AND id = $1::int)
         LIMIT 1`,
        [rawCollegeIdentifier]
      );
      if (colRes.rowCount === 0) {
        const err = new Error('Invalid College ID. College not found.');
        err.statusCode = 404;
        throw err;
      }
      const college = colRes.rows[0];
      if (Number(college.id) !== Number(mentor.college_id)) {
        const err = new Error('Mentor ID does not belong to the specified College ID.');
        err.statusCode = 403;
        throw err;
      }
      if (String(college.status || '').toLowerCase() !== 'approved') {
        const err = new Error('College registration is inactive. Please contact your college administrator.');
        err.statusCode = 403;
        throw err;
      }
    } else {
      // Platform-level mentor must be created by platform_admin and cannot be spoofed with a college path
      if (mentor.creation_source !== 'platform_admin') {
        const err = new Error('Invalid mentor creation source configuration.');
        err.statusCode = 403;
        throw err;
      }
      if (rawCollegeIdentifier) {
        const err = new Error('This Mentor ID is a platform-level mentor record; College ID is not applicable.');
        err.statusCode = 400;
        throw err;
      }
    }

    if (String(mentor.email || '').trim().toLowerCase() !== normalizedEmail) {
      const err = new Error('Email does not match the mentor record.');
      err.statusCode = 400;
      throw err;
    }

    if (
      mentor.is_active === false ||
      String(mentor.registration_status || '').toLowerCase() === 'disabled'
    ) {
      const err = new Error('Mentor record is disabled. Please contact administrator.');
      err.statusCode = 403;
      throw err;
    }

    if (
      mentor.user_id ||
      String(mentor.registration_status || '').toLowerCase() === 'account active'
    ) {
      const err = new Error('Mentor account already registered. Please log in instead.');
      err.statusCode = 409;
      throw err;
    }

    const existingAuth = await client.query(
      `SELECT id FROM auth_users WHERE LOWER(email) = LOWER($1) LIMIT 1 FOR UPDATE`,
      [normalizedEmail]
    );
    if (existingAuth.rowCount > 0) {
      const err = new Error('An account already exists for this email. Please log in instead.');
      err.statusCode = 409;
      throw err;
    }

    const resolvedName = providedName || mentor.name || normalizedEmail.split('@')[0];
    const passwordHash = await bcrypt.hash(String(password), 10);
    const uuid = randomUUID();

    const authResult = await client.query(
      `INSERT INTO auth_users (email, password_hash, role, uuid_id)
       VALUES ($1, $2, 'mentor', $3)
       RETURNING id, uuid_id`,
      [normalizedEmail, passwordHash, uuid]
    );
    const authUserId = authResult.rows[0].id;

    const userResult = await client.query(
      `INSERT INTO users (full_name, auth_user_id, email, role, phone, department, designation, username, created_at)
       VALUES ($1, $2, $3, 'mentor', $4, $5, $6, $7, NOW())
       RETURNING id`,
      [
        resolvedName,
        authUserId,
        normalizedEmail,
        mentor.phone || null,
        mentor.department || null,
        mentor.designation || null,
        normalizedEmail.split('@')[0],
      ]
    );
    const userId = userResult.rows[0].id;

    await client.query(
      `UPDATE mentors
       SET user_id = $1,
           name = COALESCE(NULLIF(BTRIM(name), ''), $2),
           registration_status = 'Account Active',
           account_activated_at = NOW(),
           status = 'active',
           verified = TRUE,
           is_active = TRUE
       WHERE id = $3`,
      [userId, resolvedName, mentor.id]
    );

    await client.query('COMMIT');

    sendWelcomeAndVerificationEmail({
      authUserId,
      userId,
      email: normalizedEmail,
      name: resolvedName,
      role: 'mentor',
      collegeName: mentor.college_name || '',
    }).catch((err) => console.warn('[mentor-auth] Welcome email deferred:', err.message));

    const token = jwt.sign(
      {
        id: userId,
        uid: userId,
        userId: uuid,
        authUserId,
        email: normalizedEmail,
        role: 'mentor',
        mentorId: mentor.id,
        collegeId: mentor.college_id || null,
      },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    return {
      token,
      user: {
        id: userId,
        userId: uuid,
        email: normalizedEmail,
        name: resolvedName,
        role: 'mentor',
        mentorId: mentor.id,
        mentorCode: mentor.mentor_code,
        creationSource: mentor.creation_source,
        associationType: mentor.association_type,
        collegeId: mentor.college_id || null,
        collegeCode: mentor.college_profile_code || null,
      },
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

export const listCollegeMentors = async (collegeId, { search, registrationStatus, page = 1, limit = 50 } = {}) => {
  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  const parsedLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
  const offset = (parsedPage - 1) * parsedLimit;

  const conditions = [`m.college_id = $1`];
  const values = [Number(collegeId)];

  if (registrationStatus && registrationStatus !== 'all') {
    values.push(registrationStatus);
    conditions.push(`m.registration_status = $${values.length}`);
  }
  if (search && String(search).trim()) {
    values.push(`%${String(search).trim()}%`);
    conditions.push(
      `(COALESCE(m.name, u.full_name, '') ILIKE $${values.length}
        OR COALESCE(m.email, u.email, '') ILIKE $${values.length}
        OR COALESCE(m.mentor_code, '') ILIKE $${values.length}
        OR COALESCE(m.department, '') ILIKE $${values.length})`
    );
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;
  const countRes = await pool.query(
    `SELECT COUNT(*)::int AS total FROM mentors m LEFT JOIN users u ON u.id = m.user_id ${whereClause}`,
    values
  );

  const listRes = await pool.query(
    `SELECT m.id, m.user_id AS "userId", m.college_id AS "collegeId",
            c.profile_code AS "collegeCode", c.name AS "collegeName",
            m.mentor_code AS "mentorCode", m.creation_source AS "creationSource",
            m.association_type AS "associationType",
            COALESCE(m.name, u.full_name) AS name,
            COALESCE(m.email, u.email) AS email,
            COALESCE(m.phone, u.phone) AS phone,
            m.department, m.designation, m.bio,
            COALESCE(m.expertise, m.expertise_tags, ARRAY[]::text[]) AS expertise,
            m.registration_status AS "registrationStatus",
            m.is_active AS "isActive", m.status, m.verified,
            m.account_activated_at AS "accountActivatedAt",
            m.created_at AS "createdAt"
     FROM mentors m
     LEFT JOIN users u ON u.id = m.user_id
     LEFT JOIN colleges c ON c.id = m.college_id
     ${whereClause}
     ORDER BY m.id DESC
     LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
    [...values, parsedLimit, offset]
  );

  return {
    mentors: listRes.rows,
    total: Number(countRes.rows[0]?.total || 0),
    page: parsedPage,
    limit: parsedLimit,
  };
};

export const updateCollegeMentor = async (collegeId, mentorId, payload = {}) => {
  const existing = await pool.query(
    `SELECT id, college_id, user_id FROM mentors WHERE id = $1 LIMIT 1`,
    [Number(mentorId)]
  );
  if (existing.rowCount === 0) return { notFound: true };
  if (Number(existing.rows[0].college_id) !== Number(collegeId)) {
    return { forbidden: true };
  }

  const expertiseList = payload.expertise !== undefined ? normalizeExpertise(payload.expertise) : null;
  const regStatus = payload.registrationStatus || null;
  const isActiveUpdate = regStatus === 'Disabled' ? false : (regStatus === 'Not Registered' || regStatus === 'Account Active' ? true : null);

  const updated = await pool.query(
    `UPDATE mentors
     SET name = COALESCE($1, name),
         phone = COALESCE($2, phone),
         department = COALESCE($3, department),
         designation = COALESCE($4, designation),
         bio = COALESCE($5, bio),
         expertise = COALESCE($6, expertise),
         expertise_tags = COALESCE($6, expertise_tags),
         registration_status = COALESCE($7, registration_status),
         is_active = COALESCE($8, is_active)
     WHERE id = $9 AND college_id = $10
     RETURNING id, mentor_code AS "mentorCode", name, email, phone, department, designation,
               registration_status AS "registrationStatus", is_active AS "isActive"`,
    [
      payload.name ? String(payload.name).trim() : null,
      payload.phone !== undefined ? (payload.phone ? String(payload.phone).trim() : null) : null,
      payload.department !== undefined ? (payload.department ? String(payload.department).trim() : null) : null,
      payload.designation !== undefined ? (payload.designation ? String(payload.designation).trim() : null) : null,
      payload.bio !== undefined ? (payload.bio ? String(payload.bio).trim() : null) : null,
      expertiseList,
      regStatus,
      isActiveUpdate,
      Number(mentorId),
      Number(collegeId),
    ]
  );

  return { mentor: updated.rows[0] };
};

export const toggleCollegeMentorStatus = async (collegeId, mentorId) => {
  const existing = await pool.query(
    `SELECT id, college_id, user_id, is_active FROM mentors WHERE id = $1 LIMIT 1`,
    [Number(mentorId)]
  );
  if (existing.rowCount === 0) return { notFound: true };
  if (Number(existing.rows[0].college_id) !== Number(collegeId)) {
    return { forbidden: true };
  }

  const row = existing.rows[0];
  const nextActive = !row.is_active;
  const nextRegStatus = nextActive
    ? (row.user_id ? 'Account Active' : 'Not Registered')
    : 'Disabled';

  const updated = await pool.query(
    `UPDATE mentors
     SET is_active = $1,
         registration_status = $2
     WHERE id = $3 AND college_id = $4
     RETURNING id, is_active AS "isActive", registration_status AS "registrationStatus"`,
    [nextActive, nextRegStatus, Number(mentorId), Number(collegeId)]
  );

  return { mentor: updated.rows[0] };
};

