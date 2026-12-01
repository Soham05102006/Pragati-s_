import { pool } from '../config/db.js';

/* ==========================================
   Company Model
========================================== */

const getAllCompanies = async () => {

    const result = await pool.query(`
        SELECT
            id,
            name,
            email,
            location,
            package,
            status,
            created_at AS "createdAt"
        FROM companies
        ORDER BY id DESC
    `);

    return result.rows;
};

const getCompanyById = async (id) => {

    const result = await pool.query(
        `
        SELECT
            id,
            name,
            email,
            location,
            package,
            status,
            created_at AS "createdAt"
        FROM companies
        WHERE id = $1
        `,
        [id]
    );

    return result.rows[0];
};

const getCompanyByName = async (name) => {

    const result = await pool.query(
        `
        SELECT id, name
        FROM companies
        WHERE name = $1
        `,
        [name]
    );

    return result.rows[0];
};

const createCompany = async ({
    name,
    location,
    package: packageValue,
    email
}) => {
    if (!email || !email.trim()) {
        throw new Error("Company email is required to satisfy database constraint");
    }
    const cleanEmail = email.trim();

    const result = await pool.query(
        `
        INSERT INTO companies
        (
            name,
            location,
            package,
            email
        )
        VALUES
        (
            $1,$2,$3,$4
        )
        RETURNING *
        `,
        [
            name,
            location,
            packageValue,
            cleanEmail
        ]
    );

    return result.rows[0];
};
const updateCompany = async (
    id,
    {
        name,
        location,
        package: packageValue,
        email
    }
) => {

    const result = await pool.query(
        `
        UPDATE companies
        SET
            name = COALESCE($1, name),
            location = COALESCE($2, location),
            package = COALESCE($3, package),
            email = COALESCE($4, email),
            updated_at = NOW()
        WHERE id = $5
        RETURNING *
        `,
        [
            name,
            location,
            packageValue,
            email,
            id
        ]
    );

    return result.rows[0];
};

const deleteCompany = async (id) => {

    await pool.query(
        `
        DELETE FROM companies
        WHERE id=$1
        `,
        [id]
    );

    return true;
};

const searchCompanies = async (keyword) => {

    const result = await pool.query(
        `
        SELECT *
        FROM companies
        WHERE
            name ILIKE $1
            OR location ILIKE $1
            OR package ILIKE $1
        `,
        [`%${keyword}%`]
    );

    return result.rows;
};

/* ==========================================
   Job Posting Model
========================================== */

const SQL_JOB_STATUS_CASE = "jp.status";

const JOB_POSTING_SELECT = `
    SELECT
        jp.id,
        jp.company_id,
        c.name AS company,
        jp.role,
        COALESCE(dept.department_names, jp.department) AS department,
        COALESCE(dept.department_ids, ARRAY[]::INTEGER[]) AS department_ids,
        COALESCE(dept.departments, '[]'::json) AS departments,
        jp.location,
        jp.package,
        jp.cgpa_limit AS cgpa,
        jp.batch,
        jp.application_deadline AS deadline,
        jp.job_description AS "jobDescription",
        jp.hiring_process AS "hiringProcess",
        jp.status,
        jp.created_at
    FROM job_postings jp
    LEFT JOIN companies c ON jp.company_id = c.id
    LEFT JOIN LATERAL (
        SELECT
            ARRAY_AGG(d.id ORDER BY d.name) AS department_ids,
            STRING_AGG(d.name, ', ' ORDER BY d.name) AS department_names,
            JSON_AGG(
                JSON_BUILD_OBJECT('id', d.id, 'name', d.name, 'code', d.code)
                ORDER BY d.name
            ) AS departments
        FROM job_posting_departments jpd
        JOIN departments d ON d.id = jpd.department_id
        WHERE jpd.job_posting_id = jp.id
    ) dept ON TRUE
`;

const getAllJobPostings = async () => {

    const result = await pool.query(`${JOB_POSTING_SELECT} ORDER BY jp.id DESC`);
    return result.rows;
};

const getJobPostingById = async (id, queryRunner = pool) => {
    const result = await queryRunner.query(
        `${JOB_POSTING_SELECT} WHERE jp.id = $1`,
        [id]
    );

    return result.rows[0];
};

const createJobPosting = async (job) => {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const inserted = await client.query(
            `INSERT INTO job_postings
                (company_id, title, role, location, package, cgpa_limit, batch,
                 application_deadline, job_description, hiring_process, status)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
            RETURNING id`,
            [
                job.company_id,
                job.role,
                job.role,
                job.location,
                job.package,
                job.cgpa_limit,
                job.batch,
                job.application_deadline,
                job.job_description,
                job.hiring_process,
                job.status || "Open",
            ]
        );
        const jobId = inserted.rows[0].id;
        await replaceJobPostingDepartments(client, jobId, job.department_ids);
        const created = await getJobPostingById(jobId, client);
        await client.query("COMMIT");
        return created;
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

const replaceJobPostingDepartments = async (client, jobId, departmentIds) => {
    const ids = [...new Set((departmentIds || []).map(Number))];
    if (ids.length === 0 || ids.some((id) => !Number.isInteger(id) || id <= 0)) {
        const error = new Error("At least one valid department is required");
        error.statusCode = 400;
        throw error;
    }

    const existing = await client.query(
        "SELECT COUNT(*)::int AS count FROM departments WHERE id = ANY($1::INTEGER[])",
        [ids]
    );
    if (existing.rows[0].count !== ids.length) {
        const error = new Error("One or more selected departments do not exist");
        error.statusCode = 400;
        throw error;
    }

    await client.query(
        "DELETE FROM job_posting_departments WHERE job_posting_id = $1",
        [jobId]
    );
    await client.query(
        `INSERT INTO job_posting_departments (job_posting_id, department_id)
         SELECT $1, selected.department_id
         FROM UNNEST($2::INTEGER[]) AS selected(department_id)`,
        [jobId, ids]
    );
};
const updateJobPosting = async (id, job) => {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const updated = await client.query(
            `UPDATE job_postings
             SET company_id = $1,
                 title = $2,
                 role = $3,
                 location = $4,
                 package = $5,
                 cgpa_limit = $6,
                 batch = $7,
                 application_deadline = $8,
                 job_description = $9,
                 hiring_process = $10,
                 status = COALESCE($11, status),
                 updated_at = NOW()
             WHERE id = $12
             RETURNING id`,
            [
                job.company_id,
                job.role,
                job.role,
                job.location,
                job.package,
                job.cgpa_limit,
                job.batch,
                job.application_deadline,
                job.job_description,
                job.hiring_process,
                job.status || null,
                id,
            ]
        );
        if (!updated.rows[0]) {
            const error = new Error("Job posting not found");
            error.statusCode = 404;
            throw error;
        }

        await replaceJobPostingDepartments(client, id, job.department_ids);
        const result = await getJobPostingById(id, client);
        await client.query("COMMIT");
        return result;
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

const deleteJobPosting = async (id) => {
    const result = await pool.query(
        "DELETE FROM job_postings WHERE id = $1 RETURNING id",
        [id]
    );
    if (!result.rows[0]) {
        const error = new Error("Job posting not found");
        error.statusCode = 404;
        throw error;
    }
    return true;
};

const getOpenJobs = async () => {

    const result = await pool.query(`
        SELECT *
        FROM job_postings
        WHERE status = 'Open'
        ORDER BY id DESC
    `);

    return result.rows;
};

const getClosedJobs = async () => {

    const result = await pool.query(`
        SELECT *
        FROM job_postings
        WHERE status = 'Closed'
        ORDER BY id DESC
    `);

    return result.rows;
};

const updateJobStatus = async (id, status) => {
    const result = await pool.query(
        `
        UPDATE job_postings
        SET status = $1, updated_at = NOW()
        WHERE id = $2
        RETURNING id
        `,
        [status, id]
    );

    return result.rows[0];
};

/* ==========================================
   Eligibility Model
========================================== */

const getEligibility = async (jobId) => {

    const result = await pool.query(
        `
        SELECT *
        FROM job_eligibility
        WHERE job_id = $1
        `,
        [jobId]
    );

    return result.rows[0];
};

const createEligibility = async (data) => {

    const result = await pool.query(
        `
        INSERT INTO job_eligibility
        (
            job_id,
            qualification,
            min_percentage,
            max_backlogs,
            allowed_batch_year,
            gender_preference
        )
        VALUES
        (
            $1,$2,$3,$4,$5,$6
        )
        RETURNING *
        `,
        [
            data.job_id,
            data.qualification,
            data.min_percentage,
            data.max_backlogs,
            data.allowed_batch_year,
            data.gender_preference,
        ]
    );

    return result.rows[0];
};

const updateEligibility = async (jobId, data) => {

    const result = await pool.query(
        `
        UPDATE job_eligibility
        SET
            qualification = $1,
            min_percentage = $2,
            max_backlogs = $3,
            allowed_batch_year = $4,
            gender_preference = $5
        WHERE job_id = $6
        RETURNING *
        `,
        [
            data.qualification,
            data.min_percentage,
            data.max_backlogs,
            data.allowed_batch_year,
            data.gender_preference,
            jobId,
        ]
    );

    return result.rows[0];
};

const deleteEligibility = async (jobId) => {

    await pool.query(
        `
        DELETE FROM job_eligibility
        WHERE job_id = $1
        `,
        [jobId]
    );

    return true;
};
export {

    // Company
    getAllCompanies,
    getCompanyById,
    getCompanyByName,
    createCompany,
    updateCompany,
    deleteCompany,
    searchCompanies,

    // Job Posting
    getAllJobPostings,
    getJobPostingById,
    createJobPosting,
    updateJobPosting,
    updateJobStatus,
    deleteJobPosting,
    getOpenJobs,
    getClosedJobs,
    SQL_JOB_STATUS_CASE,

    // Eligibility
    getEligibility,
    createEligibility,
    updateEligibility,
    deleteEligibility,
};
