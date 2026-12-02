import {
  getEligibleForDriveService,
  getDriveNomineesService,
  setEligibilityService,
  getDriveNominationsService,
  nominateStudentsService,
  shortlistStudentsService,
} from '../services/driveNominations.service.js';
import {
  successResponse,
  errorResponse,
  paginatedResponse,
} from '../utils/responseHandler.js';
import { resolveCollegeId } from '../services/collegeContext.service.js';
import {
  authorizePlacementDriveAccess,
  assertCollegeOwnsStudentIds,
} from '../utils/placementDriveOwnership.js';

const requireVerifiedCollegeId = async (req) => {
  const collegeId = await resolveCollegeId(req.user);
  if (!collegeId) {
    const err = new Error('Forbidden: Unable to resolve verified college profile');
    err.statusCode = 403;
    throw err;
  }
  return collegeId;
};

// GET /api/placement-drives/:id/eligible
export const getEligibleStudents = async (req, res, next) => {
  try {
    let collegeId = null;
    if (req.user?.role === 'college') {
      collegeId = await requireVerifiedCollegeId(req);
    } else if (req.user?.role !== 'admin') {
      return errorResponse(res, 'Forbidden: insufficient permissions', 403);
    }
    const students = await getEligibleForDriveService(req.params.id, collegeId);
    return successResponse(res, students, 'Eligible students fetched successfully');
  } catch (err) {
    next(err);
  }
};

// GET /api/placement-drives/:id/nominees
export const getNominees = async (req, res, next) => {
  try {
    const access = await authorizePlacementDriveAccess(req, req.params.id, {
      mode: 'tenant_nomination',
    });
    const collegeId = access.role === 'college' ? access.collegeId : null;
    const nominees = await getDriveNomineesService(req.params.id, collegeId);
    return successResponse(res, nominees, 'Drive nominees fetched successfully');
  } catch (err) {
    next(err);
  }
};

// PUT /api/placement-drives/:id/eligibility/:sid
// Body: { approved: true | false }
export const setStudentEligibility = async (req, res, next) => {
  try {
    const { id: driveId, sid: studentId } = req.params;
    const { approved } = req.body;

    if (req.user?.role === 'college') {
      const collegeId = await requireVerifiedCollegeId(req);
      await assertCollegeOwnsStudentIds(collegeId, [studentId]);
    } else if (req.user?.role !== 'admin') {
      return errorResponse(res, 'Forbidden: insufficient permissions', 403);
    }

    if (approved === undefined || approved === null) {
      return errorResponse(res, '"approved" field (true/false) is required', 400);
    }

    const userId = req.user?.authUserId || req.user?.id || null;
    const result = await setEligibilityService(driveId, studentId, Boolean(approved), userId);
    return successResponse(res, result, `Student eligibility ${approved ? 'approved' : 'rejected'}`);
  } catch (err) {
    next(err);
  }
};

// GET /api/placement-drives/:id/nominations
export const getDriveNominations = async (req, res, next) => {
  try {
    const access = await authorizePlacementDriveAccess(req, req.params.id, {
      mode: 'tenant_nomination',
    });
    const collegeId = access.role === 'college' ? access.collegeId : null;
    const { nominations, pagination } = await getDriveNominationsService(
      req.params.id,
      req.query,
      collegeId
    );
    return paginatedResponse(res, nominations, pagination, 'Drive nominations fetched successfully');
  } catch (err) {
    next(err);
  }
};

// POST /api/placement-drives/:id/nominate
// Body: { studentIds: number[] }
export const nominateStudents = async (req, res, next) => {
  try {
    const driveId = req.params.id;
    const { studentIds } = req.body;

    if (!Array.isArray(studentIds) || studentIds.length === 0) {
      return errorResponse(res, 'studentIds must be a non-empty array', 400);
    }

    if (req.user?.role === 'college') {
      const collegeId = await requireVerifiedCollegeId(req);
      await assertCollegeOwnsStudentIds(collegeId, studentIds);
    } else if (req.user?.role !== 'admin') {
      return errorResponse(res, 'Forbidden: insufficient permissions', 403);
    }

    const nominatedBy = req.user?.authUserId || req.user?.id || null;
    const result = await nominateStudentsService(driveId, studentIds, nominatedBy);

    return successResponse(
      res,
      {
        nominated: result.inserted.length,
        skipped: result.skipped.length,
        details: result,
      },
      `${result.inserted.length} student(s) nominated successfully`,
      201
    );
  } catch (err) {
    next(err);
  }
};

// PUT /api/placement-drives/:id/shortlist
// Body: { studentIds: number[] }
export const shortlistStudents = async (req, res, next) => {
  try {
    const driveId = req.params.id;
    const { studentIds } = req.body;

    if (!Array.isArray(studentIds) || studentIds.length === 0) {
      return errorResponse(res, 'studentIds must be a non-empty array', 400);
    }

    const access = await authorizePlacementDriveAccess(req, driveId, {
      mode: 'tenant_nomination',
    });
    if (access.role === 'college') {
      await assertCollegeOwnsStudentIds(access.collegeId, studentIds);
    }

    const shortlistedBy = req.user?.authUserId || req.user?.id || null;
    const result = await shortlistStudentsService(driveId, studentIds, shortlistedBy);

    return successResponse(
      res,
      {
        shortlisted: result.shortlisted.length,
        skipped: result.skipped.length,
        details: result,
      },
      `${result.shortlisted.length} student(s) shortlisted successfully`
    );
  } catch (err) {
    next(err);
  }
};
