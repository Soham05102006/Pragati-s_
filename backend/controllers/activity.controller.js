import { pool } from "../config/db.js";
import { autoIssueCertificatesForStudent } from "../services/certificate.service.js";

const isPositiveInteger = (val) => {
    if (val === undefined || val === null || val === "" || typeof val === "boolean") {
        return false;
    }
    const num = Number(val);
    return Number.isInteger(num) && num > 0;
};

/*
POST /api/activity/assessments
Create a new assessment
*/
export const createAssessment = async (req, res) => {
    try {
        const {
            title,
            type,
            activity_type,
            difficulty,
            time_limit_minutes,
            total_marks,
            status,
            description,
            activity_instructions,
            due_at,
            available_from,
            assign_to,
            activity_tags,
            enable_discussion,
            allow_file_submissions,
            add_to_calendar
        } = req.body || {};

        if (!title || typeof title !== "string" || !title.trim()) {
            return res.status(400).json({
                success: false,
                message: "Valid title is required"
            });
        }

        const activityTypes = ["assignment", "quiz", "case_study", "coding"];
        if (activity_type !== undefined && !activityTypes.includes(activity_type)) {
            return res.status(400).json({
                success: false,
                message: "Invalid activity_type"
            });
        }

        const assessmentType = activity_type
            ? ({
                assignment: "Technical",
                quiz: "MCQ",
                case_study: "Design",
                coding: "Coding"
            })[activity_type]
            : type;
        if (!assessmentType || typeof assessmentType !== "string" || !assessmentType.trim()) {
            return res.status(400).json({
                success: false,
                message: "Valid type is required"
            });
        }

        const parsedDueAt = due_at ? new Date(due_at) : null;
        const parsedAvailableFrom = available_from ? new Date(available_from) : null;
        if (
            (due_at && Number.isNaN(parsedDueAt.getTime())) ||
            (available_from && Number.isNaN(parsedAvailableFrom.getTime()))
        ) {
            return res.status(400).json({
                success: false,
                message: "Activity dates must be valid"
            });
        }
        if (activity_tags !== undefined && (!Array.isArray(activity_tags) || activity_tags.some((tag) => typeof tag !== "string"))) {
            return res.status(400).json({
                success: false,
                message: "activity_tags must be an array of strings"
            });
        }
        const normalizedStatus = status === "published" || status === "pending"
            ? "active"
            : status || "draft";
        if (!["draft", "active"].includes(normalizedStatus)) {
            return res.status(400).json({
                success: false,
                message: "Activity status must be draft or published"
            });
        }

        // Derive created_by exclusively from verified authenticated user.
        // Never fall back to client-supplied req.body.created_by.
        const authUserId = Number(req.user?.id ?? req.user?.uid);
        if (!Number.isInteger(authUserId) || authUserId <= 0) {
            return res.status(403).json({
                success: false,
                message: "Forbidden: Canonical creator identity could not be verified"
            });
        }
        const creatorId = authUserId;

        let parsedTimeLimit = 30;
        if (time_limit_minutes !== undefined) {
            if (!isPositiveInteger(time_limit_minutes)) {
                return res.status(400).json({
                    success: false,
                    message: "time_limit_minutes must be a positive integer"
                });
            }
            parsedTimeLimit = Number(time_limit_minutes);
        }

        let parsedTotalMarks = 100;
        if (total_marks !== undefined) {
            if (!isPositiveInteger(total_marks)) {
                return res.status(400).json({
                    success: false,
                    message: "total_marks must be a positive integer"
                });
            }
            parsedTotalMarks = Number(total_marks);
        }

        const result = await pool.query(
            `
            INSERT INTO assessments (
                title,
                type,
                activity_type,
                difficulty,
                time_limit_minutes,
                total_marks,
                status,
                created_by,
                description,
                activity_instructions,
                due_at,
                available_from,
                assign_to,
                activity_tags,
                enable_discussion,
                allow_file_submissions,
                add_to_calendar
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
            RETURNING *;
            `,
            [
                title.trim(),
                assessmentType.trim(),
                activity_type || null,
                difficulty || "Easy",
                parsedTimeLimit,
                parsedTotalMarks,
                normalizedStatus,
                creatorId,
                description || null,
                activity_instructions || null,
                parsedDueAt,
                parsedAvailableFrom,
                assign_to || null,
                activity_tags || [],
                enable_discussion ?? true,
                allow_file_submissions ?? true,
                add_to_calendar ?? false
            ]
        );

        res.status(201).json({
            success: true,
            assessment: result.rows[0]
        });

    } catch (error) {
        console.error("Create Assessment Error:", error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

/*
GET /api/activity/assessments
Fetch assessments with role-based and ownership visibility controls
*/
export const getAssessments = async (req, res) => {
    try {
        const userRole = req.user?.role;
        const userId = Number(req.user?.id ?? req.user?.uid);

        let queryText = "";
        let queryParams = [];

        if (userRole === "admin") {
            // Admins have global oversight across all statuses and creators
            queryText = `
                SELECT *
                FROM assessments
                ORDER BY created_at DESC;
            `;
        } else if (userRole === "mentor" || userRole === "company") {
            // Mentors and companies can view active published assessments (excluding archived) plus their own created assessments (including drafts)
            if (!Number.isInteger(userId) || userId <= 0) {
                return res.status(403).json({
                    success: false,
                    message: "Forbidden: Canonical user identity could not be verified"
                });
            }
            queryText = `
                SELECT a.*, (a.created_by = $1) AS is_owner
                FROM assessments a
                WHERE (
                    (a.status = 'active' AND (a.archived IS FALSE OR a.archived IS NULL))
                    OR (
                        a.created_by = $1
                        AND a.status <> 'archived'
                        AND (a.archived IS FALSE OR a.archived IS NULL)
                    )
                )
                ORDER BY a.created_at DESC;
            `;
            queryParams = [userId];
        } else if (userRole === "student" || userRole === "college") {
            // Students and colleges can only view active/published assessments (drafts and unpublished are strictly forbidden)
            queryText = `
                SELECT *
                FROM assessments
                WHERE status = 'active' AND (archived IS FALSE OR archived IS NULL)
                ORDER BY created_at DESC;
            `;
        } else {
            return res.status(403).json({
                success: false,
                message: "Forbidden: Insufficient role permissions"
            });
        }

        const result = await pool.query(queryText, queryParams);

        res.status(200).json({
            success: true,
            assessments: result.rows
        });

    } catch (error) {
        console.error("Get Assessments Error:", error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

export const archiveAssessment = async (req, res) => {
    try {
        const assessmentId = Number(req.params.assessmentId);
        if (!Number.isInteger(assessmentId) || assessmentId <= 0) {
            return res.status(400).json({ success: false, message: "Valid assessmentId is required" });
        }

        const isAdmin = req.user?.role === "admin";
        const userId = Number(req.user?.id ?? req.user?.uid);
        if (!isAdmin && (!Number.isInteger(userId) || userId <= 0)) {
            return res.status(403).json({
                success: false,
                message: "Forbidden: Canonical user identity could not be verified"
            });
        }

        const result = await pool.query(
            `UPDATE assessments
             SET status = 'archived', archived = TRUE, archived_at = COALESCE(archived_at, NOW()), updated_at = NOW()
             WHERE id = $1
               AND ($2::boolean OR created_by = $3)
               AND (archived IS FALSE OR archived IS NULL)
             RETURNING id`,
            [assessmentId, isAdmin, userId || null]
        );
        if (result.rowCount === 0) {
            return res.status(404).json({ success: false, message: "Activity not found" });
        }

        return res.status(200).json({ success: true, id: assessmentId });
    } catch (error) {
        console.error("Archive Assessment Error:", error);
        return res.status(500).json({ success: false, message: "Unable to remove activity" });
    }
};

/*
POST /api/activity/submissions
*/
export const createSubmission = async (req, res) => {
    try {
        const {
            student_id,
            drive_id,
            activity_title,
            activity_type,
            status,
            score
        } = req.body || {};

        if (!isPositiveInteger(drive_id)) {
            return res.status(400).json({
                success: false,
                message: "drive_id must be a valid positive integer"
            });
        }
        const parsedDriveId = Number(drive_id);

        if (!activity_title || typeof activity_title !== "string" || !activity_title.trim()) {
            return res.status(400).json({
                success: false,
                message: "activity_title must be a non-empty string"
            });
        }

        let submissionStudentId = null;

        if (req.user?.role === "student") {
            let canonicalStudentId = null;

            // 1. Authoritative check: if studentId claim exists in verified token
            if (isPositiveInteger(req.user.studentId)) {
                canonicalStudentId = Number(req.user.studentId);
            } else {
                // 2. Resolve canonical student profile ID from database via users.id
                const authUserId = Number(req.user?.id ?? req.user?.uid);
                if (Number.isInteger(authUserId) && authUserId > 0) {
                    try {
                        const studentQuery = await pool.query(
                            "SELECT id FROM students WHERE user_id = $1 LIMIT 1",
                            [authUserId]
                        );
                        if (studentQuery.rows[0]?.id && isPositiveInteger(studentQuery.rows[0].id)) {
                            canonicalStudentId = Number(studentQuery.rows[0].id);
                        }
                    } catch (dbErr) {
                        console.error("[activity] Database lookup error resolving student profile:", dbErr);
                        return res.status(503).json({
                            success: false,
                            message: "Database error resolving student identity"
                        });
                    }
                }
            }

            // Reject if canonical student-profile ID cannot be resolved
            if (!canonicalStudentId) {
                return res.status(403).json({
                    success: false,
                    message: "Forbidden: Canonical student profile could not be resolved"
                });
            }

            // Never let a student select another student's identity through student_id
            if (student_id !== undefined && student_id !== null && student_id !== "") {
                if (!isPositiveInteger(student_id)) {
                    return res.status(400).json({
                        success: false,
                        message: "student_id must be a valid positive integer"
                    });
                }
                if (Number(student_id) !== canonicalStudentId) {
                    return res.status(403).json({
                        success: false,
                        message: "Forbidden: You cannot submit on behalf of another student"
                    });
                }
            }

            submissionStudentId = canonicalStudentId;
        } else if (req.user && ["mentor", "admin"].includes(req.user.role)) {
            // Mentor or Admin can record submission on behalf of a student, but student_id is required
            if (!isPositiveInteger(student_id)) {
                return res.status(400).json({
                    success: false,
                    message: "student_id must be a valid positive integer"
                });
            }
            submissionStudentId = Number(student_id);
        } else {
            return res.status(403).json({
                success: false,
                message: "Forbidden: Insufficient role permissions"
            });
        }

        let parsedScore = null;
        if (score !== undefined && score !== null && score !== "") {
            const numScore = Number(score);
            if (typeof score === "boolean" || isNaN(numScore) || numScore < 0) {
                return res.status(400).json({
                    success: false,
                    message: "score must be a non-negative number"
                });
            }
            parsedScore = numScore;
        }

        const result = await pool.query(
            `
            INSERT INTO activity_submissions (
                student_id,
                drive_id,
                activity_title,
                activity_type,
                status,
                score
            )
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING *;
            `,
            [
                submissionStudentId,
                parsedDriveId,
                activity_title.trim(),
                activity_type || null,
                status || "submitted",
                parsedScore
            ]
        );

        try {
            await autoIssueCertificatesForStudent({
                studentProfileId: submissionStudentId,
                reason: 'activity-submission-updated',
            });
        } catch (certificateError) {
            console.error('[activity] Certificate auto-issuance check failed:', certificateError.message);
        }

        res.status(201).json({
            success: true,
            submission: result.rows[0]
        });

    } catch (error) {
        console.error("Create Submission Error:", error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

/*
GET /api/activity/submissions/:driveId
*/
export const getSubmissions = async (req, res) => {
    try {
        const { driveId } = req.params;

        if (!isPositiveInteger(driveId)) {
            return res.status(400).json({
                success: false,
                message: "Valid positive integer driveId is required"
            });
        }

        const result = await pool.query(
            `
            SELECT *
            FROM activity_submissions
            WHERE drive_id = $1
            ORDER BY created_at DESC;
            `,
            [Number(driveId)]
        );

        res.status(200).json({
            success: true,
            submissions: result.rows
        });

    } catch (error) {
        console.error("Get Submissions Error:", error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};
