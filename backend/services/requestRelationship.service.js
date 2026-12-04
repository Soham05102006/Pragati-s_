import { pool } from '../config/db.js';
import { resolveUserIntId, getCollegeId } from '../utils/userResolver.js';
import { ROLE_ALLOWED_TARGET_ROLES, VALID_ROLES } from '../constants/requestCategories.js';

const normalizeRole = (role) => String(role || '').trim().toLowerCase();

export const resolveActorIdentity = async (authUser) => {
  const userId = await resolveUserIntId(authUser?.id ?? authUser?.uid ?? authUser?.userId);
  if (!userId) {
    const err = new Error('Authenticated user identity could not be resolved');
    err.statusCode = 401;
    throw err;
  }

  const { rows } = await pool.query(
    `SELECT u.id, u.full_name, u.email, LOWER(COALESCE(u.role, $2)) AS role
     FROM users u
     WHERE u.id = $1
     LIMIT 1`,
    [userId, normalizeRole(authUser?.role) || 'student']
  );

  if (!rows[0]) {
    const err = new Error('User record not found');
    err.statusCode = 401;
    throw err;
  }

  const role = normalizeRole(authUser?.role || rows[0].role);
  if (!VALID_ROLES.includes(role)) {
    const err = new Error('Unsupported user role');
    err.statusCode = 403;
    throw err;
  }

  let collegeId = null;
  let companyId = null;
  let mentorId = null;
  let studentId = null;

  if (role === 'student') {
    const sRes = await pool.query(
      `SELECT id, college_id, mentor_id, batch FROM students WHERE user_id = $1 LIMIT 1`,
      [userId]
    );
    if (sRes.rows[0]) {
      studentId = Number(sRes.rows[0].id);
      collegeId = sRes.rows[0].college_id ? Number(sRes.rows[0].college_id) : null;
      mentorId = sRes.rows[0].mentor_id ? Number(sRes.rows[0].mentor_id) : null;
    }
  } else if (role === 'college') {
    collegeId = await getCollegeId({ ...authUser, id: userId, role: 'college' });
    if (!collegeId) {
      const cRes = await pool.query(`SELECT id FROM colleges WHERE user_id = $1 LIMIT 1`, [userId]);
      collegeId = cRes.rows[0] ? Number(cRes.rows[0].id) : null;
    }
  } else if (role === 'mentor') {
    const mRes = await pool.query(`SELECT id, college_id FROM mentors WHERE user_id = $1 LIMIT 1`, [userId]);
    if (mRes.rows[0]) {
      mentorId = Number(mRes.rows[0].id);
      collegeId = mRes.rows[0].college_id ? Number(mRes.rows[0].college_id) : null;
    }
  } else if (role === 'company') {
    const coRes = await pool.query(
      `SELECT id FROM companies WHERE user_id = $1 OR id = $2 LIMIT 1`,
      [userId, Number(authUser?.companyId) || null]
    );
    if (coRes.rows[0]) {
      companyId = Number(coRes.rows[0].id);
    }
  }

  return {
    userId,
    role,
    fullName: rows[0].full_name || rows[0].email,
    email: rows[0].email,
    studentId,
    mentorId,
    collegeId,
    companyId,
  };
};

const queryStudentReceivers = async (actor, targetRole) => {
  if (targetRole === 'admin') {
    const { rows } = await pool.query(
      `SELECT DISTINCT u.id AS "userId", 'admin' AS role, COALESCE(NULLIF(BTRIM(u.full_name), ''), u.email) AS name,
              u.email, 'Platform Administration' AS subtitle
       FROM users u
       WHERE LOWER(u.role) = 'admin'
       ORDER BY name ASC`
    );
    return rows;
  }

  if (targetRole === 'college') {
    const { rows } = await pool.query(
      `SELECT DISTINCT u.id AS "userId", 'college' AS role,
              COALESCE(NULLIF(BTRIM(col.name), ''), NULLIF(BTRIM(u.full_name), ''), u.email) AS name,
              u.email,
              COALESCE(col.location, 'Associated College') AS subtitle,
              col.id AS "collegeId"
       FROM students s
       JOIN colleges col ON (
         s.college_id = col.id
         OR (s.college_id IS NULL AND s.college IS NOT NULL AND LOWER(BTRIM(s.college)) = LOWER(BTRIM(col.name)))
       )
       JOIN users u ON u.id = col.user_id
       WHERE s.user_id = $1
       ORDER BY name ASC`,
      [actor.userId]
    );
    return rows;
  }

  if (targetRole === 'mentor') {
    const { rows } = await pool.query(
      `SELECT DISTINCT u.id AS "userId", 'mentor' AS role,
              COALESCE(NULLIF(BTRIM(m.name), ''), NULLIF(BTRIM(u.full_name), ''), u.email) AS name,
              u.email,
              CASE WHEN m.expertise IS NOT NULL AND array_length(m.expertise, 1) > 0
                THEN array_to_string(m.expertise[1:2], ', ')
                ELSE 'Assigned Mentor'
              END AS subtitle,
              m.id AS "mentorId"
       FROM students s
       JOIN mentors m ON (
         s.mentor_id = m.id
         OR (s.college_id IS NOT NULL AND m.college_id = s.college_id)
         OR EXISTS (
           SELECT 1 FROM assignments a
           WHERE a.mentor_id = m.id AND (a.student_id = s.id OR a.student_id = s.user_id)
         )
         OR EXISTS (
           SELECT 1 FROM mentor_batch_assignments mba
           WHERE mba.mentor_id = m.id
             AND mba.status = 'active'
             AND (mba.batch_id IS NULL OR LOWER(BTRIM(COALESCE(s.batch, ''))) = LOWER(BTRIM(mba.batch_id)))
         )
         OR EXISTS (
           SELECT 1 FROM mentor_course_student_access mcsa
           JOIN courses c ON c.id = mcsa.course_id
           WHERE c.mentor_id = m.id AND (mcsa.student_id = s.id OR mcsa.student_id = s.user_id)
         )
         OR EXISTS (
           SELECT 1 FROM student_drive_progress sdp
           JOIN recruitment_drives rd ON rd.id = sdp.drive_id
           WHERE sdp.student_id = s.id AND (rd.mentor_id = m.user_id OR rd.mentor_id = m.id)
         )
         OR EXISTS (
           SELECT 1 FROM training_progress tp
           JOIN trainings t ON t.training_id = tp.training_id
           WHERE tp.candidate_id = s.id AND t.mentor_id = m.id
         )
       )
       JOIN users u ON u.id = m.user_id
       WHERE s.user_id = $1
         AND u.id <> $1
       ORDER BY name ASC`,
      [actor.userId]
    );
    return rows;
  }

  return [];
};

const queryCollegeReceivers = async (actor, targetRole) => {
  if (targetRole === 'admin') {
    const { rows } = await pool.query(
      `SELECT DISTINCT u.id AS "userId", 'admin' AS role, COALESCE(NULLIF(BTRIM(u.full_name), ''), u.email) AS name,
              u.email, 'Platform Administration' AS subtitle
       FROM users u
       WHERE LOWER(u.role) = 'admin'
       ORDER BY name ASC`
    );
    return rows;
  }

  if (!actor.collegeId) return [];

  if (targetRole === 'student') {
    const { rows } = await pool.query(
      `SELECT DISTINCT u.id AS "userId", 'student' AS role,
              COALESCE(NULLIF(BTRIM(s.full_name), ''), NULLIF(BTRIM(s.name), ''), NULLIF(BTRIM(u.full_name), ''), u.email) AS name,
              u.email,
              COALESCE(NULLIF(BTRIM(s.department), ''), NULLIF(BTRIM(s.branch), ''), 'Student') AS subtitle,
              s.id AS "studentId"
       FROM students s
       JOIN users u ON u.id = s.user_id
       LEFT JOIN colleges col ON col.id = $1
       WHERE (s.college_id = $1 OR (s.college_id IS NULL AND col.name IS NOT NULL AND LOWER(BTRIM(COALESCE(s.college, ''))) = LOWER(BTRIM(col.name))))
         AND u.id <> $2
       ORDER BY name ASC`,
      [actor.collegeId, actor.userId]
    );
    return rows;
  }

  if (targetRole === 'mentor') {
    const { rows } = await pool.query(
      `SELECT DISTINCT u.id AS "userId", 'mentor' AS role,
              COALESCE(NULLIF(BTRIM(m.name), ''), NULLIF(BTRIM(u.full_name), ''), u.email) AS name,
              u.email,
              COALESCE(u.designation, 'Associated Mentor') AS subtitle,
              m.id AS "mentorId"
       FROM mentors m
       JOIN users u ON u.id = m.user_id
       WHERE u.id <> $2
         AND (
           m.college_id = $1
           OR EXISTS (
             SELECT 1 FROM students s
             WHERE s.college_id = $1 AND s.mentor_id = m.id
           )
           OR EXISTS (
             SELECT 1 FROM student_drive_progress sdp
             JOIN recruitment_drives rd ON rd.id = sdp.drive_id
             WHERE sdp.college_id = $1 AND (rd.mentor_id = m.user_id OR rd.mentor_id = m.id)
           )
           OR EXISTS (
             SELECT 1 FROM assignments a
             JOIN students s ON (s.id = a.student_id OR s.user_id = a.student_id)
             WHERE a.mentor_id = m.id AND s.college_id = $1
           )
           OR EXISTS (
             SELECT 1 FROM mentor_course_student_access mcsa
             JOIN courses c ON c.id = mcsa.course_id
             JOIN students s ON (s.id = mcsa.student_id OR s.user_id = mcsa.student_id)
             WHERE c.mentor_id = m.id AND s.college_id = $1
           )
         )
       ORDER BY name ASC`,
      [actor.collegeId, actor.userId]
    );
    return rows;
  }

  if (targetRole === 'company') {
    const { rows } = await pool.query(
      `SELECT DISTINCT u.id AS "userId", 'company' AS role,
              COALESCE(NULLIF(BTRIM(co.name), ''), NULLIF(BTRIM(u.full_name), ''), u.email) AS name,
              u.email,
              COALESCE(co.industry, 'Partner Company') AS subtitle,
              co.id AS "companyId"
       FROM companies co
       JOIN users u ON u.id = co.user_id
       WHERE u.id <> $2
         AND (
           EXISTS (
             SELECT 1 FROM student_drive_progress sdp
             LEFT JOIN recruitment_drives rd ON rd.id = sdp.drive_id
             LEFT JOIN students s ON s.id = sdp.student_id
             WHERE (sdp.college_id = $1 OR s.college_id = $1)
               AND (sdp.company_id = co.id OR rd.company_id = co.id)
           )
           OR EXISTS (
             SELECT 1 FROM student_nominations sn
             LEFT JOIN students s ON s.id = sn.student_id
             WHERE (sn.college_id = $1 OR s.college_id = $1)
               AND sn.company_id = co.id
           )
           OR EXISTS (
             SELECT 1 FROM placement_drives pd
             WHERE pd.college_id = $1
               AND LOWER(BTRIM(COALESCE(pd.company, ''))) = LOWER(BTRIM(co.name))
           )
           OR EXISTS (
             SELECT 1 FROM drive_nominations dn
             JOIN students s ON s.id = dn.student_id
             JOIN recruitment_drives rd ON rd.id = dn.drive_id
             WHERE s.college_id = $1 AND rd.company_id = co.id
           )
         )
       ORDER BY name ASC`,
      [actor.collegeId, actor.userId]
    );
    return rows;
  }

  return [];
};

const queryMentorReceivers = async (actor, targetRole) => {
  if (targetRole === 'admin') {
    const { rows } = await pool.query(
      `SELECT DISTINCT u.id AS "userId", 'admin' AS role, COALESCE(NULLIF(BTRIM(u.full_name), ''), u.email) AS name,
              u.email, 'Platform Administration' AS subtitle
       FROM users u
       WHERE LOWER(u.role) = 'admin'
       ORDER BY name ASC`
    );
    return rows;
  }

  if (targetRole === 'student') {
    const { rows } = await pool.query(
      `SELECT DISTINCT u.id AS "userId", 'student' AS role,
              COALESCE(NULLIF(BTRIM(s.full_name), ''), NULLIF(BTRIM(s.name), ''), NULLIF(BTRIM(u.full_name), ''), u.email) AS name,
              u.email,
              COALESCE(NULLIF(BTRIM(s.department), ''), NULLIF(BTRIM(s.batch), ''), 'Assigned Mentee') AS subtitle,
              s.id AS "studentId"
       FROM students s
       JOIN users u ON u.id = s.user_id
       LEFT JOIN mentors m ON m.user_id = $1
       WHERE u.id <> $1
         AND (
           (m.id IS NOT NULL AND s.mentor_id = m.id)
           OR (m.id IS NOT NULL AND m.college_id IS NOT NULL AND s.college_id = m.college_id)
           OR (m.id IS NOT NULL AND EXISTS (
             SELECT 1 FROM assignments a WHERE a.mentor_id = m.id AND (a.student_id = s.id OR a.student_id = u.id)
           ))
           OR (m.id IS NOT NULL AND EXISTS (
             SELECT 1 FROM mentor_batch_assignments mba
             WHERE mba.mentor_id = m.id
               AND mba.status = 'active'
               AND (mba.batch_id IS NULL OR LOWER(BTRIM(COALESCE(s.batch, ''))) = LOWER(BTRIM(mba.batch_id)))
           ))
           OR (m.id IS NOT NULL AND EXISTS (
             SELECT 1 FROM mentor_course_student_access mcsa
             JOIN courses c ON c.id = mcsa.course_id
             WHERE c.mentor_id = m.id AND (mcsa.student_id = s.id OR mcsa.student_id = u.id)
           ))
           OR EXISTS (
             SELECT 1 FROM student_drive_progress sdp
             JOIN recruitment_drives rd ON rd.id = sdp.drive_id
             WHERE sdp.student_id = s.id AND (rd.mentor_id = $1 OR (m.id IS NOT NULL AND rd.mentor_id = m.id))
           )
           OR (m.id IS NOT NULL AND EXISTS (
             SELECT 1 FROM training_progress tp
             JOIN trainings t ON t.training_id = tp.training_id
             WHERE tp.candidate_id = s.id AND t.mentor_id = m.id
           ))
         )
       ORDER BY name ASC`,
      [actor.userId]
    );
    return rows;
  }

  if (targetRole === 'college') {
    const { rows } = await pool.query(
      `SELECT DISTINCT u.id AS "userId", 'college' AS role,
              COALESCE(NULLIF(BTRIM(col.name), ''), NULLIF(BTRIM(u.full_name), ''), u.email) AS name,
              u.email,
              COALESCE(col.location, 'Associated College') AS subtitle,
              col.id AS "collegeId"
       FROM colleges col
       JOIN users u ON u.id = col.user_id
       LEFT JOIN mentors m ON m.user_id = $1
       WHERE u.id <> $1
         AND (
           (m.id IS NOT NULL AND m.college_id = col.id)
           OR (m.id IS NOT NULL AND EXISTS (
             SELECT 1 FROM students s WHERE s.college_id = col.id AND s.mentor_id = m.id
           ))
           OR EXISTS (
             SELECT 1 FROM student_drive_progress sdp
             JOIN recruitment_drives rd ON rd.id = sdp.drive_id
             WHERE sdp.college_id = col.id AND (rd.mentor_id = $1 OR (m.id IS NOT NULL AND rd.mentor_id = m.id))
           )
         )
       ORDER BY name ASC`,
      [actor.userId]
    );
    return rows;
  }

  if (targetRole === 'company') {
    const { rows } = await pool.query(
      `SELECT DISTINCT u.id AS "userId", 'company' AS role,
              COALESCE(NULLIF(BTRIM(co.name), ''), NULLIF(BTRIM(u.full_name), ''), u.email) AS name,
              u.email,
              COALESCE(co.industry, 'Partner Company') AS subtitle,
              co.id AS "companyId"
       FROM companies co
       JOIN users u ON u.id = co.user_id
       LEFT JOIN mentors m ON m.user_id = $1
       WHERE u.id <> $1
         AND (
           EXISTS (
             SELECT 1 FROM recruitment_drives rd
             WHERE rd.company_id = co.id
               AND (rd.mentor_id = $1 OR (m.id IS NOT NULL AND rd.mentor_id = m.id))
           )
           OR (m.id IS NOT NULL AND EXISTS (
             SELECT 1 FROM mentor_batch_assignments mba
             JOIN recruitment_drives rd ON rd.id = mba.drive_id
             WHERE mba.mentor_id = m.id AND mba.status = 'active' AND rd.company_id = co.id
           ))
           OR (m.id IS NOT NULL AND EXISTS (
             SELECT 1 FROM trainings t
             WHERE t.company_id = co.id AND t.mentor_id = m.id
           ))
         )
       ORDER BY name ASC`,
      [actor.userId]
    );
    return rows;
  }

  return [];
};

const queryCompanyReceivers = async (actor, targetRole) => {
  if (targetRole === 'admin') {
    const { rows } = await pool.query(
      `SELECT DISTINCT u.id AS "userId", 'admin' AS role, COALESCE(NULLIF(BTRIM(u.full_name), ''), u.email) AS name,
              u.email, 'Platform Administration' AS subtitle
       FROM users u
       WHERE LOWER(u.role) = 'admin'
       ORDER BY name ASC`
    );
    return rows;
  }

  if (!actor.companyId) return [];

  if (targetRole === 'mentor') {
    const { rows } = await pool.query(
      `SELECT DISTINCT u.id AS "userId", 'mentor' AS role,
              COALESCE(NULLIF(BTRIM(m.name), ''), NULLIF(BTRIM(u.full_name), ''), u.email) AS name,
              u.email,
              'Drive / Training Mentor' AS subtitle,
              m.id AS "mentorId"
       FROM mentors m
       JOIN users u ON u.id = m.user_id
       WHERE u.id <> $2
         AND (
           EXISTS (
             SELECT 1 FROM recruitment_drives rd
             WHERE rd.company_id = $1 AND (rd.mentor_id = m.user_id OR rd.mentor_id = m.id)
           )
           OR EXISTS (
             SELECT 1 FROM mentor_batch_assignments mba
             JOIN recruitment_drives rd ON rd.id = mba.drive_id
             WHERE mba.mentor_id = m.id AND mba.status = 'active' AND rd.company_id = $1
           )
           OR EXISTS (
             SELECT 1 FROM trainings t
             WHERE t.company_id = $1 AND t.mentor_id = m.id
           )
         )
       ORDER BY name ASC`,
      [actor.companyId, actor.userId]
    );
    return rows;
  }

  if (targetRole === 'college') {
    const { rows } = await pool.query(
      `SELECT DISTINCT u.id AS "userId", 'college' AS role,
              COALESCE(NULLIF(BTRIM(col.name), ''), NULLIF(BTRIM(u.full_name), ''), u.email) AS name,
              u.email,
              COALESCE(col.location, 'Campus Partner') AS subtitle,
              col.id AS "collegeId"
       FROM colleges col
       JOIN users u ON u.id = col.user_id
       LEFT JOIN companies co ON co.id = $1
       WHERE u.id <> $2
         AND (
           EXISTS (
             SELECT 1 FROM student_drive_progress sdp
             LEFT JOIN recruitment_drives rd ON rd.id = sdp.drive_id
             LEFT JOIN students s ON s.id = sdp.student_id
             WHERE (sdp.college_id = col.id OR s.college_id = col.id)
               AND (sdp.company_id = $1 OR rd.company_id = $1)
           )
           OR EXISTS (
             SELECT 1 FROM student_nominations sn
             LEFT JOIN students s ON s.id = sn.student_id
             WHERE sn.company_id = $1 AND (sn.college_id = col.id OR s.college_id = col.id)
           )
           OR EXISTS (
             SELECT 1 FROM placement_drives pd
             WHERE pd.college_id = col.id
               AND co.name IS NOT NULL
               AND LOWER(BTRIM(COALESCE(pd.company, ''))) = LOWER(BTRIM(co.name))
           )
           OR EXISTS (
             SELECT 1 FROM drive_nominations dn
             JOIN students s ON s.id = dn.student_id
             JOIN recruitment_drives rd ON rd.id = dn.drive_id
             WHERE s.college_id = col.id AND rd.company_id = $1
           )
         )
       ORDER BY name ASC`,
      [actor.companyId, actor.userId]
    );
    return rows;
  }

  return [];
};

const queryAdminReceivers = async (actor, targetRole) => {
  const params = [actor.userId];
  let roleFilter = `LOWER(u.role) IN ('student', 'mentor', 'college', 'company', 'admin')`;
  if (targetRole && targetRole !== 'all' && VALID_ROLES.includes(targetRole)) {
    params.push(targetRole);
    roleFilter = `LOWER(u.role) = $2`;
  }

  const { rows } = await pool.query(
    `SELECT DISTINCT u.id AS "userId", LOWER(u.role) AS role,
            COALESCE(
              NULLIF(BTRIM(col.name), ''),
              NULLIF(BTRIM(co.name), ''),
              NULLIF(BTRIM(m.name), ''),
              NULLIF(BTRIM(s.full_name), ''),
              NULLIF(BTRIM(s.name), ''),
              NULLIF(BTRIM(u.full_name), ''),
              u.email
            ) AS name,
            u.email,
            INITCAP(LOWER(u.role)) AS subtitle
     FROM users u
     LEFT JOIN students s ON s.user_id = u.id
     LEFT JOIN mentors m ON m.user_id = u.id
     LEFT JOIN colleges col ON col.user_id = u.id
     LEFT JOIN companies co ON co.user_id = u.id
     WHERE u.id <> $1
       AND ${roleFilter}
     ORDER BY role ASC, name ASC`,
    params
  );
  return rows;
};

export const listAuthorizedRecipients = async (actor, targetRole = null) => {
  const allowedRoles = ROLE_ALLOWED_TARGET_ROLES[actor.role] || [];
  const requestedRole = targetRole ? normalizeRole(targetRole) : null;

  if (requestedRole && requestedRole !== 'all') {
    if (!allowedRoles.includes(requestedRole)) {
      const err = new Error(`Role '${actor.role}' is not permitted to send requests to '${requestedRole}'`);
      err.statusCode = 403;
      throw err;
    }
  }

  const rolesToFetch =
    requestedRole && requestedRole !== 'all'
      ? [requestedRole]
      : actor.role === 'admin'
        ? ['all']
        : allowedRoles;

  const grouped = {};
  const allRecipients = [];

  // Execute per-role recipient queries sequentially to avoid exhausting
  // Supabase session-pooler connections when multiple roles are fetched.
  const roleResults = [];
  for (const r of rolesToFetch) {
    let rows = [];
    if (actor.role === 'admin') rows = await queryAdminReceivers(actor, r);
    else if (actor.role === 'student') rows = await queryStudentReceivers(actor, r);
    else if (actor.role === 'college') rows = await queryCollegeReceivers(actor, r);
    else if (actor.role === 'mentor') rows = await queryMentorReceivers(actor, r);
    else if (actor.role === 'company') rows = await queryCompanyReceivers(actor, r);
    roleResults.push(rows);
  }

  for (const rows of roleResults) {
    for (const item of rows) {
      const normalized = {
        ...item,
        userId: Number(item.userId),
        role: normalizeRole(item.role),
      };
      if (!grouped[normalized.role]) grouped[normalized.role] = [];
      if (!grouped[normalized.role].some((x) => x.userId === normalized.userId)) {
        grouped[normalized.role].push(normalized);
        allRecipients.push(normalized);
      }
    }
  }

  return {
    allowedTargetRoles: allowedRoles,
    recipients: allRecipients,
    groupedByRole: grouped,
  };
};

export const assertAuthorizedRecipients = async (actor, { receiverUserId, receiverRole, recipientUserIds, targetRole }) => {
  const allowedRoles = ROLE_ALLOWED_TARGET_ROLES[actor.role] || [];

  // Bulk / group notice path (Admin or College selecting multiple users / a group)
  if (Array.isArray(recipientUserIds) && recipientUserIds.length > 0) {
    if (!['admin', 'college'].includes(actor.role)) {
      const err = new Error(`Role '${actor.role}' is only permitted to send individual requests`);
      err.statusCode = 403;
      throw err;
    }
    const cleanIds = [...new Set(recipientUserIds.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0))];
    if (!cleanIds.length) {
      const err = new Error('At least one valid recipient must be selected');
      err.statusCode = 400;
      throw err;
    }

    const authorized = await listAuthorizedRecipients(actor, targetRole && targetRole !== 'all' ? targetRole : null);
    const byId = new Map(authorized.recipients.map((r) => [r.userId, r]));
    const resolved = [];
    for (const id of cleanIds) {
      const match = byId.get(id);
      if (!match) {
        const err = new Error(`Unauthorized recipient selection: user ${id} is not in your permitted network`);
        err.statusCode = 403;
        throw err;
      }
      resolved.push(match);
    }
    return resolved;
  }

  // Admin role-wide broadcast without explicit IDs
  if (actor.role === 'admin' && targetRole && (targetRole === 'all' || VALID_ROLES.includes(normalizeRole(targetRole))) && !receiverUserId) {
    const authorized = await listAuthorizedRecipients(actor, targetRole);
    if (!authorized.recipients.length) {
      const err = new Error(`No recipients found for target group '${targetRole}'`);
      err.statusCode = 400;
      throw err;
    }
    return authorized.recipients;
  }

  // Single 1-to-1 recipient path
  const numericReceiverId = Number(receiverUserId);
  if (!Number.isInteger(numericReceiverId) || numericReceiverId <= 0) {
    const err = new Error('A valid receiver must be selected');
    err.statusCode = 400;
    throw err;
  }
  if (numericReceiverId === actor.userId) {
    const err = new Error('You cannot send a request to yourself');
    err.statusCode = 400;
    throw err;
  }

  const normalizedTargetRole = receiverRole ? normalizeRole(receiverRole) : null;
  if (normalizedTargetRole && !allowedRoles.includes(normalizedTargetRole)) {
    const err = new Error(`Role '${actor.role}' is not permitted to contact '${normalizedTargetRole}'`);
    err.statusCode = 403;
    throw err;
  }

  const authorized = await listAuthorizedRecipients(actor, normalizedTargetRole || null);
  const match = authorized.recipients.find((r) => r.userId === numericReceiverId);
  if (!match) {
    const err = new Error('Unauthorized recipient: you are not associated with or permitted to contact this user');
    err.statusCode = 403;
    throw err;
  }
  if (normalizedTargetRole && match.role !== normalizedTargetRole) {
    const err = new Error(`Selected recipient does not belong to role '${normalizedTargetRole}'`);
    err.statusCode = 400;
    throw err;
  }

  return [match];
};

