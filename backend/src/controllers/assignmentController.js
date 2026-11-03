import { pool } from '../../config/db.js';
import AssignmentService from '../services/assignmentService.js';
import { normalizeError, normalizeStudentId } from '../utils/assignmentHelpers.js';

const getAuthorizedMentorId = async (userId, studentId) => {
    if (!Number.isInteger(studentId) || studentId <= 0) {
        throw normalizeError('A valid mentee must be selected', 400);
    }

    const result = await pool.query(
        `SELECT m.id AS mentor_id,
                EXISTS (
                    SELECT 1
                    FROM students s
                    WHERE s.id = $2
                      AND (
                        EXISTS (
                            SELECT 1
                            FROM mentor_batch_assignments mba
                            WHERE mba.mentor_id = m.id
                              AND mba.status = 'active'
                              AND LOWER(BTRIM(mba.batch_id)) = LOWER(BTRIM(s.batch))
                        )
                        OR EXISTS (
                            SELECT 1
                            FROM student_drive_progress sdp
                            JOIN recruitment_drives rd ON rd.id = sdp.drive_id
                            WHERE sdp.student_id = s.id
                              AND rd.mentor_id = m.user_id
                        )
                        OR EXISTS (
                            SELECT 1
                            FROM mentor_course_student_access course_access
                            JOIN courses c ON c.id = course_access.course_id
                            WHERE course_access.student_id = s.user_id
                              AND c.mentor_id = m.id
                        )
                      )
                ) AS can_access_student
         FROM mentors m
         WHERE m.user_id = $1
           AND COALESCE(m.is_active, TRUE) = TRUE`,
        [userId, studentId],
    );

    if (!result.rows[0] || !result.rows[0].can_access_student) {
        throw normalizeError('You are not authorized to manage assignments for this mentee', 403);
    }

    return Number(result.rows[0].mentor_id);
};

const requireNonStudent = (req, message) => {
    if (String(req.user?.role || '').toLowerCase() === 'student') throw normalizeError(message, 403);
};
const requireStudent = (req, message) => {
    if (String(req.user?.role || '').toLowerCase() !== 'student') throw normalizeError(message, 403);
};

export const createAssignment = async (req, res, next) => {
    try {
        requireNonStudent(req, 'Access forbidden: Students cannot create assignments');
        const input = {
            ...req.validatedBody,
            studentId: req.validatedBody?.studentId ?? null,
        };
        if (String(req.user?.role || '').toLowerCase() === 'mentor') {
            input.mentorId = await getAuthorizedMentorId(Number(req.user.id ?? req.user.uid ?? req.user.userId), input.studentId);
        }
        const assignment = await AssignmentService.createAssignment(input);
        res.status(201).json({ success: true, data: assignment });
    } catch (error) {
        next(error);
    }
};

export const listAssignments = async (req, res, next) => {
    try {
        const studentId = await normalizeStudentId(req);
        const mentorId = String(req.user?.role || '').toLowerCase() === 'mentor'
            ? await getAuthorizedMentorId(Number(req.user.id ?? req.user.uid ?? req.user.userId), studentId)
            : null;
        const assignments = await AssignmentService.listAssignments({
            studentId,
            mentorId,
            status: req.query?.status,
        });
        res.status(200).json({ success: true, data: assignments });
    } catch (error) {
        next(error);
    }
};
export const getAssignmentById = async (req, res, next) => {
    try {
        const { id } = req.validatedParams;
        const studentId = await normalizeStudentId(req);
        const mentorId = String(req.user?.role || '').toLowerCase() === 'mentor'
            ? await getAuthorizedMentorId(Number(req.user.id ?? req.user.uid ?? req.user.userId), studentId)
            : null;
        const assignment = await AssignmentService.getAssignmentById(id, studentId, mentorId);
        if (!assignment) throw normalizeError('Assignment not found', 404);
        res.status(200).json({ success: true, data: assignment });
    } catch (error) {
        next(error);
    }
};
export const updateAssignment = async(req,res,next)=>{try{requireNonStudent(req,'Access forbidden: Students cannot update assignments'); const assignment=await AssignmentService.updateAssignment(req.validatedParams.id,req.validatedBody); res.status(200).json({success:true,data:assignment});}catch(error){next(error);}};
export const deleteAssignment = async(req,res,next)=>{try{requireNonStudent(req,'Access forbidden: Students cannot delete assignments'); const result=await AssignmentService.deleteAssignment(req.validatedParams.id); res.status(200).json({success:true,data:result});}catch(error){next(error);}};
export const submitAssignment = async(req,res,next)=>{try{requireStudent(req,'Access forbidden: Only students can submit assignments'); const {id}=req.validatedParams; const studentId=await normalizeStudentId(req); const assignment=await AssignmentService.getAssignmentById(id,studentId); if(!assignment) throw normalizeError('Assignment not found',404); const submission=await AssignmentService.submitAssignment(id,studentId,{...req.validatedBody,fileName:req.file?.originalname,fileType:req.file?.mimetype}); res.status(200).json({success:true,data:submission});}catch(error){next(error);}};
export const getSubmission = async(req,res,next)=>{try{const studentId=await normalizeStudentId(req); const submission=await AssignmentService.getSubmission(req.validatedParams.id,studentId); res.status(200).json({success:true,data:submission});}catch(error){next(error);}};
export const getFeedback = async(req,res,next)=>{try{const studentId=await normalizeStudentId(req); const feedback=await AssignmentService.getFeedback(req.validatedParams.id,studentId); res.status(200).json({success:true,feedback,data:feedback});}catch(error){next(error);}};
export const listSubmissions = async(req,res,next)=>{try{const studentId=await normalizeStudentId(req); const submissions=await AssignmentService.listSubmissions({studentId,assignmentId:req.query?.assignmentId??null,status:req.query?.status??null}); res.status(200).json({success:true,data:submissions});}catch(error){next(error);}};
export const getStatistics = async(req,res,next)=>{try{const studentId=await normalizeStudentId(req); const stats=await AssignmentService.getStatistics({studentId}); res.status(200).json({success:true,data:stats});}catch(error){next(error);}};
export const addFeedback = async(req,res,next)=>{try{requireNonStudent(req,'Access forbidden: Students cannot add feedback'); const feedback=await AssignmentService.addFeedback(req.validatedParams.id,req.validatedParams.studentId,req.validatedBody); res.status(200).json({success:true,data:feedback});}catch(error){next(error);}};
export const addGrade = async(req,res,next)=>{try{requireNonStudent(req,'Access forbidden: Students cannot add grade'); const grade=await AssignmentService.addGrade(req.validatedParams.id,req.validatedParams.studentId,req.validatedBody); res.status(200).json({success:true,data:grade});}catch(error){next(error);}};

export default {createAssignment,listAssignments,getAssignmentById,updateAssignment,deleteAssignment,submitAssignment,getSubmission,getFeedback,listSubmissions,getStatistics,addFeedback,addGrade};
