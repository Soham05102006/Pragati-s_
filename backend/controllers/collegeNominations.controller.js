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
import { pool } from "../config/db.js";
import { getCollegeId } from '../utils/userResolver.js';

export const getNominations = async (req, res, next) => {
  try {
    const collegeId = await getCollegeId(req.user);
    const { nominations, pagination } = await getStudentsService(req.query, collegeId);
    return paginatedResponse(res, nominations, pagination, 'Nominations fetched successfully')
  } catch (err) {
    next(err)
  }
}

export const nominateStudent = async (req, res, next) => {
  try {
    const { isValid, errors } = validateNomination(req.body)
    if (!isValid) return errorResponse(res, 'Validation failed', 400, errors)

    const nomination = await nominateStudentService({
      ...req.body,
      nominated_by: req.user?.authUserId || req.user?.id || 1,
    })
    return successResponse(res, nomination, 'Student nominated successfully', 201)
  } catch (err) {
    next(err)
  }
}
export const updateNomination = async (req, res, next) => {
  try {
    const { isValid, errors } = validateNominationUpdate(req.body)
    if (!isValid) return errorResponse(res, 'Validation failed', 400, errors)

    const updated = await updateNominationService(req.params.id, req.body)
    return successResponse(res, updated, 'Nomination updated successfully')
  } catch (err) {
    next(err)
  }
}

export const removeNomination = async (req, res, next) => {
  try {
    await removeNominationService(req.params.id)
    return successResponse(res, null, 'Nomination removed successfully')
  } catch (err) {
    next(err)
  }
}

export const getNominatedStudents = async (req, res, next) => {
  try {
    const students = await getNominatedStudentsService(req.params.companyId)
    return successResponse(res, students, 'Nominated students fetched successfully')
  } catch (err) {
    next(err)
  }
}

export const bulkNominateStudents = async (req, res, next) => {
  try {
    const { studentIds, student_ids, companyId, company_id, companyName, company_name, role, package: pkg, remarks } = req.body;
    const finalStudentIds = studentIds || student_ids || [];

    if (!Array.isArray(finalStudentIds) || finalStudentIds.length === 0) {
      return errorResponse(res, 'studentIds array is required and must not be empty', 400);
    }

    const result = await bulkNominateStudentsService({
      student_ids: finalStudentIds,
      company_id: companyId || company_id,
      company_name: companyName || company_name,
      role,
      package: pkg,
      nominated_by: req.user?.authUserId || req.user?.id || 1,
      remarks,
    });

    return successResponse(res, result, 'Students nominated successfully in bulk', 201);
  } catch (err) {
    next(err);
  }
};
