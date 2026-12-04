// admin.company.service.js

import { pool } from '../config/db.js';
import { sendNotification } from './notification.service.js';

const notifyEntityUser = async (table, id, title, message, linkUrl) => {
    try {
        const res = await pool.query(`SELECT user_id FROM ${table} WHERE id = $1 AND user_id IS NOT NULL LIMIT 1`, [id]);
        const userId = res.rows[0]?.user_id ? Number(res.rows[0].user_id) : null;
        if (userId) {
            await sendNotification({
                userIds: [userId],
                title,
                message,
                type: 'platform_announcement',
                linkUrl,
                sendEmail: false,
                sendPush: false,
            });
        }
    } catch (err) {
        console.warn(`[company.service] Notification failed for ${table} ${id}:`, err.message);
    }
};

const getAllCompanies = async ({name,industry,size,location,status,page = 1,limit = 20,}) => {
  // Existing implementation unchanged

    page = parseInt(page) || 1;
    limit = parseInt(limit) || 20;

    const offset = (page - 1) * limit;

    let query = `SELECT * FROM companies WHERE 1=1`;
    let values = [];

    if (name) {
        values.push(`%${name}%`);
        query += ` AND name ILIKE $${values.length}`;
    }

    if (industry) {
        values.push(`%${industry}%`);
        query += ` AND industry ILIKE $${values.length}`;
    }
    if (size) {
        values.push(size);
        query += ` AND size = $${values.length}`;
    }

    if (location) {
        values.push(`%${location}%`);
        query += ` AND location ILIKE $${values.length}`;
    }

    if (status) {
        values.push(status);
        query += ` AND status = $${values.length}`;
    }
    const countQuery = `SELECT COUNT(*)::int AS total FROM companies WHERE 1=1${query.slice('SELECT * FROM companies WHERE 1=1'.length)}`;
    const countResult = await pool.query(countQuery, values);
    const total = countResult.rows[0]?.total || 0;

    values.push(limit);
    values.push(offset);

    query += ` ORDER BY created_at DESC LIMIT $${values.length - 1} OFFSET $${values.length}`;

    const result = await pool.query(query,values);

    return { companies: result.rows, total };
};

const getCompanyById = async (id) => {

    const result = await pool.query(
        `
        SELECT
            c.id AS "companyId",
            c.name,
            c.email,
            c.industry,
            c.size,
            c.location,
            c.website,
            c.logo_url AS "logo",
            c.description,
            c.status,
            c.rejection_reason AS "rejectionReason",
            c.suspension_reason AS "suspensionReason",
            c.created_at AS "createdAt",

            json_build_object(
                'offerAcceptanceRate', s.offer_acceptance_rate,
                'interviewToHireRate', s.interview_to_hire_rate,
                'avgResponseTime', s.avg_response_time_days,
                'totalJobsPosted', s.total_jobs_posted,
                'totalHires', s.total_hires,
                'engagementScore', s.engagement_score
            ) AS stats

        FROM companies c

        LEFT JOIN company_stats s
        ON c.id = s.company_id

        WHERE c.id = $1
        `,
        [id]
    );

    const company = result.rows[0];
    if (!company) return null;

    const drivesResult = await pool.query(
        `
        SELECT
            d.id,
            COALESCE(d.job_title, d.title) AS title,
            UPPER(d.status) AS status,
            d.created_at AS "startDate",
            COALESCE(d.deadline, d.application_deadline) AS "endDate",
            COALESCE(d.frozen, false) AS frozen
        FROM recruitment_drives d
        WHERE d.company_id = $1
        ORDER BY d.created_at DESC
        `,
        [id]
    );

    company.activeDrives = drivesResult.rows.filter(
        (d) => String(d.status || '').toLowerCase() === 'active' && !d.frozen
    );
    company.drives = drivesResult.rows;

    return company;
};

const getCompanyStats = async (id) => {

    const result = await pool.query(
        `
        SELECT
            company_id AS "companyId",
            offer_acceptance_rate AS "offerAcceptanceRate",
            interview_to_hire_rate AS "interviewToHireRate",
            avg_response_time_days AS "avgResponseTime",
            total_jobs_posted AS "totalJobsPosted",
            total_hires AS "totalHires",
            engagement_score AS "engagementScore"
        FROM company_stats
        WHERE company_id = $1
        `,
        [id]
    );
    return result.rows[0];
};

const getCompanyDrives = async (id) => {

    const result = await pool.query(
        `
        SELECT
            d.id AS "driveId",
            d.title,
            d.status,
            d.created_at AS "createdAt"
        FROM recruitment_drives d
        WHERE d.company_id = $1
        ORDER BY d.created_at DESC
        `,
        [id]
    );

    return result.rows;
};

const createAuditLog = async (client,{entity_type,entity_id,action,performed_by,reason = null,}) => {
    try {
        await client.query('SAVEPOINT sp_audit_log');
        await client.query(
            `
            INSERT INTO audit_logs
            (
                entity_type,
                entity_id,
                action,
                performed_by,
                reason,
                created_at
            )
            VALUES ($1, $2, $3, $4, $5, NOW())
            `,
            [
                entity_type,
                entity_id,
                action,
                performed_by,
                reason,
            ]
        );
        await client.query('RELEASE SAVEPOINT sp_audit_log');
    } catch (err) {
        try {
            await client.query('ROLLBACK TO SAVEPOINT sp_audit_log');
        } catch (_) {}
        console.warn('[audit_logs] Audit log insert failed; status update preserved:', err.message);
        return;
    }
};

const approveCompany = async (id, adminId = null) => {

    const client = await pool.connect();

    try {

        await client.query('BEGIN');

        const existing = await client.query(
            `
            SELECT *
            FROM companies
            WHERE id = $1
            `,
            [id]
        );

        if (existing.rows.length === 0) {
            await client.query('ROLLBACK');
            return null;
        }

        const company = existing.rows[0];
        const currentStatus = String(company.status || '').toLowerCase();

        if (currentStatus === 'approved') {
            await client.query('ROLLBACK');

            return {
                alreadyApproved: true,
            };
        }

        if (currentStatus !== 'pending' && currentStatus !== 'rejected') {
            await client.query('ROLLBACK');
            throw new Error(
                'Only pending or rejected companies can be approved.'
            );
        }

        const result = await client.query(
            `
            UPDATE companies
            SET
                status = 'approved',
                rejection_reason = NULL,
                suspension_reason = NULL
            WHERE id = $1
            RETURNING
                id AS "companyId",
                name,
                email,
                status
            `,
            [id]
        );
        await createAuditLog(
            client,
            {
                entity_type: 'company',
                entity_id: id,
                action: 'approved',
                performed_by: adminId,
            }
        );

        await client.query('COMMIT');
        await notifyEntityUser(
            'companies',
            id,
            'Company Account Approved',
            `Your company profile (${result.rows[0].name}) has been approved by Admin.`,
            '/company/dashboard'
        );
        return result.rows[0];

    }
    catch (err) {
        await client.query('ROLLBACK');
        console.error('[company.service] approveCompany failed:', {
            id,
            adminId,
            message: err.message,
            code: err.code,
            detail: err.detail,
        });
        throw err;
    } finally {
        client.release();
    }
};

const rejectCompany = async (id, reason, adminId = null) => {

    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const existing = await client.query(
            `
            SELECT *
            FROM companies
            WHERE id = $1
            `,
            [id]
        );

        if (existing.rows.length === 0) {
            await client.query('ROLLBACK');
            return null;
        }
        const company = existing.rows[0];
        const currentStatus = String(company.status || '').toLowerCase();

        if (currentStatus === 'rejected') {
            await client.query('ROLLBACK');
            return {
                companyId: company.id,
                name: company.name,
                email: company.email,
                status: 'rejected',
                rejectionReason: reason || company.rejection_reason,
            };
        }

        if (currentStatus !== 'pending' && currentStatus !== 'approved') {
            await client.query('ROLLBACK');

            throw new Error(
                'Only pending or approved companies can be rejected.'
            );
        }

        const result = await client.query(
            `
            UPDATE companies
            SET
                status = 'rejected',
                rejection_reason = $2,
                suspension_reason = NULL
            WHERE id = $1
            RETURNING
                id AS "companyId",
                name,
                email,
                status,
                rejection_reason AS "rejectionReason"
            `,
            [id, reason]
        );
        await createAuditLog(
            client,
            {
                entity_type: 'company',
                entity_id: id,
                action: 'rejected',
                performed_by: adminId,
                reason,
            }
        );

        await client.query('COMMIT');
        await notifyEntityUser(
            'companies',
            id,
            'Company Registration Rejected',
            `Your company profile (${result.rows[0].name}) was rejected.${reason ? ` Reason: ${reason}` : ''}`,
            '/company/dashboard'
        );

        return result.rows[0];

    } catch (err) {
        await client.query('ROLLBACK');
        console.error('[company.service] rejectCompany failed:', {
            id,
            adminId,
            message: err.message,
            code: err.code,
            detail: err.detail,
        });
        throw err;
    } finally {
        client.release();
    }
};

const suspendCompany = async (id, reason, adminId = null) => {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const existing = await client.query(
            `
            SELECT *
            FROM companies
            WHERE id = $1
            `,
            [id]
        );

        if (existing.rows.length === 0) {
            await client.query('ROLLBACK');
            return null;
        }

        const company = existing.rows[0];
        const currentStatus = String(company.status || '').toLowerCase();

        if (currentStatus !== 'approved') {
            await client.query('ROLLBACK');
            throw new Error(
                'Only approved companies can be suspended.'
            );
        }

        const result = await client.query(
            `
            UPDATE companies
            SET
                status = 'suspended',
                suspension_reason = $2
            WHERE id = $1
            RETURNING
                id AS "companyId",
                name,
                email,
                status,
                suspension_reason AS "suspensionReason"
            `,
            [id, reason]
        );
        await createAuditLog(
            client,
            {
                entity_type: 'company',
                entity_id: id,
                action: 'suspended',
                performed_by: adminId,
                reason,
            }
        );

        await client.query('COMMIT');
        await notifyEntityUser(
            'companies',
            id,
            'Company Account Suspended',
            `Your company profile (${result.rows[0].name}) has been suspended.${reason ? ` Reason: ${reason}` : ''}`,
            '/company/dashboard'
        );
        return result.rows[0];

    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
};

const reinstateCompany = async (id, adminId = null) => {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const existing = await client.query(
            `
            SELECT *
            FROM companies
            WHERE id = $1
            `,
            [id]
        );

        if (existing.rows.length === 0) {
            await client.query('ROLLBACK');
            return null;
        }

        const company = existing.rows[0];
        const currentStatus = String(company.status || '').toLowerCase();

        if (currentStatus !== 'suspended') {
            await client.query('ROLLBACK');

            throw new Error(
                'Only suspended companies can be reinstated.'
            );
        }
        const result = await client.query(
            `
            UPDATE companies
            SET
                status = 'approved',
                suspension_reason = NULL
            WHERE id = $1
            RETURNING
                id AS "companyId",
                name,
                email,
                status
            `,
            [id]
        );
        await createAuditLog(
            client,
            {
                entity_type: 'company',
                entity_id: id,
                action: 'reinstated',
                performed_by: adminId,
            }
        );

        await client.query('COMMIT');
        await notifyEntityUser(
            'companies',
            id,
            'Company Account Reinstated',
            `Your company profile (${result.rows[0].name}) has been reinstated by Admin.`,
            '/company/dashboard'
        );
        return result.rows[0];
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {

        client.release();
    }
};

const getCompanyRankings = async (limit = 20) => {

    limit = parseInt(limit) || 20;
    const result = await pool.query(
        `
        SELECT
            ROW_NUMBER() OVER (
                ORDER BY COALESCE(s.engagement_score, 0) DESC
            )::int AS rank,

            c.id AS "companyId",
            c.name,

            COALESCE(s.engagement_score, 0)::float AS "engagementScore",
            COALESCE(s.total_jobs_posted, 0)::int AS "totalJobsPosted",
            COALESCE(s.total_hires, 0)::int AS "totalHires",
            COALESCE(s.offer_acceptance_rate, 0)::float AS "offerAcceptanceRate"

        FROM companies c

        LEFT JOIN company_stats s
        ON c.id = s.company_id

        WHERE c.status = 'approved'

        ORDER BY COALESCE(s.engagement_score, 0) DESC

        LIMIT $1
        `,
        [limit]
    );
    return result.rows;
};

const getActiveDriveCompanies = async () => {
    const result = await pool.query(
        `
        SELECT
            c.id AS "companyId",
            c.name,
            c.email,
            c.industry,

            d.id AS "driveId",
            d.title AS "driveTitle",
            NULL AS "location",
            d.created_at AS "startDate",
            d.created_at AS "endDate"

        FROM companies c

        JOIN recruitment_drives d
        ON c.id = d.company_id

        WHERE LOWER(COALESCE(d.status, '')) = 'active'
        AND COALESCE(d.frozen, false) = false

        ORDER BY d.created_at DESC
        `
    );
    return result.rows;
};

export {
    getAllCompanies,
    getCompanyById,
    getCompanyStats,
    getCompanyDrives,
    approveCompany,
    rejectCompany,
    suspendCompany,
    reinstateCompany,
    getCompanyRankings,
    getActiveDriveCompanies,
};