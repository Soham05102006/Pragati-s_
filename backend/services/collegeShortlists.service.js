import {
  getShortlistedStudents,
  getShortlistById,
  getShortlistByIdScoped,
  updateShortlist,
  removeShortlistedStudent,
  bulkCreateShortlists,
} from '../models/collegeShortlists.model.js'
import { pool } from '../config/db.js'
import { getPagination, getPaginationMeta } from '../utils/pagination.js'
import { normalizeAndValidateIds } from '../utils/idValidator.js'

export const getShortlistedStudentsService = async (query, collegeId, executor = pool) => {
  if (!collegeId) {
    const error = new Error('College tenant context is required');
    error.statusCode = 403;
    throw error;
  }
  const { page, limit, offset } = getPagination(query)
  const { company_id, status } = query
  const { rows, total } = await getShortlistedStudents({
    company_id,
    college_id: collegeId,
    status,
    limit,
    offset,
  }, executor)
  return {
    shortlists: rows,
    pagination: getPaginationMeta(total, page, limit),
  }
}

export const getShortlistByIdService = async (id, collegeId, executor = pool) => {
  if (!collegeId) {
    const error = new Error('College tenant context is required');
    error.statusCode = 403;
    throw error;
  }
  return await getShortlistByIdScoped(id, collegeId, executor);
}

export const getCompanyShortlistService = async (companyId, query, collegeId, executor = pool) => {
  if (!collegeId) {
    const error = new Error('College tenant context is required');
    error.statusCode = 403;
    throw error;
  }
  const { page, limit, offset } = getPagination(query)
  const { rows, total } = await getShortlistedStudents({
    company_id: companyId,
    college_id: collegeId,
    limit,
    offset,
  }, executor)
  return {
    shortlists: rows,
    pagination: getPaginationMeta(total, page, limit),
  }
}

export const updateShortlistService = async (id, data, collegeId, executor = pool) => {
  if (!collegeId) {
    const error = new Error('College tenant context is required');
    error.statusCode = 403;
    throw error;
  }

  const updated = await updateShortlist(id, data, collegeId, executor);
  if (!updated) {
    const existing = await getShortlistById(id, executor);
    if (existing) {
      const err = new Error('Unauthorized: shortlist entry belongs to another college');
      err.statusCode = 403;
      throw err;
    }
    const err = new Error('Shortlist entry not found');
    err.statusCode = 404;
    throw err;
  }

  if (String(data.status || '').toLowerCase() === 'selected') {
    // Keep the nomination in sync: by linked nomination id when present,
    // otherwise by the student + company pair (unique in student_nominations).
    if (updated.nomination_id) {
      await executor.query(
        "UPDATE student_nominations SET status = 'Selected', updated_at = NOW() WHERE id = $1",
        [updated.nomination_id]
      );
    } else if (updated.student_id && updated.company_id) {
      await executor.query(
        "UPDATE student_nominations SET status = 'Selected', updated_at = NOW() WHERE student_id = $1 AND company_id = $2",
        [updated.student_id, updated.company_id]
      );
    }
  }

  return updated;
}

export const removeShortlistedStudentService = async (id, collegeId, executor = pool) => {
  if (!collegeId) {
    const error = new Error('College tenant context is required');
    error.statusCode = 403;
    throw error;
  }

  const removed = await removeShortlistedStudent(id, collegeId, executor);
  if (!removed) {
    const existing = await getShortlistById(id, executor);
    if (existing) {
      const err = new Error('Unauthorized: shortlist entry belongs to another college');
      err.statusCode = 403;
      throw err;
    }
    const err = new Error('Shortlist entry not found');
    err.statusCode = 404;
    throw err;
  }

  return removed;
}

export const bulkShortlistStudentsService = async (data, executor = pool) => {
  const {
    student_ids: rawStudentIds = [],
    nomination_ids: rawNominationIds = [],
    college_id,
    company_id,
    company_name,
    round = 'Round 1',
    remarks = 'Bulk Shortlisted',
  } = data;

  const targetCollegeId = college_id || data.collegeId;
  if (!targetCollegeId) {
    const error = new Error('College tenant context is required');
    error.statusCode = 403;
    throw error;
  }

  const nomination_ids = rawNominationIds && rawNominationIds.length > 0
    ? normalizeAndValidateIds(rawNominationIds, 'nomination_ids')
    : [];

  const student_ids = rawStudentIds && rawStudentIds.length > 0
    ? normalizeAndValidateIds(rawStudentIds, 'student_ids')
    : [];

  if (nomination_ids.length === 0 && student_ids.length === 0) {
    const error = new Error('Either student_ids or nomination_ids must be provided');
    error.statusCode = 400;
    throw error;
  }

  // Strict tenant verification: verify each nomination belongs to target college
  if (nomination_ids.length > 0) {
    const nomRes = await executor.query(
      `SELECT sn.id, COALESCE(sn.college_id, s.college_id) AS college_id
       FROM student_nominations sn
       LEFT JOIN students s ON s.id = sn.student_id
       WHERE sn.id = ANY($1::int[])`,
      [nomination_ids]
    );
    const nomMap = new Map(nomRes.rows.map(r => [r.id, r.college_id]));

    for (const nomId of nomination_ids) {
      if (!nomMap.has(nomId)) {
        const err = new Error(`Nomination ID ${nomId} not found`);
        err.statusCode = 404;
        throw err;
      }
      if (Number(nomMap.get(nomId)) !== Number(targetCollegeId)) {
        const err = new Error(`Unauthorized: Nomination ID ${nomId} belongs to another college`);
        err.statusCode = 403;
        throw err;
      }
    }
  }

  // Strict tenant verification: verify each student belongs to target college
  if (student_ids.length > 0) {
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
  }

  const results = await bulkCreateShortlists({
    student_ids,
    nomination_ids,
    company_id,
    company_name,
    round,
    remarks,
    college_id: targetCollegeId,
  }, executor);

  return {
    totalShortlisted: results.length,
    shortlists: results,
  };
};
