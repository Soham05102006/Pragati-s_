import {
  getStudentsService,
  nominateStudentService,
  bulkNominateStudentsService,
  updateNominationService,
  removeNominationService,
  getNominatedStudentsService,
} from '../services/collegeNominations.service.js'
import { validateNomination, validateNominationUpdate } from '../validators/collegeNominations.validator.js'
import { successResponse, errorResponse, paginatedResponse } from '../utils/responseHandler.js'
import { requireCollegeId } from '../utils/userResolver.js';

export const getNominations = async (req, res, next) => {
  try {
    const collegeId = await requireCollegeId(req.user);
    const { nominations, pagination } = await getStudentsService(req.query, collegeId);
    return paginatedResponse(res, nominations, pagination, 'Nominations fetched successfully')
  } catch (err) {
    next(err)
  }
}

export const nominateStudent = async (req, res, next) => {
  try {
    const collegeId = await requireCollegeId(req.user);
    const rawDriveId = req.body.drive_id || req.body.driveId;
    const isRecruitmentDrive = typeof rawDriveId === 'string' && rawDriveId.trim().startsWith('rec_');
    const rawCompanyId = req.body.company_id ?? req.body.companyId;
    const parsedCompanyId = Number(rawCompanyId);
    const body = {
      ...req.body,
      student_id: req.body.student_id || req.body.studentId,
      company_id: Number.isInteger(parsedCompanyId) && parsedCompanyId > 0 ? parsedCompanyId : null,
      company_name: req.body.company_name || req.body.companyName || req.body.company,
      drive_id: isRecruitmentDrive ? null : rawDriveId,
      recruitment_drive_id: isRecruitmentDrive
        ? Number(rawDriveId.trim().slice(4))
        : (req.body.recruitment_drive_id || req.body.recruitmentDriveId || null),
    };
    const { isValid, errors } = validateNomination(body);
    if (!isValid) return errorResponse(res, 'Validation failed', 400, errors);

    const nomination = await nominateStudentService({
      ...body,
      college_id: collegeId,
      nominated_by: req.user?.authUserId || req.user?.id || 1,
    });
    return successResponse(res, nomination, 'Student nominated successfully', 201);
  } catch (err) {
    next(err);
  }
}
export const updateNomination = async (req, res, next) => {
  try {
    const collegeId = await requireCollegeId(req.user);
    const { isValid, errors } = validateNominationUpdate(req.body)
    if (!isValid) return errorResponse(res, 'Validation failed', 400, errors)

    const updated = await updateNominationService(req.params.id, req.body, collegeId)
    return successResponse(res, updated, 'Nomination updated successfully')
  } catch (err) {
    next(err)
  }
}

export const removeNomination = async (req, res, next) => {
  try {
    const collegeId = await requireCollegeId(req.user);
    await removeNominationService(req.params.id, collegeId)
    return successResponse(res, null, 'Nomination removed successfully')
  } catch (err) {
    next(err)
  }
}

export const getNominatedStudents = async (req, res, next) => {
  try {
    const collegeId = await requireCollegeId(req.user);
    const students = await getNominatedStudentsService(req.params.companyId, collegeId)
    return successResponse(res, students, 'Nominated students fetched successfully')
  } catch (err) {
    next(err)
  }
}

export const bulkNominateStudents = async (req, res, next) => {
  try {
    const {
      studentIds,
      student_ids,
      companyId,
      company_id,
      companyName,
      company_name,
      driveId,
      drive_id,
      role,
      package: pkg,
      remarks,
    } = req.body || {};
    const finalStudentIds = studentIds || student_ids || [];

    if (!Array.isArray(finalStudentIds) || finalStudentIds.length === 0) {
      return errorResponse(res, 'studentIds array is required and must not be empty', 400);
    }

    const collegeId = await requireCollegeId(req.user);
    const rawDriveId = driveId || drive_id;
    const isRecruitmentDrive = typeof rawDriveId === 'string' && rawDriveId.startsWith('rec_');

    const result = await bulkNominateStudentsService({
      student_ids: finalStudentIds,
      college_id: collegeId,
      company_id: companyId || company_id,
      company_name: companyName || company_name,
      drive_id: isRecruitmentDrive ? null : rawDriveId,
      recruitment_drive_id: isRecruitmentDrive ? Number(rawDriveId.slice(4)) : (req.body?.recruitment_drive_id || req.body?.recruitmentDriveId || null),
      driveId: isRecruitmentDrive ? null : rawDriveId,
      role,
      package: pkg,
      nominated_by: req.user?.authUserId || req.user?.id || 1,
      remarks,
    });

    return successResponse(res, result, 'Students nominated successfully in bulk', 201);
  } catch (err) {
    if (typeof next === 'function') next(err);
    else return errorResponse(res, err.message, err.statusCode || 500);
  }
};
