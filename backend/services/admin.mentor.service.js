import { createMentorRecord } from './mentorIdentity.service.js';
import { pool } from '../config/db.js';
import bcrypt from 'bcrypt';
import {
  sendMentorWelcomeEmail,
  sendBatchAssignmentEmail,
  sendReplacementNotificationEmail
} from './mentor.email.service.js';

const logAudit = async (clientOrPool, { action, mentorId, actorId, details = {} }) => {
  try {
    await clientOrPool.query(
      `INSERT INTO mentor_admin_audit_logs (action, mentor_id, actor_id, details)
       VALUES ($1, $2, $3, $4)`,
      [action, Number(mentorId), Number(actorId) || 0, JSON.stringify(details)]
    );
  } catch (err) {
    console.error("[MentorAuditLog] Failed to log action:", err.message);
  }
};

export const listMentors = async ({ search, expertise, ratingMin, active, creationSource, associationType, collegeId, registrationStatus, page = 1, limit = 20 }) => {
  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  const parsedLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const offset = (parsedPage - 1) * parsedLimit;

  let query = `
    SELECT 
      m.id,
      m.user_id, m.mentor_code AS "mentorCode", m.creation_source AS "creationSource", m.association_type AS "associationType", m.college_id AS "collegeId", c.name AS "collegeName", c.profile_code AS "collegeCode", m.department, m.designation, m.registration_status AS "registrationStatus", m.account_activated_at AS "accountActivatedAt",
      COALESCE(m.name, u.full_name) AS name,
      COALESCE(m.email, u.email) AS email,
      COALESCE(m.phone, u.phone) AS phone,
      m.bio,
      COALESCE(m.expertise, m.expertise_tags) AS expertise,
      m.rating,
      m.total_reviews,
      m.completion_rate,
      m.avg_assignment_score,
      m.is_active,
      m.created_at,
      COALESCE(COUNT(mba.id) FILTER (WHERE mba.status = 'active'), 0)::INTEGER AS "activeBatches"
    FROM mentors m
    LEFT JOIN users u ON m.user_id = u.id LEFT JOIN colleges c ON c.id = m.college_id
    LEFT JOIN mentor_batch_assignments mba ON m.id = mba.mentor_id
    WHERE 1=1
  `;
  const values = [];

  if (active !== undefined && active !== '' && active !== 'all') {
    values.push(active === 'true' || active === true);
    query += ` AND m.is_active = $${values.length}`;
  }

  if (search && String(search).trim()) {
    values.push(`%${String(search).trim()}%`);
    query += ` AND (COALESCE(m.name, u.full_name, '') ILIKE $${values.length} OR COALESCE(m.email, u.email, '') ILIKE $${values.length} OR COALESCE(m.mentor_code, '') ILIKE $${values.length} OR COALESCE(c.name, '') ILIKE $${values.length} OR COALESCE(c.profile_code, '') ILIKE $${values.length})`;
  }
  if (creationSource && creationSource !== 'all') {
    values.push(creationSource);
    query += ` AND m.creation_source = $${values.length}`;
  }
  if (associationType && associationType !== 'all') {
    values.push(associationType);
    query += ` AND m.association_type = $${values.length}`;
  }
  if (collegeId && collegeId !== 'all') {
    values.push(Number(collegeId));
    query += ` AND m.college_id = $${values.length}`;
  }
  if (registrationStatus && registrationStatus !== 'all') {
    values.push(registrationStatus);
    query += ` AND m.registration_status = $${values.length}`;
  }

  if (expertise && expertise !== 'all') {
    values.push(expertise);
    query += ` AND ($${values.length} = ANY(m.expertise) OR $${values.length} = ANY(m.expertise_tags))`;
  }

  if (ratingMin && !isNaN(parseFloat(ratingMin))) {
    values.push(parseFloat(ratingMin));
    query += ` AND m.rating >= $${values.length}`;
  }

  query += ` GROUP BY m.id, u.full_name, u.email, u.phone, c.name, c.profile_code`;

  // Efficient count query without joining mentor_batch_assignments or grouping
  let countQuery = `
    SELECT COUNT(DISTINCT m.id)::INTEGER 
    FROM mentors m 
    LEFT JOIN users u ON m.user_id = u.id LEFT JOIN colleges c ON c.id = m.college_id 
    WHERE 1=1
  `;
  const countValues = [];
  if (active !== undefined && active !== '' && active !== 'all') {
    countValues.push(active === 'true' || active === true);
    countQuery += ` AND m.is_active = $${countValues.length}`;
  }
  if (search && String(search).trim()) {
    countValues.push(`%${String(search).trim()}%`);
    countQuery += ` AND (COALESCE(m.name, u.full_name, '') ILIKE $${countValues.length} OR COALESCE(m.email, u.email, '') ILIKE $${countValues.length} OR COALESCE(m.mentor_code, '') ILIKE $${countValues.length} OR COALESCE(c.name, '') ILIKE $${countValues.length} OR COALESCE(c.profile_code, '') ILIKE $${countValues.length})`;
  }
  if (creationSource && creationSource !== 'all') {
    countValues.push(creationSource);
    countQuery += ` AND m.creation_source = $${countValues.length}`;
  }
  if (associationType && associationType !== 'all') {
    countValues.push(associationType);
    countQuery += ` AND m.association_type = $${countValues.length}`;
  }
  if (collegeId && collegeId !== 'all') {
    countValues.push(Number(collegeId));
    countQuery += ` AND m.college_id = $${countValues.length}`;
  }
  if (registrationStatus && registrationStatus !== 'all') {
    countValues.push(registrationStatus);
    countQuery += ` AND m.registration_status = $${countValues.length}`;
  }
  if (expertise && expertise !== 'all') {
    countValues.push(expertise);
    countQuery += ` AND ($${countValues.length} = ANY(m.expertise) OR $${countValues.length} = ANY(m.expertise_tags))`;
  }
  if (ratingMin && !isNaN(parseFloat(ratingMin))) {
    countValues.push(parseFloat(ratingMin));
    countQuery += ` AND m.rating >= $${countValues.length}`;
  }
  const countResult = await pool.query(countQuery, countValues);
  const total = countResult.rows[0]?.count || 0;

  // Add order, limit, offset to the main query
  values.push(parsedLimit);
  values.push(offset);
  query += ` ORDER BY m.id DESC LIMIT $${values.length - 1} OFFSET $${values.length}`;

  const result = await pool.query(query, values);

  return {
    mentors: result.rows,
    total,
    page: parsedPage,
    limit: parsedLimit
  };
};

export const getMentorById = async (id) => {
  const mentorIdNum = parseInt(id, 10);
  if (!mentorIdNum) return null;

  const mentorRes = await pool.query(`
    SELECT 
      m.id,
      m.user_id, m.mentor_code AS "mentorCode", m.creation_source AS "creationSource", m.association_type AS "associationType", m.college_id AS "collegeId", c.name AS "collegeName", c.profile_code AS "collegeCode", m.department, m.designation, m.registration_status AS "registrationStatus", m.account_activated_at AS "accountActivatedAt",
      COALESCE(m.name, u.full_name) AS name,
      COALESCE(m.email, u.email) AS email,
      COALESCE(m.phone, u.phone) AS phone,
      m.bio,
      COALESCE(m.expertise, m.expertise_tags) AS expertise,
      m.rating,
      m.total_reviews,
      m.completion_rate,
      m.avg_assignment_score,
      m.is_active,
      m.created_at
    FROM mentors m
    LEFT JOIN users u ON m.user_id = u.id LEFT JOIN colleges c ON c.id = m.college_id
    WHERE m.id = $1
  `, [mentorIdNum]);

  if (mentorRes.rows.length === 0) return null;
  const mentor = mentorRes.rows[0];

  const assignmentsRes = await pool.query(`
    SELECT mba.*, rd.title AS "driveTitle"
    FROM mentor_batch_assignments mba
    LEFT JOIN recruitment_drives rd ON mba.drive_id = rd.id
    WHERE mba.mentor_id = $1
    ORDER BY mba.assigned_at DESC
  `, [mentorIdNum]);

  mentor.batchHistory = assignmentsRes.rows;
  return mentor;
};

export const getMentorPerf = async (id) => {
  const mentorIdNum = parseInt(id, 10);
  if (!mentorIdNum) return null;

  const mentorRes = await pool.query(
    `SELECT 
       m.id,
       COALESCE(m.name, u.full_name) AS name,
       COALESCE(m.email, u.email) AS email,
       m.rating,
       m.total_reviews,
       m.completion_rate,
       m.avg_assignment_score
     FROM mentors m
     LEFT JOIN users u ON m.user_id = u.id LEFT JOIN colleges c ON c.id = m.college_id
     WHERE m.id = $1`,
    [mentorIdNum]
  );
  if (mentorRes.rows.length === 0) return null;
  const metrics = mentorRes.rows[0];

  const feedbackRes = await pool.query(`
    SELECT mf.*, u.full_name AS "studentName"
    FROM mentor_feedback mf
    LEFT JOIN users u ON mf.student_id = u.id
    WHERE mf.mentor_id = $1
    ORDER BY mf.submitted_at DESC
    LIMIT 10
  `, [mentorIdNum]);

  return {
    metrics,
    recentFeedback: feedbackRes.rows
  };
};

export const registerMentor = async (payload, actorId = 0) => {
  const mentor = await createMentorRecord({
    ...payload,
    creationSource: 'platform_admin',
    createdByUserId: actorId || null,
  });
  await logAudit(pool, {
    action: 'REGISTER',
    mentorId: mentor.id,
    actorId,
    details: {
      mentorCode: mentor.mentor_code,
      associationType: mentor.association_type,
      collegeId: mentor.college_id || null,
      email: mentor.email,
    },
  });
  if (mentor.user_id && mentor.email) {
    sendMentorWelcomeEmail(mentor.email, mentor.name);
  }
  return mentor;
};

const _legacyRegisterMentor = async ({ name, email, password, expertise, bio, phone }, actorId = 0) => {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const cleanEmail = String(email).trim().toLowerCase();
    const cleanName = String(name).trim();

    // Check conflict across auth_users and users
    const conflictRes = await client.query(
      'SELECT id FROM auth_users WHERE email = $1 UNION SELECT id FROM users WHERE email = $1',
      [cleanEmail]
    );
    if (conflictRes.rows.length > 0) {
      const err = new Error('Email already exists');
      err.code = 409;
      throw err;
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    // Insert into auth_users
    const authRes = await client.query(
      `INSERT INTO auth_users (email, password_hash, role) 
       VALUES ($1, $2, 'mentor') 
       RETURNING id`,
      [cleanEmail, hashedPassword]
    );
    const authUserId = authRes.rows[0].id;

    // Insert into users
    const userRes = await client.query(
      `INSERT INTO users (full_name, auth_user_id, email, phone, role) 
       VALUES ($1, $2, $3, $4, 'mentor') 
       RETURNING id`,
      [cleanName, authUserId, cleanEmail, phone?.trim() || null]
    );
    const userId = userRes.rows[0].id;

    // Insert into mentors (setting both expertise and expertise_tags, active, verified)
    const mentorRes = await client.query(
      `INSERT INTO mentors (user_id, name, email, phone, bio, expertise, expertise_tags, is_active, status, verified) 
       VALUES ($1, $2, $3, $4, $5, $6, $6, TRUE, 'active', TRUE) 
       RETURNING *`,
      [userId, cleanName, cleanEmail, phone?.trim() || null, bio?.trim() || null, expertise]
    );
    const mentor = mentorRes.rows[0];

    // Audit log
    await logAudit(client, {
      action: 'REGISTER',
      mentorId: mentor.id,
      actorId,
      details: { name: cleanName, email: cleanEmail, expertise }
    });

    await client.query('COMMIT');

    // Trigger welcome email asynchronously
    sendMentorWelcomeEmail(cleanEmail, cleanName);

    return mentor;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

export const assignMentor = async (id, { courseId, batchId, driveId, title }, actorId = 0) => {
  const mentorIdNum = parseInt(id, 10);
  if (!mentorIdNum) {
    const err = new Error('Invalid mentor ID provided');
    err.code = 400;
    throw err;
  }

  const mentorRes = await pool.query('SELECT * FROM mentors WHERE id = $1 AND is_active = TRUE', [mentorIdNum]);
  if (mentorRes.rows.length === 0) {
    const err = new Error('Mentor not found or inactive');
    err.code = 404;
    throw err;
  }
  const mentor = mentorRes.rows[0];

  let finalDriveId = driveId ? parseInt(driveId, 10) : null;
  if (!finalDriveId) {
    const defaultDriveRes = await pool.query("SELECT id FROM recruitment_drives ORDER BY id ASC LIMIT 1");
    if (defaultDriveRes.rows.length > 0) {
      finalDriveId = defaultDriveRes.rows[0].id;
    } else {
      const err = new Error("No recruitment drive exists to assign this batch to");
      err.code = 400;
      throw err;
    }
  }

  const cleanBatchId = String(batchId).trim();
  const cleanCourseId = parseInt(courseId, 10) || 1;
  const cleanTitle = title?.trim() || `Batch ${cleanBatchId}`;

  const assignmentRes = await pool.query(
    `INSERT INTO mentor_batch_assignments (mentor_id, drive_id, course_id, batch_id, title, status)
     VALUES ($1, $2, $3, $4, $5, 'active')
     RETURNING *`,
    [mentorIdNum, finalDriveId, cleanCourseId, cleanBatchId, cleanTitle]
  );

  const assignment = assignmentRes.rows[0];

  // Audit log
  await logAudit(pool, {
    action: 'ASSIGN',
    mentorId: mentorIdNum,
    actorId,
    details: {
      assignmentId: assignment.id,
      driveId: finalDriveId,
      courseId: cleanCourseId,
      batchId: cleanBatchId,
      title: cleanTitle
    }
  });

  // Trigger email notification asynchronously
  sendBatchAssignmentEmail(mentor.email, mentor.name, assignment.title);

  return assignment;
};

export const replaceMentor = async (id, { newMentorId, batchId, reason }, actorId = 0) => {
  const mentorIdNum = parseInt(id, 10);
  const newMentorIdNum = parseInt(newMentorId, 10);
  if (!mentorIdNum || !newMentorIdNum) {
    const err = new Error('Invalid mentor ID provided');
    err.code = 400;
    throw err;
  }

  if (mentorIdNum === newMentorIdNum) {
    const err = new Error('New mentor cannot be the same as current mentor');
    err.code = 400;
    throw err;
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Verify old mentor exists
    const oldMentorRes = await client.query('SELECT * FROM mentors WHERE id = $1', [mentorIdNum]);
    if (oldMentorRes.rows.length === 0) {
      const err = new Error('Current mentor not found');
      err.code = 404;
      throw err;
    }
    const oldMentor = oldMentorRes.rows[0];

    // Verify new mentor exists and is active
    const newMentorRes = await client.query('SELECT * FROM mentors WHERE id = $1 AND is_active = TRUE', [newMentorIdNum]);
    if (newMentorRes.rows.length === 0) {
      const err = new Error('New mentor not found or inactive');
      err.code = 400;
      throw err;
    }
    const newMentor = newMentorRes.rows[0];

    // Find active assignment for this batch and lock it
    const cleanBatchId = String(batchId).trim();
    const assignmentRes = await client.query(
      `SELECT * FROM mentor_batch_assignments 
       WHERE mentor_id = $1 AND batch_id = $2 AND status = 'active'
       FOR UPDATE`,
      [mentorIdNum, cleanBatchId]
    );

    if (assignmentRes.rows.length === 0) {
      const err = new Error('Active batch assignment not found for this mentor');
      err.code = 404;
      throw err;
    }
    const activeAssignment = assignmentRes.rows[0];

    // Update old assignment to status = 'replaced' with audit details
    await client.query(
      `UPDATE mentor_batch_assignments 
       SET status = 'replaced',
           replacement_reason = $1,
           replaced_by_mentor_id = $2
       WHERE id = $3`,
      [reason?.trim() || null, newMentorIdNum, activeAssignment.id]
    );

    // Insert new assignment
    const newAssignmentRes = await client.query(
      `INSERT INTO mentor_batch_assignments (mentor_id, drive_id, course_id, batch_id, title, status)
       VALUES ($1, $2, $3, $4, $5, 'active')
       RETURNING *`,
      [newMentorIdNum, activeAssignment.drive_id, activeAssignment.course_id, cleanBatchId, activeAssignment.title]
    );

    // Write audit log
    await logAudit(client, {
      action: 'REPLACE',
      mentorId: mentorIdNum,
      actorId,
      details: {
        replacedAssignmentId: activeAssignment.id,
        newMentorId: newMentorIdNum,
        batchId: cleanBatchId,
        courseId: activeAssignment.course_id,
        reason: reason?.trim() || null
      }
    });

    await client.query('COMMIT');

    // Notify old mentor of replacement
    sendReplacementNotificationEmail(oldMentor.email, oldMentor.name, activeAssignment.title);

    // Notify new mentor of assignment
    sendBatchAssignmentEmail(newMentor.email, newMentor.name, activeAssignment.title);

    return newAssignmentRes.rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

export const toggleMentorStatus = async (id, isActive, actorId = 0) => {
  const mentorIdNum = parseInt(id, 10);
  if (!mentorIdNum) {
    const err = new Error('Invalid mentor ID provided');
    err.code = 400;
    throw err;
  }

  const mentorRes = await pool.query('SELECT * FROM mentors WHERE id = $1', [mentorIdNum]);
  if (mentorRes.rows.length === 0) {
    const err = new Error('Mentor not found');
    err.code = 404;
    throw err;
  }

  const newActiveState = Boolean(isActive);
  await pool.query(
    `UPDATE mentors
     SET is_active = $1,
         registration_status = CASE
           WHEN $1 = FALSE THEN 'Disabled'
           WHEN user_id IS NOT NULL THEN 'Account Active'
           ELSE 'Not Registered'
         END
     WHERE id = $2`,
    [newActiveState, mentorIdNum]
  );

  await logAudit(pool, {
    action: 'STATUS_CHANGE',
    mentorId: mentorIdNum,
    actorId,
    details: { isActive: newActiveState }
  });

  return {
    mentorId: mentorIdNum,
    isActive: newActiveState
  };
};

export const removeMentor = async (id, actorId = 0) => {
  const mentorIdNum = parseInt(id, 10);
  if (!mentorIdNum) {
    const err = new Error('Invalid mentor ID provided');
    err.code = 400;
    throw err;
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Check mentor exists
    const mentorRes = await client.query('SELECT * FROM mentors WHERE id = $1 AND is_active = TRUE', [mentorIdNum]);
    if (mentorRes.rows.length === 0) {
      const err = new Error('Mentor not found or already removed');
      err.code = 404;
      throw err;
    }

    // Soft delete mentor
    await client.query(
      `UPDATE mentors 
       SET is_active = FALSE 
       WHERE id = $1`,
      [mentorIdNum]
    );

    // Set all active assignments of this mentor to 'replaced'
    await client.query(
      `UPDATE mentor_batch_assignments 
       SET status = 'replaced',
           replacement_reason = 'Mentor removed from platform'
       WHERE mentor_id = $1 AND status = 'active'`,
      [mentorIdNum]
    );

    await logAudit(client, {
      action: 'REMOVE',
      mentorId: mentorIdNum,
      actorId,
      details: { removedAt: new Date().toISOString() }
    });

    await client.query('COMMIT');

    return {
      success: true,
      message: "Mentor removed from platform.",
      mentorId: mentorIdNum,
      removedAt: new Date().toISOString()
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};
