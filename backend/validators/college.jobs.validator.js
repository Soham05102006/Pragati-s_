/* ===========================
   Common Validators
=========================== */

const validateRequestBody = (req, res, next) => {

    if (
        !req.body ||
        Object.keys(req.body).length === 0
    ) {
        return res.status(400).json({
            message: "Request body cannot be empty",
        });
    }

    next();
};

const sanitizeInput = (req, res, next) => {

    Object.keys(req.body).forEach((key) => {

        if (typeof req.body[key] === "string") {
            req.body[key] = req.body[key].trim();
        }

    });

    next();
};

/* ===========================
   Jobs Validators
=========================== */

const validateJobId = (req, res, next) => {

    const { id } = req.params;

    if (!id || isNaN(id)) {
        return res.status(400).json({
            message: "Invalid Job ID",
        });
    }

    next();
};

const validateCompany = (req, res, next) => {
    const { name, email, location } = req.body;
    const pkg = req.body.package;

    if (!name || typeof name !== 'string' || !name.trim()) {
        return res.status(400).json({
            success: false,
            message: "Company name is required",
        });
    }

    if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        return res.status(400).json({
            success: false,
            message: "A valid company email address is required",
        });
    }

    if (!location || typeof location !== 'string' || !location.trim()) {
        return res.status(400).json({
            success: false,
            message: "Company location is required",
        });
    }

    next();
};

const validateCreateJob = (req, res, next) => {

    const {
        company_id,
        title,
        deadline,
    } = req.body;

    if (!company_id) {
        return res.status(400).json({
            message: "Company ID is required",
        });
    }

    if (!title || title.trim() === "") {
        return res.status(400).json({
            message: "Job title is required",
        });
    }

    if (!deadline) {
        return res.status(400).json({
            message: "Deadline is required",
        });
    }

    next();
};

/* ===========================
   Job Posting Validators
=========================== */

const validateJobPosting = (req, res, next) => {
    const role = req.body.role ?? req.body.job_title ?? req.body.jobTitle;
    const company = req.body.company;
    const company_id = req.body.company_id;
    const department_ids = req.body.department_ids;
    const department = req.body.department;
    const status = req.body.status;
    const location = req.body.location;
    const pkg = req.body.package;

    const cgpaRaw = req.body.cgpa_limit ?? req.body.cgpa;
    const deadline = req.body.application_deadline ?? req.body.deadline;
    const jobDescription = req.body.job_description ?? req.body.jobDescription;
    const hiringProcess = req.body.hiring_process ?? req.body.hiringProcess;

    if (status !== undefined && !["Open", "Closed"].includes(status)) {
        return res.status(400).json({
            message: "Status must be Open or Closed"
        });
    }

    if (!role) {
        return res.status(400).json({
            message: "Job role is required"
        });
    }

    if (!company && !company_id) {
        return res.status(400).json({
            message: "Company is required"
        });
    }

    if (
        (!Array.isArray(department_ids) || department_ids.length === 0) &&
        !department
    ) {
        return res.status(400).json({
            message: "At least one department is required"
        });
    }

    if (department_ids !== undefined && (
        !Array.isArray(department_ids) ||
        department_ids.some(id => !Number.isInteger(Number(id)) || Number(id) <= 0)
    )) {
        return res.status(400).json({
            message: "Department IDs must be an array of positive integers"
        });
    }

    if (!location) {
        return res.status(400).json({
            message: "Location is required"
        });
    }

    if (!pkg) {
        return res.status(400).json({
            message: "Package is required"
        });
    }

    const packageRegex = /^(\d+(\.\d+)?)\s*(LPA)?$/i;

    if (!packageRegex.test(pkg)) {
        return res.status(400).json({
            message: "Package format should be like 10 LPA"
        });
    }

    if (cgpaRaw === undefined || cgpaRaw === null || cgpaRaw === "") {
        return res.status(400).json({
            message: "Valid CGPA is required"
        });
    }

    const cgpaValue = Number(cgpaRaw);

    if (!Number.isFinite(cgpaValue) || cgpaValue < 0 || cgpaValue > 10) {
        return res.status(400).json({
            message: "CGPA must be between 0 and 10"
        });
    }

    if (!req.body.batch) {
        return res.status(400).json({
            message: "Batch is required"
        });
    }

    if (!deadline) {
        return res.status(400).json({
            message: "Deadline is required"
        });
    }

    if (!jobDescription) {
        return res.status(400).json({
            message: "Job Description is required"
        });
    }

    if (jobDescription.length < 10) {
        return res.status(400).json({
            message: "Job Description must contain minimum 10 characters"
        });
    }

    if (!hiringProcess) {
        return res.status(400).json({
            message: "Hiring Process is required"
        });
    }

    next();
};

const validateUpdateJobPosting = (req, res, next) => {
    const role = req.body.job_title ?? req.body.jobTitle ?? req.body.role;
    const department_ids = req.body.department_ids;
    const department = req.body.department;
    const status = req.body.status;
    const location = req.body.location;
    const pkg = req.body.package;
    const cgpa_limit = req.body.cgpa_limit ?? req.body.cgpa;
    const batch = req.body.batch;
    const application_deadline = req.body.application_deadline ?? req.body.deadline;
    const job_description = req.body.job_description ?? req.body.jobDescription;
    const hiring_process = req.body.hiring_process ?? req.body.hiringProcess;

    if (status !== undefined && !["Open", "Closed"].includes(status))
        return res.status(400).json({
            message: "Status must be Open or Closed"
        });

    if (!role)
        return res.status(400).json({
            message:"Job role is required"
        });


    if (
        department_ids !== undefined &&
        (!Array.isArray(department_ids) ||
         department_ids.some((id) => !Number.isInteger(Number(id)) || Number(id) <= 0))
    )
        return res.status(400).json({
            message: "Department IDs must be an array of positive integers"
        });

    if (
        department_ids !== undefined
            ? department_ids.length === 0
            : !department
    )
        return res.status(400).json({
            message:"At least one department is required"
        });


    if (!location)
        return res.status(400).json({
            message:"Location is required"
        });


    if (!pkg)
        return res.status(400).json({
            message:"Package is required"
        });


    if (cgpa_limit === undefined)
        return res.status(400).json({
            message:"CGPA is required"
        });


    if (!batch)
        return res.status(400).json({
            message:"Batch is required"
        });


    if (!application_deadline)
        return res.status(400).json({
            message:"Deadline is required"
        });


    if (!job_description)
        return res.status(400).json({
            message:"Job Description is required"
        });


    if (!hiring_process)
        return res.status(400).json({
            message:"Hiring Process is required"
        });


    next();
};
/* ===========================
   Eligibility Validators
=========================== */

const validateEligibility = (req, res, next) => {

    const {
        job_id,
        qualification,
        min_percentage,
        max_backlogs,
        allowed_batch_year,
        gender_preference,
    } = req.body;

    if (!job_id || isNaN(job_id)) {
        return res.status(400).json({
            message: "Valid Job ID is required",
        });
    }

    if (!qualification || qualification.trim() === "") {
        return res.status(400).json({
            message: "Qualification is required",
        });
    }

    if (
        min_percentage === undefined ||
        isNaN(min_percentage)
    ) {
        return res.status(400).json({
            message: "Valid minimum percentage is required",
        });
    }

    if (min_percentage < 0 || min_percentage > 100) {
        return res.status(400).json({
            message: "Percentage must be between 0 and 100",
        });
    }

    if (
        max_backlogs !== undefined &&
        isNaN(max_backlogs)
    ) {
        return res.status(400).json({
            message: "Maximum backlogs must be numeric",
        });
    }

    if (
        allowed_batch_year &&
        isNaN(allowed_batch_year)
    ) {
        return res.status(400).json({
            message: "Invalid batch year",
        });
    }

    if (
        gender_preference &&
        !["Male", "Female", "Any"].includes(gender_preference)
    ) {
        return res.status(400).json({
            message: "Invalid gender preference",
        });
    }

    next();
};

export {
    validateRequestBody,
    sanitizeInput,

    validateJobId,
    validateCompany,
    validateCreateJob,

    validateJobPosting,
    validateUpdateJobPosting,

    validateEligibility,
};

