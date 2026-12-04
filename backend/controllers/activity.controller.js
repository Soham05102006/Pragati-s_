import { pool } from "../config/db.js";
import { autoIssueCertificatesForStudent } from "../services/certificate.service.js";
import { sendNotification } from "../services/notification.service.js";

const isBroadcastAssignTarget = (value) => {
    if (value === undefined || value === null) return true;
    const normalized = String(value).trim().toLowerCase();
    return normalized === "" || normalized === "all" || normalized === "all mentees";
};

const notifyStudentsAssessmentPublished = async (assessment) => {
    try {
        let userIds;
        if (isBroadcastAssignTarget(assessment?.assign_to)) {
            userIds = undefined; // broadcast to all students
        } else {
            const targetUsers = await pool.query(
                `SELECT u.id
                 FROM users u
                 JOIN students s ON s.user_id = u.id
                 WHERE LOWER(BTRIM(s.batch)) = LOWER(BTRIM($1))
                   AND (
                     EXISTS (SELECT 1 FROM users cu WHERE cu.id = $2 AND cu.role = 'admin')
                     OR EXISTS (
                       SELECT 1 FROM mentors m
                       JOIN mentor_batch_assignments mba
                         ON mba.mentor_id = m.id AND mba.status = 'active'
                       WHERE m.user_id = $2
                         AND LOWER(BTRIM(mba.batch_id)) = LOWER(BTRIM($1))
                     )
                   )`,
                [String(assessment.assign_to).trim(), Number(assessment.created_by)]
            );
            userIds = targetUsers.rows.map((row) => Number(row.id));
            if (!userIds.length) return;
        }
        await sendNotification({
            role: userIds ? undefined : "student",
            userIds,
            title: "New Assessment Available",
            message: `"${assessment?.title || "A new assessment"}" has been published and is now available for you to attempt.`,
            type: "platform_announcement",
            linkUrl: "/student/assessments",
            sendEmail: false,
            sendPush: false,
        });
    } catch (notifyErr) {
        console.warn("[activity] Student assessment notification failed:", notifyErr.message);
    }
};

const isPositiveInteger = (val) => {
    if (val === undefined || val === null || val === "" || typeof val === "boolean") {
        return false;
    }
    const num = Number(val);
    return Number.isInteger(num) && num > 0;
};

const ACTIVITY_TYPES = ["assignment", "quiz", "case_study", "coding", "session", "career", "resource"];
const ACTIVITY_TYPE_MAP = {
    assignment: "Technical",
    quiz: "MCQ",
    case_study: "Design",
    coding: "Coding",
    session: "Design",
    career: "Behavioural",
    resource: "Technical"
};

const normalizeAssessmentStatus = (status, fallback = "draft") => {
    const resolved = status === undefined || status === null || status === ""
        ? fallback
        : status === "published" || status === "pending" || status === "active"
            ? "active"
            : status;
    return ["draft", "active"].includes(resolved) ? resolved : null;
};

const mentorCanTargetBatch = async (userId, batchName) => {
    const result = await pool.query(
        `SELECT 1
         FROM mentors m
         JOIN mentor_batch_assignments mba
           ON mba.mentor_id = m.id AND mba.status = 'active'
         WHERE m.user_id = $1
           AND LOWER(BTRIM(mba.batch_id)) = LOWER(BTRIM($2))
         LIMIT 1`,
        [userId, String(batchName).trim()]
    );
    return result.rows.length > 0;
};

const validateAssessmentPayload = (payload, { partial = false, existing = null } = {}) => {
    const {
        title,
        type,
        activity_type,
        difficulty,
        time_limit_minutes,
        max_attempts,
        shuffle_questions,
        total_marks,
        status,
        description,
        activity_instructions,
        due_at,
        available_from,
        assign_to,
        activity_tags,
        activity_configuration,
        enable_discussion,
        allow_file_submissions,
        add_to_calendar
    } = payload || {};

    let resolvedTitle = existing?.title;
    if (!partial || title !== undefined) {
        if (!title || typeof title !== "string" || !title.trim()) {
            return { error: "Valid title is required" };
        }
        resolvedTitle = title.trim();
    }

    let resolvedActivityType = existing?.activity_type ?? null;
    if (activity_type !== undefined) {
        if (activity_type !== null && !ACTIVITY_TYPES.includes(activity_type)) {
            return { error: "Invalid activity_type" };
        }
        resolvedActivityType = activity_type;
    }

    let resolvedType = existing?.type;
    if (!partial || activity_type !== undefined || type !== undefined) {
        const candidateType = activity_type
            ? ACTIVITY_TYPE_MAP[activity_type]
            : (type ?? (resolvedActivityType ? ACTIVITY_TYPE_MAP[resolvedActivityType] : existing?.type));
        if (!candidateType || typeof candidateType !== "string" || !candidateType.trim()) {
            return { error: "Valid type is required" };
        }
        resolvedType = candidateType.trim();
    }

    let resolvedDueAt = existing?.due_at ?? null;
    if (!partial || due_at !== undefined) {
        const parsedDueAt = due_at ? new Date(due_at) : null;
        if (due_at && Number.isNaN(parsedDueAt.getTime())) {
            return { error: "Activity dates must be valid" };
        }
        resolvedDueAt = parsedDueAt;
    }

    let resolvedAvailableFrom = existing?.available_from ?? null;
    if (!partial || available_from !== undefined) {
        const parsedAvailableFrom = available_from ? new Date(available_from) : null;
        if (available_from && Number.isNaN(parsedAvailableFrom.getTime())) {
            return { error: "Activity dates must be valid" };
        }
        resolvedAvailableFrom = parsedAvailableFrom;
    }

    let resolvedTags = existing?.activity_tags ?? [];
    if (activity_tags !== undefined) {
        if (!Array.isArray(activity_tags) || activity_tags.some((tag) => typeof tag !== "string")) {
            return { error: "activity_tags must be an array of strings" };
        }
        resolvedTags = activity_tags;
    }

    let resolvedConfig = existing?.activity_configuration ?? {};
    if (activity_configuration !== undefined) {
        if (!activity_configuration || typeof activity_configuration !== "object" || Array.isArray(activity_configuration)) {
            return { error: "activity_configuration must be an object" };
        }
        resolvedConfig = activity_configuration;
    }

    const fallbackStatus = existing?.status || "draft";
    const normalizedStatus = normalizeAssessmentStatus(status, fallbackStatus);
    if (!normalizedStatus) {
        return { error: "Activity status must be draft or published" };
    }

    let resolvedTimeLimit = existing?.time_limit_minutes ?? 30;
    if (time_limit_minutes !== undefined) {
        if (!isPositiveInteger(time_limit_minutes)) {
            return { error: "time_limit_minutes must be a positive integer" };
        }
        resolvedTimeLimit = Number(time_limit_minutes);
    }

    let resolvedTotalMarks = existing?.total_marks ?? 100;
    if (total_marks !== undefined) {
        if (!isPositiveInteger(total_marks)) {
            return { error: "total_marks must be a positive integer" };
        }
        resolvedTotalMarks = Number(total_marks);
    }

    let resolvedMaxAttempts = existing?.max_attempts ?? 1;
    if (max_attempts !== undefined) {
        if (!isPositiveInteger(max_attempts)) {
            return { error: "max_attempts must be a positive integer" };
        }
        resolvedMaxAttempts = Number(max_attempts);
    }

    let resolvedShuffle = existing?.shuffle_questions ?? true;
    if (shuffle_questions !== undefined) {
        if (typeof shuffle_questions !== "boolean") {
            return { error: "shuffle_questions must be a boolean" };
        }
        resolvedShuffle = shuffle_questions;
    }

    const resolvedEnableDiscussion = enable_discussion !== undefined
        ? Boolean(enable_discussion)
        : (existing?.enable_discussion ?? true);
    const resolvedAllowFileSubmissions = allow_file_submissions !== undefined
        ? Boolean(allow_file_submissions)
        : (existing?.allow_file_submissions ?? true);
    const resolvedAddToCalendar = add_to_calendar !== undefined
        ? Boolean(add_to_calendar)
        : (existing?.add_to_calendar ?? false);

    return {
        data: {
            title: resolvedTitle,
            type: resolvedType,
            activity_type: resolvedActivityType,
            difficulty: difficulty !== undefined ? (difficulty || "Easy") : (existing?.difficulty || "Easy"),
            time_limit_minutes: resolvedTimeLimit,
            max_attempts: resolvedMaxAttempts,
            shuffle_questions: resolvedShuffle,
            total_marks: resolvedTotalMarks,
            status: normalizedStatus,
            description: description !== undefined ? (description || null) : (existing?.description ?? null),
            activity_instructions: activity_instructions !== undefined
                ? (activity_instructions || null)
                : (existing?.activity_instructions ?? null),
            due_at: resolvedDueAt,
            available_from: resolvedAvailableFrom,
            assign_to: assign_to !== undefined ? (assign_to || null) : (existing?.assign_to ?? null),
            activity_tags: resolvedTags,
            activity_configuration: resolvedConfig,
            enable_discussion: resolvedEnableDiscussion,
            allow_file_submissions: resolvedAllowFileSubmissions,
            add_to_calendar: resolvedAddToCalendar,
        }
    };
};

/*
POST /api/activity/assessments
Create a new assessment
*/
export const createAssessment = async (req, res) => {
    try {
        const validated = validateAssessmentPayload(req.body, { partial: false });
        if (validated.error) {
            return res.status(400).json({
                success: false,
                message: validated.error
            });
        }
        const data = validated.data;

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

        if (!isBroadcastAssignTarget(data.assign_to)) {
            const isAdminCreator = String(req.user?.role || "").toLowerCase() === "admin";
            const allowed = isAdminCreator || await mentorCanTargetBatch(creatorId, data.assign_to);
            if (!allowed) {
                return res.status(403).json({
                    success: false,
                    message: "You can only assign activities to batches you are assigned to"
                });
            }
        }

        const queryText = `
            INSERT INTO assessments (
                title,
                type,
                activity_type,
                difficulty,
                time_limit_minutes,
                max_attempts,
                shuffle_questions,
                total_marks,
                status,
                published_at,
                created_by,
                description,
                activity_instructions,
                due_at,
                available_from,
                assign_to,
                activity_tags,
                activity_configuration,
                enable_discussion,
                allow_file_submissions,
                add_to_calendar
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CASE WHEN $9::varchar = 'active' THEN NOW() ELSE NULL END, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
            RETURNING *;
        `;

        const queryParams = [
            data.title,
            data.type,
            data.activity_type,
            data.difficulty,
            data.time_limit_minutes,
            data.max_attempts,
            data.shuffle_questions,
            data.total_marks,
            data.status,
            creatorId,
            data.description,
            data.activity_instructions,
            data.due_at,
            data.available_from,
            data.assign_to,
            data.activity_tags,
            JSON.stringify(data.activity_configuration),
            data.enable_discussion,
            data.allow_file_submissions,
            data.add_to_calendar
        ];

        const result = await pool.query(queryText, queryParams);

        if (String(result.rows[0]?.status || "").toLowerCase() === "active") {
            await notifyStudentsAssessmentPublished(result.rows[0]);
        }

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

export const getAssessmentById = async (req, res) => {
    try {
        const assessmentId = Number(req.params.assessmentId);
        if (!Number.isInteger(assessmentId) || assessmentId <= 0) {
            return res.status(400).json({ success: false, message: "Valid assessmentId is required" });
        }

        const userRole = req.user?.role;
        const userId = Number(req.user?.id ?? req.user?.uid);
        if (userRole !== "admin" && (!Number.isInteger(userId) || userId <= 0)) {
            return res.status(403).json({
                success: false,
                message: "Forbidden: Canonical user identity could not be verified"
            });
        }

        const existingResult = await pool.query("SELECT * FROM assessments WHERE id = $1", [assessmentId]);
        const assessment = existingResult.rows[0];
        if (!assessment || assessment.archived === true || assessment.status === "archived") {
            return res.status(404).json({ success: false, message: "Activity not found" });
        }

        const isOwner = Number(assessment.created_by) === userId;
        if (userRole !== "admin") {
            if (userRole === "mentor" || userRole === "company") {
                if (assessment.status !== "active" && !isOwner) {
                    return res.status(403).json({ success: false, message: "Forbidden: You cannot access this draft activity" });
                }
            } else if (userRole === "student" || userRole === "college") {
                if (assessment.status !== "active") {
                    return res.status(404).json({ success: false, message: "Activity not found" });
                }
            } else {
                return res.status(403).json({ success: false, message: "Forbidden: Insufficient role permissions" });
            }
        }

        return res.status(200).json({
            success: true,
            assessment: { ...assessment, is_owner: userRole === "admin" ? true : isOwner }
        });
    } catch (error) {
        console.error("Get Assessment By Id Error:", error);
        return res.status(500).json({ success: false, message: "Unable to load activity" });
    }
};

const loadMutableAssessmentForActor = async (req, res) => {
    const assessmentId = Number(req.params.assessmentId);
    if (!Number.isInteger(assessmentId) || assessmentId <= 0) {
        res.status(400).json({ success: false, message: "Valid assessmentId is required" });
        return null;
    }

    const isAdmin = req.user?.role === "admin";
    const userId = Number(req.user?.id ?? req.user?.uid);
    if (!isAdmin && (!Number.isInteger(userId) || userId <= 0)) {
        res.status(403).json({
            success: false,
            message: "Forbidden: Canonical creator identity could not be verified"
        });
        return null;
    }

    const existingResult = await pool.query("SELECT * FROM assessments WHERE id = $1", [assessmentId]);
    const existing = existingResult.rows[0];
    if (!existing) {
        res.status(404).json({ success: false, message: "Activity not found" });
        return null;
    }
    if (!isAdmin && Number(existing.created_by) !== userId) {
        res.status(403).json({
            success: false,
            message: "Forbidden: You cannot modify another mentor's activity"
        });
        return null;
    }
    if (existing.archived === true || existing.status === "archived") {
        res.status(409).json({
            success: false,
            message: "Archived activities cannot be modified"
        });
        return null;
    }

    return { assessmentId, existing, isAdmin, userId };
};

export const updateAssessment = async (req, res) => {
    try {
        const target = await loadMutableAssessmentForActor(req, res);
        if (!target) return;

        const isPartial = req.method === "PATCH";
        const validated = validateAssessmentPayload(req.body, {
            partial: isPartial,
            existing: target.existing
        });
        if (validated.error) {
            return res.status(400).json({
                success: false,
                message: validated.error
            });
        }
        const data = validated.data;

        if (req.body?.assign_to !== undefined && !isBroadcastAssignTarget(data.assign_to)) {
            const allowed = target.isAdmin || await mentorCanTargetBatch(target.userId, data.assign_to);
            if (!allowed) {
                return res.status(403).json({
                    success: false,
                    message: "You can only assign activities to batches you are assigned to"
                });
            }
        }

        const result = await pool.query(
            `UPDATE assessments
             SET title = $1,
                 type = $2,
                 activity_type = $3,
                 difficulty = $4,
                 time_limit_minutes = $5,
                 max_attempts = $6,
                 shuffle_questions = $7,
                 total_marks = $8,
                 status = $9,
                 published_at = CASE WHEN $9::varchar = 'active' THEN COALESCE(published_at, NOW()) ELSE published_at END,
                 description = $10,
                 activity_instructions = $11,
                 due_at = $12,
                 available_from = $13,
                 assign_to = $14,
                 activity_tags = $15,
                 activity_configuration = $16,
                 enable_discussion = $17,
                 allow_file_submissions = $18,
                 add_to_calendar = $19,
                 updated_at = NOW()
             WHERE id = $20
               AND status <> 'archived'
               AND (archived IS FALSE OR archived IS NULL)
             RETURNING *;`,
            [
                data.title,
                data.type,
                data.activity_type,
                data.difficulty,
                data.time_limit_minutes,
                data.max_attempts,
                data.shuffle_questions,
                data.total_marks,
                data.status,
                data.description,
                data.activity_instructions,
                data.due_at,
                data.available_from,
                data.assign_to,
                data.activity_tags,
                JSON.stringify(data.activity_configuration),
                data.enable_discussion,
                data.allow_file_submissions,
                data.add_to_calendar,
                target.assessmentId
            ]
        );

        if (result.rowCount === 0) {
            return res.status(409).json({ success: false, message: "Archived activities cannot be modified" });
        }

        return res.status(200).json({
            success: true,
            assessment: result.rows[0]
        });
    } catch (error) {
        console.error("Update Assessment Error:", error);
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

export const publishAssessment = async (req, res) => {
    try {
        const target = await loadMutableAssessmentForActor(req, res);
        if (!target) return;

        const result = await pool.query(
            `UPDATE assessments
             SET status = 'active',
                 published_at = COALESCE(published_at, NOW()),
                 updated_at = NOW()
             WHERE id = $1
               AND status <> 'archived'
               AND (archived IS FALSE OR archived IS NULL)
             RETURNING *;`,
            [target.assessmentId]
        );

        if (result.rowCount === 0) {
            return res.status(409).json({ success: false, message: "Archived activities cannot be published" });
        }

        await notifyStudentsAssessmentPublished(result.rows[0]);

        return res.status(200).json({
            success: true,
            assessment: result.rows[0]
        });
    } catch (error) {
        console.error("Publish Assessment Error:", error);
        return res.status(500).json({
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

export const getAssessmentSubmissions = async (req, res) => {
    try {
        const assessmentId = Number(req.params.assessmentId);
        if (!Number.isInteger(assessmentId) || assessmentId <= 0) {
            return res.status(400).json({ success: false, message: "Valid assessmentId is required" });
        }

        const isAdmin = req.user?.role === "admin";
        const userId = Number(req.user?.id ?? req.user?.uid);
        if (!isAdmin && (!Number.isInteger(userId) || userId <= 0)) {
            return res.status(403).json({ success: false, message: "Forbidden: Canonical user identity could not be verified" });
        }

        const assessmentResult = await pool.query(
            "SELECT id, created_by FROM assessments WHERE id = $1",
            [assessmentId]
        );
        const assessment = assessmentResult.rows[0];
        if (!assessment) {
            return res.status(404).json({ success: false, message: "Activity not found" });
        }
        if (!isAdmin && Number(assessment.created_by) !== userId) {
            return res.status(403).json({ success: false, message: "You cannot view attempts for this activity" });
        }

        const result = await pool.query(
            `SELECT saa.id, saa.student_id, s.name AS student_name, s.email AS student_email,
                    saa.attempt_number, saa.status, saa.started_at, saa.submitted_at,
                    saa.score, saa.total_marks, saa.percentage
             FROM student_assessment_attempts saa
             JOIN students s ON s.id = saa.student_id
             WHERE saa.assessment_id = $1
             ORDER BY COALESCE(saa.submitted_at, saa.started_at) DESC`,
            [assessmentId]
        );
        return res.status(200).json({ success: true, attempts: result.rows });
    } catch (error) {
        console.error("Get Assessment Submissions Error:", error);
        return res.status(500).json({ success: false, message: "Unable to load assessment attempts" });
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
