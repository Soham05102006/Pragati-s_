import { pool } from '../config/db.js';

const getHistory = async ({ page = 1, limit = 20, offset = 0, collegeId = null } = {}) => {
    const values = [];
    let query = `
        SELECT rh.id, rh.report_id AS "reportId", rh.action, rh.created_at AS "createdAt"
        FROM report_history rh
        JOIN generated_reports gr ON gr.id = rh.report_id
        WHERE 1=1
    `;
    if (collegeId !== null && collegeId !== undefined) {
        values.push(Number(collegeId));
        query += ` AND gr.college_id = $${values.length}`;
    }
    values.push(limit, offset);
    query += ` ORDER BY rh.created_at DESC LIMIT $${values.length - 1} OFFSET $${values.length}`;

    const result = await pool.query(query, values);
    return result.rows;
};

const countHistory = async ({ collegeId = null } = {}) => {
    const values = [];
    let query = `
        SELECT COUNT(*)::INTEGER AS total
        FROM report_history rh
        JOIN generated_reports gr ON gr.id = rh.report_id
        WHERE 1=1
    `;
    if (collegeId !== null && collegeId !== undefined) {
        values.push(Number(collegeId));
        query += ` AND gr.college_id = $${values.length}`;
    }
    const result = await pool.query(query, values);
    return result.rows[0]?.total || 0;
};

const createHistoryEntry = async ({ reportId, action = 'generated' } = {}) => {
    const result = await pool.query(
        `
        INSERT INTO report_history (report_id, action, created_at)
        VALUES ($1, $2, NOW())
        RETURNING id, report_id AS "reportId", action, created_at AS "createdAt"
        `,
        [reportId, action]
    );

    return result.rows[0];
};

const getHistoryById = async (id, collegeId = null) => {
    const values = [id];
    let query = `
        SELECT rh.id, rh.report_id AS "reportId", rh.action, rh.created_at AS "createdAt"
        FROM report_history rh
        JOIN generated_reports gr ON gr.id = rh.report_id
        WHERE rh.id = $1
    `;
    if (collegeId !== null && collegeId !== undefined) {
        values.push(Number(collegeId));
        query += ` AND gr.college_id = $${values.length}`;
    }
    const result = await pool.query(query, values);

    return result.rows[0] || null;
};

const deleteHistoryById = async (id, collegeId = null) => {
    const values = [id];
    let query = `DELETE FROM report_history rh WHERE rh.id = $1`;
    if (collegeId !== null && collegeId !== undefined) {
        values.push(Number(collegeId));
        query += ` AND EXISTS (SELECT 1 FROM generated_reports gr WHERE gr.id = rh.report_id AND gr.college_id = $${values.length})`;
    }
    query += ` RETURNING rh.id`;
    const result = await pool.query(query, values);

    return result.rows[0] || null;
};

export {
    getHistory,
    countHistory,
    createHistoryEntry,
    getHistoryById,
    deleteHistoryById,
};
