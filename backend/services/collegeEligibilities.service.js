import {
  getEligibleStudents,
  checkEligibility,
  getEligibleDepartments,
  getEligibleBatches,
} from '../models/collegeEligibilities.model.js';
import { getPagination, getPaginationMeta } from '../utils/pagination.js';

import { pool } from '../config/db.js';

// collegeId is forwarded from the JWT so each college only sees its own students
export const getEligibleStudentsService = async (query, collegeId, executor = pool) => {
  if (!collegeId) {
    const error = new Error('College tenant context is required');
    error.statusCode = 403;
    throw error;
  }
  const { page, limit, offset } = getPagination(query);
  const { department, batch, driveId, drive_id } = query;
  const drive = driveId || drive_id;
  const { rows, total } = await getEligibleStudents({
    department,
    batch,
    collegeId,
    driveId: drive,
    limit,
    offset,
  });
  return {
    students: rows,
    pagination: getPaginationMeta(total, page, limit),
  };
};

export const checkEligibilityService = async (studentId, collegeId, executor = pool) => {
  if (!collegeId) {
    const error = new Error('College tenant context is required');
    error.statusCode = 403;
    throw error;
  }
  return await checkEligibility(studentId, collegeId, executor);
};

export const getEligibleDepartmentsService = async (collegeId) => {
  if (!collegeId) {
    const error = new Error('College tenant context is required');
    error.statusCode = 403;
    throw error;
  }
  return await getEligibleDepartments(collegeId);
};

export const getEligibleBatchesService = async (collegeId) => {
  if (!collegeId) {
    const error = new Error('College tenant context is required');
    error.statusCode = 403;
    throw error;
  }
  return await getEligibleBatches(collegeId);
};

// createEligibleStudentService intentionally removed —
// eligible_students is now a view; students auto-appear when added to students table.
