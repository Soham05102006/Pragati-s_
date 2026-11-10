import {
  getAllNominations,
  getNominationById,
  getNominationByIdScoped,
  createNomination,
  bulkCreateNominations,
  updateNomination,
  updateNominationWithShortlist,
  deleteNomination,
  getNominatedStudents,
} from '../models/collegeNominations.model.js'
import { checkEligibility } from '../models/collegeEligibilities.model.js'
import { pool } from '../config/db.js'
import { getPagination, getPaginationMeta } from '../utils/pagination.js'
import { normalizeAndValidateIds } from '../utils/idValidator.js'

export const getStudentsService = async (query, collegeId, executor = pool) => {
  if (!collegeId) {
    const error = new Error('College tenant context is required');
    error.statusCode = 403;
    throw error;
  }

  const { page, limit, offset } = getPagination(query);
  const { status, company_id } = query;
  const { rows, total } = await getAllNominations({
    status,
    company_id,
    college_id: collegeId,
    limit,
    offset,
  }, executor);
  return {
    nominations: rows,
    pagination: getPaginationMeta(total, page, limit),
  };
};

export const getNominationByIdService = async (id, collegeId, executor = pool) => {
  if (!collegeId) {
    const error = new Error('College tenant context is required');
    error.statusCode = 403;
    throw error;
  }
  return await getNominationByIdScoped(id, collegeId, executor);
};

export const nominateStudentService = async (data, executor = pool) => {
  const {
    student_id,
    college_id,
    company_id,
    company_name,
    role,
    package: pkg,
    nominated_by,
    remarks
  } = data;

  const targetCollegeId = college_id || data.collegeId;
  if (!targetCollegeId) {
    const error = new Error('College tenant context is required');
    error.statusCode = 403;
    throw error;
  }

  // Verify student exists and belongs to this college
  const studentRes = await executor.query('SELECT id, college_id FROM students WHERE id = $1', [student_id]);
  if (studentRes.rows.length === 0) {
    const err = new Error('Student not found');
    err.statusCode = 404;
    throw err;
  }
  if (Number(studentRes.rows[0].college_id) !== Number(targetCollegeId)) {
    const err = new Error('Unauthorized: student belongs to another college');
    err.statusCode = 403;
    throw err;
  }

  const eligible = await checkEligibility(student_id, targetCollegeId, executor);
  if (!eligible) {
    const err = new Error('Student is not eligible for nomination');
    err.statusCode = 400;
    throw err;
  }

  const nomination = await createNomination({
    student_id,
    company_id,
    company_name,
    role,
    package: pkg,
    nominated_by,
    remarks,
    college_id: targetCollegeId,
  }, executor);
  return nomination;
};

export const updateNominationService = async (id, data, collegeId, executor = pool) => {
  if (!collegeId) {
    const error = new Error('College tenant context is required');
    error.statusCode = 403;
    throw error;
  }

  const updated = await updateNominationWithShortlist(id, data, collegeId, executor);
  if (!updated) {
    const existing = await getNominationById(id, executor);
    if (existing) {
      const err = new Error('Unauthorized: nomination belongs to another college');
      err.statusCode = 403;
      throw err;
    }
    const err = new Error('Nomination not found');
    err.statusCode = 404;
    throw err;
  }

  return updated;
};

export const removeNominationService = async (id, collegeId, executor = pool) => {
  if (!collegeId) {
    const error = new Error('College tenant context is required');
    error.statusCode = 403;
    throw error;
  }

  const deleted = await deleteNomination(id, collegeId, executor);
  if (!deleted) {
    const existing = await getNominationById(id, executor);
    if (existing) {
      const err = new Error('Unauthorized: nomination belongs to another college');
      err.statusCode = 403;
      throw err;
    }
    const err = new Error('Nomination not found');
    err.statusCode = 404;
    throw err;
  }

  return deleted;
};

export const getNominatedStudentsService = async (company_id, collegeId, executor = pool) => {
  if (!collegeId) {
    const error = new Error('College tenant context is required');
    error.statusCode = 403;
    throw error;
  }
  return await getNominatedStudents(company_id, collegeId, executor);
};

export const bulkNominateStudentsService = async (data, executor = pool) => {
  const {
    student_ids: rawStudentIds = [],
    college_id,
    company_id,
    company_name,
    role,
    package: pkg,
    nominated_by,
    remarks,
  } = data;

  const targetCollegeId = college_id || data.collegeId;
  if (!targetCollegeId) {
    const error = new Error('College tenant context is required');
    error.statusCode = 403;
    throw error;
  }

  const student_ids = normalizeAndValidateIds(rawStudentIds, 'student_ids');

  if (student_ids.length === 0) {
    const error = new Error('student_ids array is required and must not be empty');
    error.statusCode = 400;
    throw error;
  }

  // Pre-validate all students belong to the target college
  const studentsRes = await executor.query(
    'SELECT id, college_id FROM students WHERE id = ANY($1::int[])',
    [student_ids]
  );
  const foundMap = new Map(studentsRes.rows.map(r => [r.id, r.college_id]));

  for (const sid of student_ids) {
    if (!foundMap.has(sid)) {
      const err = new Error(`Student ID ${sid} not found`);
      err.statusCode = 404;
      throw err;
    }
    if (Number(foundMap.get(sid)) !== Number(targetCollegeId)) {
      const err = new Error(`Unauthorized: Student ID ${sid} belongs to another college`);
      err.statusCode = 403;
      throw err;
    }
  }

  const results = await bulkCreateNominations({
    student_ids,
    company_id,
    company_name,
    role,
    package: pkg,
    nominated_by,
    remarks,
    college_id: targetCollegeId,
  }, executor);

  return {
    totalNominated: results.length,
    nominations: results,
  };
};
