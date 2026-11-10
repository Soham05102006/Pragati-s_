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

const SQL_JOB_STATUS_CASE = `
CASE 
    WHEN jp.application_deadline < CURRENT_DATE AND jp.status = 'Open' 
    THEN 'Closed' 
    ELSE jp.status 
END`;

const getAllJobPostings = async () => {

    const result = await pool.query(
        `
        SELECT
            jp.id,
            jp.company_id,

            c.name AS company,

            jp.role,
            jp.department,
            jp.location,
            jp.package,

            jp.cgpa_limit AS cgpa,

            jp.batch,

            jp.application_deadline AS deadline,

            jp.job_description AS "jobDescription",

            jp.hiring_process AS "hiringProcess",

            CASE 
                WHEN jp.application_deadline < CURRENT_DATE AND jp.status = 'Open' 
                THEN 'Closed' 
                ELSE jp.status 
            END AS status,

            jp.created_at

        FROM job_postings jp

        LEFT JOIN companies c
        ON jp.company_id = c.id

        ORDER BY jp.id DESC
        `
    );


    return result.rows;
};

const getJobPostingById = async (id) => {
    const result = await pool.query(
        `
        SELECT
            jp.id,
            jp.company_id,
            c.name AS company,
            jp.role,
            jp.department,
            jp.location,
            jp.package,
            jp.cgpa_limit AS cgpa,
            jp.batch,
            jp.application_deadline AS deadline,
            jp.job_description AS "jobDescription",
            jp.hiring_process AS "hiringProcess",
            CASE 
                WHEN jp.application_deadline < CURRENT_DATE AND jp.status = 'Open' 
                THEN 'Closed' 
                ELSE jp.status 
            END AS status,
            jp.created_at
        FROM job_postings jp
        LEFT JOIN companies c ON jp.company_id = c.id
        WHERE jp.id = $1
        `,
        [id]
    );

    return result.rows[0];
};

const createJobPosting = async (job) => {

    const result = await pool.query(
        `
        INSERT INTO job_postings
        (
            company_id,
            title,
            role,
            department,
            location,
            package,
            cgpa_limit,
            batch,
            application_deadline,
            job_description,
            hiring_process,
            status
        )
        VALUES
        (
            $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12
        )
        RETURNING *
        `,
        [
            job.company_id,
            job.role,          // mirror role → title to satisfy NOT NULL
            job.role,
            job.department,
            job.location,
            job.package,
            job.cgpa_limit,
            job.batch,
            job.application_deadline,
            job.job_description,
            job.hiring_process,
            job.status || "Open"
        ]
    );

    return result.rows[0];
};
const updateJobPosting = async (id, job) => {

    console.log("MODEL RECEIVED UPDATE JOB:", job);
    console.log("MODEL UPDATE ARRAY:", [
        job.company_id,
        job.role,
        job.department,
        job.location,
        job.package,
        job.cgpa_limit,
        job.batch,
        job.application_deadline,
        job.job_description,
        job.hiring_process,
        job.status || "Open",
        id
    ]);

    await pool.query(
        `
        UPDATE job_postings
        SET
            company_id = COALESCE($1, company_id),
            role = COALESCE($2, role),
            department = COALESCE($3, department),
            location = COALESCE($4, location),
            package = COALESCE($5, package),
            cgpa_limit = COALESCE($6, cgpa_limit),
            batch = COALESCE($7, batch),
            application_deadline = COALESCE($8, application_deadline),
            job_description = COALESCE($9, job_description),
            hiring_process = COALESCE($10, hiring_process),
            status = COALESCE($11, status),
            updated_at = NOW()

        WHERE id = $12
        `,
        [
            job.company_id || null,
            job.role || null,
            job.department || null,
            job.location || null,
            job.package || null,
            job.cgpa_limit != null ? Number(job.cgpa_limit) : null,
            job.batch || null,
            job.application_deadline || null,
            job.job_description || null,
            job.hiring_process || null,
            job.status || null,
            id
        ]
    );


    const result = await pool.query(
        `
        SELECT
            jp.id,
            jp.company_id,
            c.name AS company,

            jp.role,
            jp.department,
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

        LEFT JOIN companies c
        ON jp.company_id = c.id

        WHERE jp.id = $1
        `,
        [id]
    );


    return result.rows[0];
};

const deleteJobPosting = async (id) => {

    await pool.query(
        `
        DELETE FROM job_postings
        WHERE id=$1
        `,
        [id]
    );

    return true;
};

const getOpenJobs = async () => {

    const result = await pool.query(`
        SELECT *
        FROM job_postings
        WHERE status = 'Open'
          AND (application_deadline IS NULL OR application_deadline >= CURRENT_DATE)
        ORDER BY id DESC
    `);

    return result.rows;
};

const getClosedJobs = async () => {

    const result = await pool.query(`
        SELECT *
        FROM job_postings
        WHERE status = 'Closed'
           OR (status = 'Open' AND application_deadline < CURRENT_DATE)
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
        RETURNING *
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
