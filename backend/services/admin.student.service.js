// admin.student.service.js
import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import { pool } from '../config/db.js';


const listStudents = async ({ search, college, skills, status, registrationStatus, gpaMin, gpaMax, page = 1, limit = 100 }) => {
    const values = [];
    const conditions = [`(u.role = 'student' OR (u.id IS NULL AND s.id IS NOT NULL))`];

    if (search) {
        values.push(`%${search}%`);
        conditions.push(`(COALESCE(s.full_name, s.name, u.full_name) ILIKE $${values.length} OR u.email ILIKE $${values.length} OR s.email ILIKE $${values.length} OR COALESCE(s.student_code, '') ILIKE $${values.length} OR COALESCE(s.enrollment_no, '') ILIKE $${values.length} OR COALESCE(c.profile_code, '') ILIKE $${values.length})`);
    }

    if (college) {
        values.push(college);
        conditions.push(`COALESCE(c.name, NULLIF(TRIM(s.college), ''), 'Unassigned') = $${values.length}`);
    }

    if (status) {
        values.push(status);
        conditions.push(`COALESCE(s.status, 'pending') = $${values.length}`);
    }
    if (registrationStatus && registrationStatus !== 'all') {
        values.push(registrationStatus);
        conditions.push(`s.registration_status = $${values.length}`);
    }

    if (gpaMin) {
        values.push(gpaMin);
        conditions.push(`s.cgpa >= $${values.length}`);
    }

    if (gpaMax) {
        values.push(gpaMax);
        conditions.push(`s.cgpa <= $${values.length}`);
    }

    if (skills) {
        values.push(skills);
        conditions.push(`$${values.length} = ANY(s.skills)`);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    // Calculate total matching records
    const countQuery = `
        SELECT COUNT(*)::int AS total
        FROM users u
        FULL OUTER JOIN students s ON s.user_id = u.id
        LEFT JOIN colleges c ON c.id = s.college_id
        ${whereClause}
    `;
    const countRes = await pool.query(countQuery, values);
    const total = countRes.rows[0]?.total || 0;

    const parsedLimit = parseInt(limit, 10) || 100;
    const parsedPage = parseInt(page, 10) || 1;
    const offset = (parsedPage - 1) * parsedLimit;

    values.push(parsedLimit);
    values.push(offset);

    const query = `
        SELECT
            s.*,
            COALESCE(u.id, -s.id) AS id,
            u.id AS user_id,
            s.id AS student_id,
            c.id AS college_id,
            COALESCE(NULLIF(TRIM(s.full_name), ''), NULLIF(TRIM(s.name), ''), NULLIF(TRIM(u.full_name), ''), u.email, s.email) AS name,
            COALESCE(NULLIF(TRIM(s.full_name), ''), NULLIF(TRIM(s.name), ''), NULLIF(TRIM(u.full_name), ''), u.email, s.email) AS full_name,
            COALESCE(NULLIF(TRIM(s.email), ''), u.email) AS email,
            COALESCE(c.name, NULLIF(TRIM(s.college), ''), 'Unassigned') AS college_name,
            COALESCE(c.name, NULLIF(TRIM(s.college), ''), 'Unassigned') AS college,
            c.profile_code AS college_code,
            COALESCE(s.status, 'pending') AS status
        FROM users u
        FULL OUTER JOIN students s ON s.user_id = u.id
        LEFT JOIN colleges c ON c.id = s.college_id
        ${whereClause}
        ORDER BY COALESCE(s.created_at, u.created_at) DESC
        LIMIT $${values.length - 1}
        OFFSET $${values.length}
    `;

    const { rows } = await pool.query(query, values);
    rows.total = total;

    return rows;
};
const parseStudentId = (id) => {
    if (typeof id === 'number') return id;
    if (!id) return null;
    const str = String(id).trim();
    if (/^-?\d+$/.test(str)) return parseInt(str, 10);
    const match = str.match(/(-?\d+)/);
    if (match) return parseInt(match[1], 10);
    return null;
};

const getStudentById = async (id) => {
    const numericId = parseStudentId(id);
    if (!numericId) return null;

    if (numericId < 0) {
        const { rows } = await pool.query(
            `
            SELECT
                s.*,
                -s.id AS id,
                NULL::int AS user_id,
                s.id AS student_id,
                c.id AS college_id,
                COALESCE(NULLIF(TRIM(s.full_name), ''), NULLIF(TRIM(s.name), ''), s.email) AS name,
                COALESCE(NULLIF(TRIM(s.full_name), ''), NULLIF(TRIM(s.name), ''), s.email) AS full_name,
                s.email,
                COALESCE(c.name, NULLIF(TRIM(s.college), ''), 'Unassigned') AS college,
                c.profile_code AS college_code_name,
                COALESCE(c.name, NULLIF(TRIM(s.college), ''), 'Unassigned') AS college,
                COALESCE(s.status, 'pending') AS status
            FROM students s
            LEFT JOIN colleges c ON c.id = s.college_id
            WHERE s.id = ABS($1)
            LIMIT 1
            `,
            [numericId]
        );
        return rows[0] || null;
    }

    const { rows } = await pool.query(
        `
        SELECT
            s.*,
            COALESCE(u.id, -s.id) AS id,
            u.id AS user_id,
            s.id AS student_id,
            c.id AS college_id,
            COALESCE(NULLIF(TRIM(s.full_name), ''), NULLIF(TRIM(s.name), ''), NULLIF(TRIM(u.full_name), ''), u.email, s.email) AS name,
            COALESCE(NULLIF(TRIM(s.full_name), ''), NULLIF(TRIM(s.name), ''), NULLIF(TRIM(u.full_name), ''), u.email, s.email) AS full_name,
            COALESCE(NULLIF(TRIM(s.email), ''), u.email) AS email,
            COALESCE(c.name, NULLIF(TRIM(s.college), ''), 'Unassigned') AS college_name,
            COALESCE(c.name, NULLIF(TRIM(s.college), ''), 'Unassigned') AS college,
            COALESCE(s.status, 'pending') AS status
        FROM users u
        FULL OUTER JOIN students s ON s.user_id = u.id
        LEFT JOIN colleges c ON c.id = s.college_id
        WHERE (u.role = 'student' AND (u.id = $1 OR s.id = $1))
           OR (u.id IS NULL AND s.id = $1)
        ORDER BY (u.id = $1) DESC NULLS LAST
        LIMIT 1
        `,
        [numericId]
    );

    return rows[0] || null;
};

const getStudentProgress = async (id) => {
    const numericId = parseStudentId(id);
    if (!numericId) {
        return [];
    }

    const { rows } = await pool.query(
        `
        SELECT
            sdp.*,
            rd.title
        FROM student_drive_progress sdp
        JOIN recruitment_drives rd
            ON rd.id = sdp.drive_id
        WHERE sdp.student_id = $1
        ORDER BY sdp.stage_updated_at DESC
        `,
        [numericId]
    );

    return rows;
};


const resolveOrProvisionStudent = async (client, numericId) => {
    if (numericId < 0) {
        const res = await client.query(
            `SELECT id AS student_id FROM students WHERE id = ABS($1) LIMIT 1`,
            [numericId]
        );
        return res.rows[0]?.student_id || null;
    }

    const res = await client.query(
        `SELECT u.id AS user_id, u.full_name, u.email, s.id AS student_id
         FROM users u
         FULL OUTER JOIN students s ON s.user_id = u.id
         WHERE (u.role = 'student' AND (u.id = $1 OR s.id = $1))
            OR (u.id IS NULL AND s.id = $1)
         ORDER BY (u.id = $1) DESC NULLS LAST
         LIMIT 1`,
        [numericId]
    );
    if (res.rows.length === 0) return null;
    const row = res.rows[0];
    if (row.student_id) return row.student_id;

    const inserted = await client.query(
        `INSERT INTO students (user_id, full_name, name, email, status)
         VALUES ($1, $2, $2, $3, 'pending')
         RETURNING id`,
        [row.user_id, row.full_name || row.email, row.email]
    );
    return inserted.rows[0].id;
};

const verifyStudent = async (id) => {
    const numericId = parseStudentId(id);
    if (!numericId) return null;

    const studentId = await resolveOrProvisionStudent(pool, numericId);
    if (!studentId) return null;

    const { rows } = await pool.query(
        `
        UPDATE students
        SET
            profile_verified = TRUE,
            status = 'verified',
            verified_at = NOW()
        WHERE id = $1
        RETURNING *
        `,
        [studentId]
    );
    return rows[0] || null;
};

const blockStudent = async (id, reason) => {
    const numericId = parseStudentId(id);
    if (!numericId) return null;

    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const studentId = await resolveOrProvisionStudent(client, numericId);
        if (!studentId) {
            await client.query('ROLLBACK');
            return null;
        }

        const { rows } = await client.query(
            `
            UPDATE students
            SET
                status = 'blocked',
                block_reason = $2
            WHERE id = $1
            RETURNING *
            `,
            [studentId, reason || 'Blocked by administrator']
        );

        await client.query('COMMIT');
        return rows[0] || null;
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
};
const unblockStudent = async (id) => {
    const numericId = parseStudentId(id);
    if (!numericId) {
        return null;
    }

    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        const studentId = await resolveOrProvisionStudent(client, numericId);
        if (!studentId) {
            await client.query('ROLLBACK');
            return null;
        }

        const { rows } = await client.query(
            `
            UPDATE students
            SET
                status = 'verified',
                block_reason = NULL
            WHERE id = $1
            RETURNING *
            `,
            [studentId]
        );

        await client.query('COMMIT');

        return rows[0] || null;
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
};
const resetStudentPassword = async (id, actorId = null) => {
    const numericId = parseStudentId(id);
    if (!numericId) {
        const error = new Error('Invalid student ID');
        error.statusCode = 400;
        throw error;
    }

    let student = null;
    if (numericId < 0) {
        const { rows } = await pool.query(
            `SELECT id, user_id, full_name, name, email FROM students WHERE id = ABS($1) LIMIT 1`,
            [numericId]
        );
        student = rows[0] || null;
    } else {
        const { rows } = await pool.query(
            `
            SELECT
                s.id,
                s.user_id,
                s.full_name,
                s.name,
                COALESCE(NULLIF(TRIM(s.email), ''), u.email) AS email,
                u.id AS resolved_user_id
            FROM users u
            FULL OUTER JOIN students s ON s.user_id = u.id
            WHERE (u.role = 'student' AND (u.id = $1 OR s.id = $1))
               OR (u.id IS NULL AND s.id = $1)
            ORDER BY (u.id = $1) DESC NULLS LAST
            LIMIT 1
            `,
            [numericId]
        );
        student = rows[0] || null;
        if (student && !student.user_id && student.resolved_user_id) {
            student.user_id = student.resolved_user_id;
        }
    }

    if (!student) {
        const error = new Error('Student not found');
        error.statusCode = 404;
        throw error;
    }
    const studentName = student.name || student.full_name || 'Student';
    const normalizedEmail = (student.email || '').trim().toLowerCase();

    if (!normalizedEmail) {
        const error = new Error('Student does not have a registered email address');
        error.statusCode = 400;
        throw error;
    }

    // Generate secure temporary password: 12 chars with letters, numbers, symbol
    const randomHex = crypto.randomBytes(4).toString('hex');
    const temporaryPassword = `Prg!${randomHex}9#`;
    const passwordHash = await bcrypt.hash(temporaryPassword, 10);

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        // 1. Lookup or create credentials in auth_users
        let authUserId = null;
        if (student.user_id) {
            const userLookup = await client.query(
                `SELECT id, auth_user_id FROM users WHERE id = $1 LIMIT 1`,
                [student.user_id]
            );
            authUserId = userLookup.rows[0]?.auth_user_id;
        }

        if (authUserId) {
            await client.query(
                `UPDATE auth_users SET password_hash = $1 WHERE id = $2`,
                [passwordHash, authUserId]
            );
        } else {
            const authLookup = await client.query(
                `SELECT id FROM auth_users WHERE LOWER(email) = LOWER($1) LIMIT 1 FOR UPDATE`,
                [normalizedEmail]
            );

            if (authLookup.rows.length > 0) {
                authUserId = authLookup.rows[0].id;
                await client.query(
                    `UPDATE auth_users SET password_hash = $1 WHERE id = $2`,
                    [passwordHash, authUserId]
                );
            } else {
                const newAuth = await client.query(
                    `INSERT INTO auth_users (email, password_hash, role, uuid_id)
                     VALUES ($1, $2, 'student', gen_random_uuid())
                     RETURNING id`,
                    [normalizedEmail, passwordHash]
                );
                authUserId = newAuth.rows[0].id;
            }
        }

        // 2. Ensure users record is linked
        let userId = student.user_id;
        if (!userId) {
            const existingUser = await client.query(
                `SELECT id FROM users WHERE auth_user_id = $1 OR LOWER(email) = LOWER($2) LIMIT 1`,
                [authUserId, normalizedEmail]
            );
            if (existingUser.rows.length > 0) {
                userId = existingUser.rows[0].id;
                await client.query(
                    `UPDATE users SET auth_user_id = $1 WHERE id = $2`,
                    [authUserId, userId]
                );
            } else {
                const newUser = await client.query(
                    `INSERT INTO users (auth_user_id, full_name, email, role)
                     VALUES ($1, $2, $3, 'student')
                     RETURNING id`,
                    [authUserId, studentName, normalizedEmail]
                );
                userId = newUser.rows[0].id;
            }
            await client.query(
                `UPDATE students SET user_id = $1 WHERE id = $2`,
                [userId, student.id]
            );
        }

        // 3. Record audit log in admin_audit_log if table exists
        try {
            let effectiveAdminId = null;
            if (actorId) {
                const adminCheck = await client.query(
                    `SELECT id FROM users WHERE id = $1 LIMIT 1`,
                    [actorId]
                );
                if (adminCheck.rows.length > 0) {
                    effectiveAdminId = adminCheck.rows[0].id;
                }
            }
            if (!effectiveAdminId) {
                const defaultAdmin = await client.query(
                    `SELECT id FROM users WHERE role = 'admin' LIMIT 1`
                );
                effectiveAdminId = defaultAdmin.rows[0]?.id || null;
            }

            if (effectiveAdminId) {
                await client.query(
                    `INSERT INTO admin_audit_log (admin_id, action, target_type, target_id, metadata, created_at)
                     VALUES ($1, 'RESET_STUDENT_PASSWORD', 'student', $2, $3, NOW())`,
                    [
                        effectiveAdminId,
                        student.id,
                        JSON.stringify({
                            student_id: student.id,
                            student_email: normalizedEmail,
                            student_name: studentName,
                        }),
                    ]
                );
            }
        } catch (auditErr) {
            console.warn('Audit log write skipped or failed:', auditErr.message);
        }

        await client.query('COMMIT');

        return {
            success: true,
            message: 'Password reset successfully',
            temporaryPassword,
            student: {
                id: student.id,
                name: studentName,
                email: normalizedEmail,
            },
        };
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
};
const exportStudents = async ({ college, skills, status, registrationStatus, gpaMin, gpaMax }) => {
    const values = [];
    const conditions = [`(u.role = 'student' OR (u.id IS NULL AND s.id IS NOT NULL))`];

    if (college) {
        values.push(college);
        conditions.push(`COALESCE(c.name, NULLIF(TRIM(s.college), ''), 'Unassigned') = $${values.length}`);
    }

    if (skills) {
        values.push(skills);
        conditions.push(`$${values.length} = ANY(s.skills)`);
    }

    if (status) {
        values.push(status);
        conditions.push(`COALESCE(s.status, 'pending') = $${values.length}`);
    }
    if (registrationStatus && registrationStatus !== 'all') {
        values.push(registrationStatus);
        conditions.push(`s.registration_status = $${values.length}`);
    }

    if (gpaMin) {
        values.push(gpaMin);
        conditions.push(`s.cgpa >= $${values.length}`);
    }

    if (gpaMax) {
        values.push(gpaMax);
        conditions.push(`s.cgpa <= $${values.length}`);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const { rows } = await pool.query(
        `
        SELECT
            COALESCE(u.id, -s.id) AS id,
            COALESCE(NULLIF(TRIM(s.full_name), ''), NULLIF(TRIM(s.name), ''), NULLIF(TRIM(u.full_name), ''), u.email, s.email) AS full_name,
            COALESCE(NULLIF(TRIM(s.email), ''), u.email) AS email,
            COALESCE(c.name, NULLIF(TRIM(s.college), ''), 'Unassigned') AS college,
            COALESCE(s.skills, '{}') AS skills,
            s.cgpa,
            COALESCE(s.status, 'pending') AS status
        FROM users u
        FULL OUTER JOIN students s ON s.user_id = u.id
        LEFT JOIN colleges c ON c.id = s.college_id
        ${whereClause}
        ORDER BY COALESCE(s.created_at, u.created_at) DESC
        `,
        values
    );

    let csv =
        'id,name,email,college,skills,cgpa,status\n';

    rows.forEach((student) => {
        csv += `${student.id},"${student.full_name}","${student.email}","${student.college}","${student.skills?.join(',') || ''}",${student.cgpa},${student.status}\n`;
    });

    return csv;
};

export {
    listStudents,
    getStudentById,
    getStudentProgress,
    verifyStudent,
    blockStudent,
    unblockStudent,
    resetStudentPassword,
    exportStudents
};
