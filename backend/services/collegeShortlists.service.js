import {
  getShortlistedStudents,
  updateShortlist,
  removeShortlistedStudent,
  bulkCreateShortlists,
} from '../models/collegeShortlists.model.js'
import { getPagination, getPaginationMeta } from '../utils/pagination.js'

export const getShortlistedStudentsService = async (query, collegeId = null) => {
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

export const getCompanyShortlistService = async (companyId, query, collegeId = null) => {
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

export const updateShortlistService = async (id, data) => {
  const updated = await updateShortlist(id, data)
  if (!updated) throw new Error('Shortlist entry not found')
  return updated
}

export const removeShortlistedStudentService = async (id) => {
  const removed = await removeShortlistedStudent(id)
  if (!removed) throw new Error('Shortlist entry not found')
  return removed
}

export const bulkShortlistStudentsService = async (data) => {
  const {
    student_ids = [],
    nomination_ids = [],
    company_id,
    company_name,
    round = 'Round 1',
    remarks = 'Bulk Shortlisted',
  } = data;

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