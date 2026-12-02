import * as service from '../services/college.jobs.service.js';
import { resolveVerifiedCompany } from '../utils/placementDriveOwnership.js';

const forbiddenError = (message) => {
    const err = new Error(message);
    err.statusCode = 403;
    return err;
};

const resolveCompanyScope = async (req) => {
    if (req.user?.role !== 'company') return null;
    const company = await resolveVerifiedCompany(req.user);
    if (!company) {
        throw forbiddenError('Forbidden: Verified company profile required');
    }
    return company;
};

const assertPostingCompanyAccess = async (req, postingId) => {
    const company = await resolveCompanyScope(req);
    const existingJob = await service.getJobPosting(postingId);
    if (!existingJob) {
        const err = new Error('Job posting not found');
        err.statusCode = 404;
        throw err;
    }
    if (company && Number(existingJob.company_id) !== Number(company.id)) {
        throw forbiddenError('Forbidden: Job posting belongs to another company');
    }
    return { company, existingJob };
};

/* ===========================
   Company
=========================== */

const getCompanies = async (req, res) => {
    try {
        const company = await resolveCompanyScope(req);
        const companies = await service.getCompanies();
        const filtered = company
            ? companies.filter((item) => Number(item.id) === Number(company.id))
            : companies;

        res.status(200).json({
            success: true,
            total: filtered.length,
            data: filtered,
        });
    } catch (err) {
        res.status(err.statusCode || 500).json({
            success: false,
            message: err.message,
        });
    }
};

const getCompanyById = async (req, res) => {
    try {
        const companyScope = await resolveCompanyScope(req);
        if (companyScope && Number(req.params.id) !== Number(companyScope.id)) {
            return res.status(403).json({
                success: false,
                message: 'Forbidden: Cannot access another company record',
            });
        }

        const company = await service.getCompany(req.params.id);

        if (!company) {
            return res.status(404).json({
                success: false,
                message: "Company not found",
            });
        }

        res.status(200).json({
            success: true,
            data: company,
        });
    } catch (err) {
        res.status(err.statusCode || 500).json({
            success: false,
            message: err.message,
        });
    }
};

const createCompany = async (req, res) => {
    try {
        const { name, email, location } = req.body;
        if (!email || !email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
            return res.status(400).json({
                success: false,
                message: "A valid company email address is required",
            });
        }

        const company = await service.addCompany(req.body);

        console.log("Inserted Company:", company);

        res.status(201).json({
            success: true,
            message: "Company created successfully",
            data: company,
        });

    } catch (err) {

        console.error("Create Company Error:", err);

        res.status(500).json({
            success:false,
            message:err.message
        });
    }
};

const updateCompany = async (req, res) => {
    try {
        const companyScope = await resolveCompanyScope(req);
        if (companyScope && Number(req.params.id) !== Number(companyScope.id)) {
            return res.status(403).json({
                success: false,
                message: 'Forbidden: Cannot modify another company record',
            });
        }

        const company = await service.editCompany(
            req.params.id,
            req.body
        );

        res.status(200).json({
            success: true,
            message: "Company updated successfully",
            data: company,
        });
    } catch (err) {
        res.status(err.statusCode || 500).json({
            success: false,
            message: err.message,
        });
    }
};

const deleteCompany = async (req, res) => {
    try {
        const companyScope = await resolveCompanyScope(req);
        if (companyScope && Number(req.params.id) !== Number(companyScope.id)) {
            return res.status(403).json({
                success: false,
                message: 'Forbidden: Cannot delete another company record',
            });
        }

        await service.removeCompany(req.params.id);

        res.status(200).json({
            success: true,
            message: "Company deleted successfully",
        });
    } catch (err) {
        res.status(err.statusCode || 500).json({
            success: false,
            message: err.message,
        });
    }
};


/* ===========================
   Jobs
=========================== */

const getAllJobs = async (req, res) => {
    try {
        const companyScope = await resolveCompanyScope(req);
        const jobs = await service.getAllJobs();
        const filtered = companyScope
            ? jobs.filter((job) => Number(job.companyId) === Number(companyScope.id))
            : jobs;

        res.status(200).json({
            jobs: filtered,
            total: filtered.length,
        });
    } catch (err) {
        res.status(err.statusCode || 500).json({
            error: err.message,
        });
    }
};

const getJobById = async (req, res) => {
    try {
        const companyScope = await resolveCompanyScope(req);
        const job = await service.getJobById(req.params.id);

        if (!job) {
            return res.status(404).json({
                message: "Job not found",
            });
        }

        if (companyScope && Number(job.companyId) !== Number(companyScope.id)) {
            return res.status(403).json({
                message: "Forbidden: Job belongs to another company",
            });
        }

        res.status(200).json(job);
    } catch (err) {
        res.status(err.statusCode || 500).json({
            error: err.message,
        });
    }
};

const createJob = async (req, res) => {
    try {
        const companyScope = await resolveCompanyScope(req);
        const payload = { ...req.body };
        if (companyScope) {
            if (payload.company_id && Number(payload.company_id) !== Number(companyScope.id)) {
                return res.status(403).json({
                    error: "Forbidden: Cannot create a job for another company",
                });
            }
            payload.company_id = companyScope.id;
        }
        const jobId = await service.createJob(payload);

        res.status(201).json({
            message: "Job Created Successfully",
            jobId,
        });
    } catch (err) {
        res.status(err.statusCode || 500).json({
            error: err.message,
        });
    }
};

/* ===========================
   Job Postings
=========================== */

const getJobPostings = async (req, res) => {
    try {
        const companyScope = await resolveCompanyScope(req);
        const jobs = await service.getJobPostings();
        const filtered = companyScope
            ? jobs.filter((job) => Number(job.company_id) === Number(companyScope.id))
            : jobs;

        res.status(200).json({
            success: true,
            total: filtered.length,
            data: filtered,
        });
    } catch (err) {
        res.status(err.statusCode || 500).json({
            success: false,
            message: err.message,
        });
    }
};

const getJobPostingById = async (req, res) => {
    try {
        const { existingJob: job } = await assertPostingCompanyAccess(req, req.params.id);

        res.status(200).json({
            success: true,
            data: job,
        });
    } catch (err) {
        res.status(err.statusCode || 500).json({
            success: false,
            message: err.message,
        });
    }
};

const createJobPosting = async (req, res) => {
    try {
        const companyScope = await resolveCompanyScope(req);
        const payload = { ...req.body };
        if (companyScope) {
            if (payload.company_id && Number(payload.company_id) !== Number(companyScope.id)) {
                return res.status(403).json({
                    success: false,
                    message: "Forbidden: Cannot create job posting for another company",
                });
            }
            payload.company_id = companyScope.id;
            payload.company = companyScope.name;
        }
        const job = await service.addJobPosting(payload);

        res.status(201).json({
            success: true,
            message: "Job created successfully",
            data: job,
        });

    } catch (err) {
        res.status(err.statusCode || 500).json({
            success: false,
            message: err.message,
        });
    }
};

const updateJobPosting = async (req, res) => {

    try {
        const { company: companyScope, existingJob } = await assertPostingCompanyAccess(req, req.params.id);
        if (
            companyScope &&
            req.body.company_id !== undefined &&
            Number(req.body.company_id) !== Number(companyScope.id)
        ) {
            return res.status(403).json({
                success: false,
                message: "Forbidden: Cannot reassign job posting to another company",
            });
        }

        const updatedJob = {

            company_id:
                companyScope ? companyScope.id : (req.body.company_id ?? existingJob.company_id),

            company:
                companyScope ? companyScope.name : (req.body.company ?? existingJob.company),

            role:
                req.body.role ?? existingJob.role,


            department_ids:
                req.body.department_ids ?? existingJob.department_ids,

            department:
                req.body.department,


            location:
                req.body.location ?? existingJob.location,


            package:
                req.body.package ?? existingJob.package,


            cgpa_limit:
                Number(
                    req.body.cgpa_limit ??
                    req.body.cgpa ??
                    existingJob.cgpa_limit ??
                    existingJob.cgpa
                ),


            batch:
                req.body.batch ?? existingJob.batch,


            application_deadline:
                req.body.application_deadline ??
                req.body.deadline ??
                existingJob.application_deadline ??
                existingJob.deadline,


            job_description:
                req.body.job_description ??
                req.body.jobDescription ??
                existingJob.job_description ??
                existingJob.jobDescription,


            hiring_process:
                req.body.hiring_process ??
                req.body.hiringProcess ??
                existingJob.hiring_process ??
                existingJob.hiringProcess,


            status:
                req.body.status ?? existingJob.status
        };


        const job =
            await service.editJobPosting(
                req.params.id,
                updatedJob
            );


        if (!job) {
            return res.status(404).json({
                success: false,
                message: "Job posting not found",
            });
        }

        res.status(200).json({
            success:true,
            message:"Job updated successfully",
            data:job
        });
    } catch(err){
        console.error("Update job posting failed:", {
            jobPostingId: req.params.id,
            code: err.code,
            message: err.message,
            detail: err.detail,
        });
        res.status(err.statusCode || 500).json({
            success:false,
            message:err.message
        });

    }
};
const deleteJobPosting = async (req, res) => {
    try {
        await assertPostingCompanyAccess(req, req.params.id);
        await service.removeJobPosting(req.params.id);

        res.status(200).json({
            success: true,
            message: "Job deleted successfully",
        });
    } catch (err) {
        res.status(err.statusCode || 500).json({
            success: false,
            message: err.message,
        });
    }
};

const publishJobPosting = async (req, res) => {
    try {
        await assertPostingCompanyAccess(req, req.params.id);
        const job = await service.publishJobPosting(req.params.id);

        if (!job) {
            return res.status(404).json({
                success: false,
                message: "Job posting not found",
            });
        }

        res.status(200).json({
            success: true,
            message: "Job published successfully",
            data: job,
        });
    } catch (err) {
        res.status(err.statusCode || 500).json({
            success: false,
            message: err.message,
        });
    }
};

const closeJobPosting = async (req, res) => {
    try {
        await assertPostingCompanyAccess(req, req.params.id);
        const job = await service.closeJobPosting(req.params.id);

        if (!job) {
            return res.status(404).json({
                success: false,
                message: "Job posting not found",
            });
        }

        res.status(200).json({
            success: true,
            message: "Job closed successfully",
            data: job,
        });
    } catch (err) {
        res.status(err.statusCode || 500).json({
            success: false,
            message: err.message,
        });
    }
};

/* ===========================
   Eligibility
=========================== */

const getEligibility = async (req, res) => {
    try {
        await assertPostingCompanyAccess(req, req.params.id);
        const eligibility = await service.getEligibility(req.params.id);

        res.status(200).json({
            success: true,
            data: eligibility,
        });
    } catch (err) {
        res.status(err.statusCode || 500).json({
            success: false,
            message: err.message,
        });
    }
};

const createEligibility = async (req, res) => {
    try {
        await assertPostingCompanyAccess(req, req.params.id);
        const eligibility = await service.addEligibility(req.body);

        res.status(201).json({
            success: true,
            message: "Eligibility created successfully",
            data: eligibility,
        });
    } catch (err) {
        res.status(err.statusCode || 500).json({
            success: false,
            message: err.message,
        });
    }
};

const updateEligibility = async (req, res) => {
    try {
        await assertPostingCompanyAccess(req, req.params.id);
        const eligibility = await service.updateEligibility(
            req.params.id,
            req.body
        );

        res.status(200).json({
            success: true,
            message: "Eligibility updated successfully",
            data: eligibility,
        });
    } catch (err) {
        res.status(err.statusCode || 500).json({
            success: false,
            message: err.message,
        });
    }
};

const deleteEligibility = async (req, res) => {
    try {
        await assertPostingCompanyAccess(req, req.params.id);
        await service.removeEligibility(req.params.id);

        res.status(200).json({
            success: true,
            message: "Eligibility deleted successfully",
        });
    } catch (err) {
        res.status(err.statusCode || 500).json({
            success: false,
            message: err.message,
        });
    }
};

// ===============================
// Hiring Rounds
// ===============================
export const createRound = async (req, res) => {

    try {

        const { id } = req.params;
        await assertPostingCompanyAccess(req, id);

        const {
            round_name,
            round_order,
            description
        } = req.body;


        const round = await service.createRound(
            id,
            round_name,
            round_order,
            description
        );


        res.status(201).json({
            success: true,
            message: "Hiring round created successfully",
            data: round
        });


    } catch(error) {

        console.error("Create Round Error:", error);

        res.status(error.statusCode || 500).json({
            success:false,
            message: error.statusCode ? error.message : "Failed to create hiring round"
        });

    }
};
export const getRounds = async (req, res) => {

    try {

        const { id } = req.params;
        await assertPostingCompanyAccess(req, id);

        const rounds = await service.getRounds(id);

        res.status(200).json({
            success: true,
            data: rounds
        });


    } catch(error) {

        console.error("Get Rounds Error:", error);

        res.status(error.statusCode || 500).json({
            success:false,
            message: error.statusCode ? error.message : "Failed to fetch hiring rounds"
        });

    }
};
export const updateRound = async (req, res) => {

    try {

        const { id, roundId } = req.params;
        await assertPostingCompanyAccess(req, id);

        const {
            round_name,
            round_order,
            description
        } = req.body;


        const round = await service.updateRound(
            roundId,
            round_name,
            round_order,
            description
        );


        res.status(200).json({
            success: true,
            message: "Hiring round updated successfully",
            data: round
        });


    } catch(error) {

        console.error("Update Round Error:", error);

        res.status(error.statusCode || 500).json({
            success:false,
            message: error.statusCode ? error.message : "Failed to update hiring round"
        });

    }
};
export const deleteRound = async (req, res) => {

    try {

        const { id, roundId } = req.params;
        await assertPostingCompanyAccess(req, id);

        await service.deleteRound(roundId);


        res.status(200).json({
            success: true,
            message: "Hiring round deleted successfully"
        });


    } catch(error) {

        console.error("Delete Round Error:", error);

        res.status(error.statusCode || 500).json({
            success:false,
            message: error.statusCode ? error.message : "Failed to delete hiring round"
        });

    }
};


export {

    // Company
    getCompanies,
    getCompanyById,
    createCompany,
    updateCompany,
    deleteCompany,

    // Jobs
    getAllJobs,
    getJobById,
    createJob,

    // Job Posting
    getJobPostings,
    getJobPostingById,
    createJobPosting,
    updateJobPosting,
    deleteJobPosting,
    publishJobPosting,
    closeJobPosting,

    // Eligibility
    getEligibility,
    createEligibility,
    updateEligibility,
    deleteEligibility,
};
