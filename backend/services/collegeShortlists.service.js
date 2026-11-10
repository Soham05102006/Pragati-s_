import {
  getShortlistedStudents,
  getShortlistById,
  updateShortlist,
  removeShortlistedStudent,
  bulkCreateShortlists,
} from '../models/collegeShortlists.model.js'
import { pool } from '../config/db.js'
import { getPagination, getPaginationMeta } from '../utils/pagination.js'

export const getShortlistedStudentsService = async (query, collegeId) => {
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
  })
  return {
    shortlists: rows,
    pagination: getPaginationMeta(total, page, limit),
  }
}

export const getCompanyShortlistService = async (companyId, query, collegeId) => {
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
  })
  return {
    shortlists: rows,
    pagination: getPaginationMeta(total, page, limit),
  }
}

export const updateShortlistService = async (id, data, collegeId) => {
  if (!collegeId) {
    const error = new Error('College tenant context is required');
    error.statusCode = 403;
    throw error;
  }

  const existing = await getShortlistById(id);
  if (!existing) {
    const err = new Error('Shortlist entry not found');
    err.statusCode = 404;
    throw err;
  }

  if (Number(existing.college_id) !== Number(collegeId)) {
    const err = new Error('Unauthorized: shortlist entry belongs to another college');
    err.statusCode = 403;
    throw err;
  }

  const updated = await updateShortlist(id, data)
  return updated
}

export const removeShortlistedStudentService = async (id, collegeId) => {
  if (!collegeId) {
    const error = new Error('College tenant context is required');
    error.statusCode = 403;
    throw error;
  }

  const existing = await getShortlistById(id);
  if (!existing) {
    const err = new Error('Shortlist entry not found');
    err.statusCode = 404;
    throw err;
  }

  if (Number(existing.college_id) !== Number(collegeId)) {
    const err = new Error('Unauthorized: shortlist entry belongs to another college');
    err.statusCode = 403;
    throw err;
  }

  const removed = await removeShortlistedStudent(id)
  return removed
}

export const bulkShortlistStudentsService = async (data) => {
  const {
    student_ids = [],
    nomination_ids = [],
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

  // Strict tenant verification
  if (nomination_ids.length > 0) {
    const nomRes = await pool.query(
      `SELECT sn.id, s.college_id
       FROM student_nominations sn
       JOIN students s ON s.id = sn.student_id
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

  if (student_ids.length > 0) {
    const studentsRes = await pool.query(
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
  });

  return {
    totalShortlisted: results.length,
    shortlists: results,
  };
};