import {
  getEligibleStudentsService,
  checkEligibilityService,
  getEligibleDepartmentsService,
  getEligibleBatchesService,
} from '../services/collegeEligibilities.service.js';
import { successResponse, errorResponse, paginatedResponse } from '../utils/responseHandler.js';
import { requireCollegeId } from '../utils/userResolver.js';

// GET /api/nominations/eligible
export const getEligibleStudents = async (req, res, next) => {
  try {
    const collegeId = await requireCollegeId(req.user);
    const { students, pagination } = await getEligibleStudentsService(req.query, collegeId);
    return paginatedResponse(res, students, pagination, 'Eligible students fetched successfully');
  } catch (err) {
    next(err);
  }
};

// GET /api/nominations/eligible/:studentId/check
export const checkEligibility = async (req, res, next) => {
  try {
    const collegeId = await requireCollegeId(req.user);
    const student = await checkEligibilityService(req.params.studentId, collegeId);
    if (!student) return errorResponse(res, 'Student is not eligible or not authorized for this college', 400);
    return successResponse(res, student, 'Student is eligible');
  } catch (err) {
    next(err);
  }
};

// GET /api/nominations/eligible/departments
export const getEligibleDepartments = async (req, res, next) => {
  try {
    const collegeId = await requireCollegeId(req.user);
    const departments = await getEligibleDepartmentsService(collegeId);
    return successResponse(res, departments, 'Departments fetched successfully');
  } catch (err) {
    next(err);
  }
};

// GET /api/nominations/eligible/batches
export const getEligibleBatches = async (req, res, next) => {
  try {
    const collegeId = await requireCollegeId(req.user);
    const batches = await getEligibleBatchesService(collegeId);
    return successResponse(res, batches, 'Batches fetched successfully');
  } catch (err) {
    next(err);
  }
};
