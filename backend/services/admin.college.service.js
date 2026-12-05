// admin.college.service.js

import bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import { pool } from '../config/db.js';
import { sendNotification } from './notification.service.js';

const notifyCollegeUser = async (collegeId, title, message) => {
    try {
        const res = await pool.query(
            `SELECT u.id AS user_id
             FROM colleges c
             JOIN users u ON u.auth_user_id = c.user_id
             WHERE c.id = $1 AND LOWER(u.role) = 'college'
             LIMIT 1`,
            [collegeId]
        );
        const userId = res.rows[0]?.user_id ? Number(res.rows[0].user_id) : null;
        if (userId) {
            await sendNotification({
                userIds: [userId],
                title,
                message,
                type: 'platform_announcement',
                linkUrl: '/college/dashboard',
                sendEmail: false,
                sendPush: false,
            });
        }
    } catch (err) {
        console.warn(`[admin.college.service] Notification failed for college ${collegeId}:`, err.message);
    }
};
 


const COLLEGE_CODE_REGEX = /^[A-Za-z0-9][A-Za-z0-9_-]{2,39}$/;

const normalizeCollegeCode = (value) => String(value || '').trim().toUpperCase();

const generateUniqueCollegeCode = async (client = pool, prefix = 'UPTO-COL') => {
    const seqRes = await client.query(`SELECT COALESCE(MAX(id), 0) + 1 AS next_id FROM colleges`);
    const candidateNum = 1000 + Number(seqRes.rows[0]?.next_id || 1);
    for (let attempt = 0; attempt < 50; attempt += 1) {
        const code = `${prefix}-${String(candidateNum + attempt).padStart(4, '0')}`;
        const exists = await client.query(
            `SELECT 1 FROM colleges WHERE UPPER(profile_code) = UPPER($1) LIMIT 1`,
            [code]
        );
        if (exists.rowCount === 0) return code;
    }
    return `${prefix}-${Date.now().toString().slice(-6)}`;
};

// const listColleges = async ({ search, status, department, page=1, limit=20 }) => {
//     page = parseInt(page) || 1;
//     limit = parseInt(limit) || 20;
//     const offset = (page - 1) * limit;

//     let query = `SELECT *, profile_code AS "profileCode", profile_code AS "collegeCode" FROM colleges WHERE 1=1`;
//     let values = [];

//     // status filter
//     if (status && status !== 'all') {
//         values.push(status);
//         query += ` AND status = $${values.length}`;
//     }

//     // search filter (includes College ID / profile_code)
//     if (search) {
//         values.push(`%${search}%`);
//         query += ` AND (name ILIKE $${values.length} OR email ILIKE $${values.length} OR location ILIKE $${values.length} OR COALESCE(profile_code, '') ILIKE $${values.length})`;
//     }

//     // department filter
//     if (department) {
//         values.push(department);
//         query += ` AND $${values.length} = ANY(departments)`;
//     }

//     const countQuery = `SELECT COUNT(*)::int AS total FROM colleges WHERE 1=1${query.slice('SELECT * FROM colleges WHERE 1=1'.length)}`;
//     const countResult = await pool.query(countQuery, values);
//     const total = countResult.rows[0]?.total || 0;

//     // pagination
//     values.push(limit);
//     values.push(offset);

//     query += ` ORDER BY id DESC LIMIT $${values.length - 1} OFFSET $${values.length}`;

//     const result = await pool.query(query, values);

//     return { colleges: result.rows, total };
// };



const listColleges = async ({
    search,
    status,
    department,
    page = 1,
    limit = 20
}) => {
    page = Math.max(1, parseInt(page, 10) || 1);
    limit = Math.max(1, parseInt(limit, 10) || 20);

    const offset = (page - 1) * limit;

    let whereClause = ` WHERE 1=1`;
    const filterValues = [];

    // Status filter
    if (status && status !== 'all') {
        filterValues.push(status);
        whereClause += ` AND c.status = $${filterValues.length}`;
    }

    // Search filter
    if (search) {
        filterValues.push(`%${search}%`);
        const index = filterValues.length;

        whereClause += `
            AND (
                c.name ILIKE $${index}
                OR c.email ILIKE $${index}
                OR c.location ILIKE $${index}
                OR COALESCE(c.profile_code, '') ILIKE $${index}
            )
        `;
    }

    // Department filter
    if (department) {
        filterValues.push(department);
        whereClause += ` AND $${filterValues.length} = ANY(c.departments)`;
    }

    // Total colleges count
    const countQuery = `
        SELECT COUNT(*)::int AS total
        FROM colleges c
        ${whereClause}
    `;

    const countResult = await pool.query(countQuery, filterValues);
    const total = countResult.rows[0]?.total || 0;

    // Fetch colleges with actual registered student counts
    const query = `
        SELECT
            c.*,
            c.profile_code AS "profileCode",
            c.profile_code AS "collegeCode",

            COALESCE(sc.student_count, 0)::int AS student_strength,
            COALESCE(sc.student_count, 0)::int AS "studentStrength",
            COALESCE(sc.student_count, 0)::int AS "studentCount"

        FROM colleges c

        LEFT JOIN (
            SELECT
                college_id,
                COUNT(*)::int AS student_count
            FROM students
            WHERE college_id IS NOT NULL
            GROUP BY college_id
        ) sc ON sc.college_id = c.id

        ${whereClause}

        ORDER BY c.id DESC
        LIMIT $${filterValues.length + 1}
        OFFSET $${filterValues.length + 2}
    `;

    const result = await pool.query(query, [
        ...filterValues,
        limit,
        offset
    ]);

    return {
        colleges: result.rows,
        total
    };
};

const getCollegeById  = async (id) => {
    const result = await pool.query(
        `SELECT
            c.id AS "collegeId",
            c.user_id AS "userId",
            c.profile_code AS "profileCode",
            c.profile_code AS "collegeCode",
            c.name,
            c.email,
            c.phone,
            c.location,
            c.departments,
            c.student_strength AS "studentStrength",
            c.status,
            c.rejection_reason AS "rejectionReason",
            c.suspension_reason AS "suspensionReason",
            c.verified_at AS "verifiedAt",
            c.created_at AS "createdAt",

            json_build_object(
                'totalStudentsEnrolled', s.total_students_enrolled,
                'totalSelected', s.total_selected,
                'activeDriveCount', s.active_drive_count,
                'participationRate', s.participation_rate,
                'selectionRate', s.selection_rate,
                'performanceRank', s.performance_rank
            ) AS stats

        FROM colleges c
        LEFT JOIN college_stats s
        ON c.id = s.college_id

        WHERE c.id = $1
        `,[id]
    );
    return result.rows[0];
};

const getCollegeStats = async (id) => {
    const result = await pool.query(
    `SELECT
        college_id AS "collegeId",
        total_students_enrolled AS "totalStudentsEnrolled",
        total_selected AS "totalSelected",
        active_drive_count AS "activeDriveCount",
        participation_rate AS "participationRate",
        selection_rate AS "selectionRate",
        performance_rank AS "performanceRank",
        last_updated AS "lastUpdated"
    FROM college_stats
    WHERE college_id = $1`,
    [id]
  );
  return result.rows[0];
};

const approveCollege = async (id) => {

    const client = await pool.connect();

    try {

        await client.query('BEGIN');

        const existing = await client.query(
            `SELECT * FROM colleges WHERE id = $1`,
            [id]
        );

        if (existing.rows.length === 0) {
            await client.query('ROLLBACK');
            return null;
        }

        const college = existing.rows[0];

        if (college.status === 'approved') {
            await client.query('ROLLBACK');
            return { alreadyApproved: true, collegeId: college.id, status: college.status };
        }

        if (college.status !== 'pending' && college.status !== 'suspended' && college.status !== 'rejected') {
            await client.query('ROLLBACK');
            throw new Error('Only pending, suspended, or rejected colleges can be approved.');
        }

        const resolvedCode =
            college.profile_code && String(college.profile_code).trim()
                ? college.profile_code
                : await generateUniqueCollegeCode(client);

        const result = await client.query(
            `
            UPDATE colleges
            SET
                status = 'approved',
                profile_code = $2,
                verified_at = NOW(),
                rejection_reason = NULL,
                suspension_reason = NULL
            WHERE id = $1
            RETURNING
                id AS "collegeId",
                profile_code AS "profileCode",
                name,
                email,
                status,
                verified_at AS "verifiedAt"
            `,
            [id, resolvedCode]
        );

        await client.query('COMMIT');
        await notifyCollegeUser(id, 'College Account Approved', `Your college profile (${result.rows[0].name}) has been approved by Admin.`);

        return result.rows[0];

    } catch (err) {

        await client.query('ROLLBACK');
        throw err;

    } finally {

        client.release();
    }
};

const rejectCollege = async (id, reason) => {

    const client = await pool.connect();

    try {
        await client.query('BEGIN');
        const existing = await client.query(
            `SELECT * FROM colleges WHERE id = $1`,
            [id]
        );
        if (existing.rows.length === 0) {
            await client.query('ROLLBACK');
            return null;
        }
        const college = existing.rows[0];
        if (college.status !== 'pending') {
            await client.query('ROLLBACK');
            throw new Error('Only pending colleges can be rejected.');
        }
        const result = await client.query(
            `
            UPDATE colleges
            SET
                status = 'rejected',
                rejection_reason = $2,
                suspension_reason = NULL
            WHERE id = $1
            RETURNING
                id AS "collegeId",
                name,
                email,
                status,
                rejection_reason AS "rejectionReason"
            `,
            [id, reason]
        );
        await client.query('COMMIT');
        await notifyCollegeUser(id, 'College Account Rejected', `Your college profile (${result.rows[0].name}) was rejected.${reason ? ` Reason: ${reason}` : ''}`);
        return result.rows[0];
    } catch (err) {

        await client.query('ROLLBACK');
        throw err;

    } finally {

        client.release();
    }
};

const suspendCollege = async (id, reason) => {

    const client = await pool.connect();

    try {

        await client.query('BEGIN');

        const existing = await client.query(
            `SELECT * FROM colleges WHERE id = $1`,
            [id]
        );

        if (existing.rows.length === 0) {
            await client.query('ROLLBACK');
            return null;
        }

        const college = existing.rows[0];

        if (college.status !== 'approved') {
            await client.query('ROLLBACK');
            throw new Error('Only approved colleges can be suspended.');
        }

        const result = await client.query(
            `
            UPDATE colleges
            SET
                status = 'suspended',
                suspension_reason = $2
            WHERE id = $1
            RETURNING
                id AS "collegeId",
                name,
                email,
                status,
                suspension_reason AS "suspensionReason"
            `,
            [id, reason]
        );

        await client.query('COMMIT');
        await notifyCollegeUser(id, 'College Account Suspended', `Your college profile (${result.rows[0].name}) has been suspended.${reason ? ` Reason: ${reason}` : ''}`);

        return result.rows[0];

    } catch (err) {

        await client.query('ROLLBACK');
        throw err;

    } finally {

        client.release();
    }
};

const getCollegeRankings = async () => {

    const result = await pool.query(
        `
        SELECT
            ROW_NUMBER() OVER (ORDER BY COALESCE(s.selection_rate, 0) DESC)::int AS rank,
            c.id AS "collegeId",
            c.profile_code AS "profileCode",
            c.name,
            COALESCE(s.selection_rate, 0)::float AS "selectionRate",
            COALESCE(s.participation_rate, 0)::float AS "participationRate",
            COALESCE(s.total_selected, 0)::int AS "totalSelected"

        FROM colleges c

        LEFT JOIN college_stats s
        ON c.id = s.college_id

        WHERE c.status = 'approved'

        ORDER BY COALESCE(s.selection_rate, 0) DESC
        `
    );

    return result.rows;
};

const getCollegesNeedingDrives = async () => {

    const result = await pool.query(`
        SELECT
            c.id AS "collegeId",
            c.profile_code AS "profileCode",
            c.name,
            c.email,
            COALESCE(c.student_strength, 0)::int AS "studentStrength",
            COALESCE(c.verified_at, c.created_at) AS "lastDriveAt"

        FROM colleges c

        LEFT JOIN college_stats s
        ON c.id = s.college_id

        WHERE
            c.status = 'approved'
            AND COALESCE(s.active_drive_count, 0) = 0
    `);

    return result.rows;
};

const createCollege = async ({
    name,
    email,
    password,
    phone,
    location,
    departments,
    studentStrength,
    profileCode,
    autoGenerateCode = true,
    status = 'approved',
}) => {
    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanName || cleanName.length < 2) {
        const err = new Error('College name is required');
        err.statusCode = 400;
        throw err;
    }
    if (!cleanEmail || !/^\S+@\S+\.\S+$/.test(cleanEmail)) {
        const err = new Error('Valid college email is required');
        err.statusCode = 400;
        throw err;
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const dupEmail = await client.query(
            `SELECT id FROM colleges WHERE LOWER(email) = LOWER($1)
             UNION
             SELECT id FROM users WHERE LOWER(email) = LOWER($1)
             UNION
             SELECT id FROM auth_users WHERE LOWER(email) = LOWER($1)
             LIMIT 1`,
            [cleanEmail]
        );
        if (dupEmail.rowCount > 0) {
            const err = new Error('A college or account with this email already exists');
            err.statusCode = 409;
            throw err;
        }

        let finalCode = normalizeCollegeCode(profileCode);
        if (!finalCode) {
            if (!autoGenerateCode) {
                const err = new Error('College ID is required when auto-generation is disabled');
                err.statusCode = 400;
                throw err;
            }
            finalCode = await generateUniqueCollegeCode(client);
        } else {
            if (!COLLEGE_CODE_REGEX.test(finalCode)) {
                const err = new Error('College ID must be 3-40 alphanumeric characters (letters, numbers, hyphens, underscores)');
                err.statusCode = 400;
                throw err;
            }
            const dupCode = await client.query(
                `SELECT id FROM colleges WHERE UPPER(profile_code) = UPPER($1) LIMIT 1`,
                [finalCode]
            );
            if (dupCode.rowCount > 0) {
                const err = new Error(`College ID "${finalCode}" is already assigned to another college`);
                err.statusCode = 409;
                throw err;
            }
        }

        const rawPassword = String(password || '').trim() || `UpToSkills@${randomUUID().slice(0, 8)}1!`;
        const passwordHash = await bcrypt.hash(rawPassword, 10);
        const authRes = await client.query(
            `INSERT INTO auth_users (email, password_hash, role, uuid_id)
             VALUES ($1, $2, 'college', $3)
             RETURNING id`,
            [cleanEmail, passwordHash, randomUUID()]
        );
        const authUserId = authRes.rows[0].id;

        const userRes = await client.query(
            `INSERT INTO users (full_name, auth_user_id, email, role, phone, username, created_at)
             VALUES ($1, $2, $3, 'college', $4, $5, NOW())
             RETURNING id`,
            [cleanName, authUserId, cleanEmail, phone ? String(phone).trim() : null, cleanEmail.split('@')[0]]
        );
        const userId = userRes.rows[0].id;

        const deptArray = Array.isArray(departments)
            ? departments.map((d) => String(d).trim()).filter(Boolean)
            : typeof departments === 'string' && departments.trim()
                ? departments.split(',').map((d) => d.trim()).filter(Boolean)
                : [];

        const allowedStatus = ['approved', 'pending'].includes(String(status).toLowerCase())
            ? String(status).toLowerCase()
            : 'approved';

        const colRes = await client.query(
            `INSERT INTO colleges (
                user_id, name, email, phone, profile_code, location, departments,
                student_strength, status, verified_at, created_at
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CASE WHEN $9 = 'approved' THEN NOW() ELSE NULL END, NOW())
             RETURNING *, id AS "collegeId", profile_code AS "profileCode", profile_code AS "collegeCode"`,
            [
                userId,
                cleanName,
                cleanEmail,
                phone ? String(phone).trim() : null,
                finalCode,
                location ? String(location).trim() : null,
                deptArray.length ? deptArray : null,
                Number(studentStrength) || 0,
                allowedStatus,
            ]
        );

        await client.query('COMMIT');
        return colRes.rows[0];
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
};

const assignCollegeCode = async (id, { profileCode, autoGenerate = false } = {}) => {
    const collegeId = parseInt(id, 10);
    if (!collegeId) {
        const err = new Error('Invalid college ID');
        err.statusCode = 400;
        throw err;
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const existing = await client.query(`SELECT id, name, profile_code FROM colleges WHERE id = $1 FOR UPDATE`, [collegeId]);
        if (existing.rowCount === 0) {
            await client.query('ROLLBACK');
            return null;
        }

        const nextCode = autoGenerate ? await generateUniqueCollegeCode(client) : normalizeCollegeCode(profileCode);
        if (!nextCode) {
            const err = new Error('College ID is required');
            err.statusCode = 400;
            throw err;
        }
        if (!COLLEGE_CODE_REGEX.test(nextCode)) {
            const err = new Error('College ID must be 3-40 alphanumeric characters (letters, numbers, hyphens, underscores)');
            err.statusCode = 400;
            throw err;
        }

        const dup = await client.query(
            `SELECT id FROM colleges WHERE UPPER(profile_code) = UPPER($1) AND id <> $2 LIMIT 1`,
            [nextCode, collegeId]
        );
        if (dup.rowCount > 0) {
            const err = new Error(`College ID "${nextCode}" is already assigned to another college`);
            err.statusCode = 409;
            throw err;
        }

        const updated = await client.query(
            `UPDATE colleges
             SET profile_code = $1
             WHERE id = $2
             RETURNING id AS "collegeId", user_id AS "userId", name, email, profile_code AS "profileCode", profile_code AS "collegeCode", status`,
            [nextCode, collegeId]
        );

        await client.query('COMMIT');
        return updated.rows[0];
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
};

export {
  listColleges, getCollegeById, getCollegeStats,
  approveCollege, rejectCollege, suspendCollege,
  getCollegeRankings, getCollegesNeedingDrives,
  generateUniqueCollegeCode, createCollege, assignCollegeCode
};
