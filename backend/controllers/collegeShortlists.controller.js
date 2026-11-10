import {
  getShortlistedStudentsService,
  getCompanyShortlistService,
  updateShortlistService,
  removeShortlistedStudentService,
  bulkShortlistStudentsService,
} from '../services/collegeShortlists.service.js'
import { validateShortlistUpdate } from '../validators/collegeShortlists.validator.js'
import { successResponse, errorResponse, paginatedResponse } from '../utils/responseHandler.js'
import { requireCollegeId } from '../utils/userResolver.js'

export const getShortlists = async (req, res, next) => {
  try {
    const collegeId = await requireCollegeId(req.user)
    const { shortlists, pagination } = await getShortlistedStudentsService(req.query, collegeId)
    return paginatedResponse(res, shortlists, pagination, 'Shortlists fetched successfully')
  } catch (err) {
    next(err)
  }
}

export const getCompanyShortlist = async (req, res, next) => {
  try {
    const collegeId = await requireCollegeId(req.user)
    const { shortlists, pagination } = await getCompanyShortlistService(req.params.companyId, req.query, collegeId)
    return paginatedResponse(res, shortlists, pagination, 'Company shortlist fetched successfully')
  } catch (err) {
    next(err)
  }
}

export const updateShortlist = async (req, res, next) => {
  try {
    const collegeId = await requireCollegeId(req.user)
    const { isValid, errors } = validateShortlistUpdate(req.body)
    if (!isValid) return errorResponse(res, 'Validation failed', 400, errors)

    const updated = await updateShortlistService(req.params.id, req.body, collegeId)
    return successResponse(res, updated, 'Shortlist updated successfully')
  } catch (err) {
    next(err)
  }
}

export const removeShortlistedStudent = async (req, res, next) => {
  try {
    const collegeId = await requireCollegeId(req.user)
    await removeShortlistedStudentService(req.params.id, collegeId)
    return successResponse(res, null, 'Student removed from shortlist')
  } catch (err) {
    next(err)
  }
}

export const bulkShortlistStudents = async (req, res, next) => {
  try {
    const { studentIds, student_ids, nominationIds, nomination_ids, companyId, company_id, companyName, company_name, round, remarks } = req.body || {};
    const finalStudentIds = studentIds || student_ids || [];
    const finalNominationIds = nominationIds || nomination_ids || [];

    if (finalStudentIds.length === 0 && finalNominationIds.length === 0) {
      return errorResponse(res, 'studentIds or nominationIds array is required and must not be empty', 400);
    }

    const collegeId = await requireCollegeId(req.user);

    const result = await bulkShortlistStudentsService({
      student_ids: finalStudentIds,
      nomination_ids: finalNominationIds,
      college_id: collegeId,
      company_id: companyId || company_id,
      company_name: companyName || company_name,
      round: round || 'Round 1',
      remarks: remarks || 'Bulk Shortlisted',
    });

    return successResponse(res, result, 'Students shortlisted successfully in bulk', 201);
  } catch (err) {
    if (typeof next === 'function') next(err);
    else return errorResponse(res, err.message, err.statusCode || 500);
  }
};
