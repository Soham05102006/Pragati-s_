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
  const { company_id, drive_id, driveId, status } = query
  const { rows, total } = await getShortlistedStudents({
    company_id,
    drive_id: drive_id || driveId,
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
  const { drive_id, driveId, status } = query
  const { rows, total } = await getShortlistedStudents({
    company_id: companyId,
    drive_id: drive_id || driveId,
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

  const normalizedStatus = String(data.status || '').trim();
  const statusLower = normalizedStatus.toLowerCase();
  if (['selected', 'rejected', 'shortlisted'].includes(statusLower)) {
    const nominationTargetStatus =
      statusLower === 'selected' ? 'Selected' : statusLower === 'rejected' ? 'Rejected' : 'Shortlisted';
    // Keep existing nominations in sync without inserting duplicate rows
    if (updated.nomination_id) {
      await executor.query(
        'UPDATE student_nominations SET status = $1, updated_at = NOW() WHERE id = $2',
        [nominationTargetStatus, updated.nomination_id]
      );
    } else if (updated.student_id && updated.company_id) {
      await executor.query(
        'UPDATE student_nominations SET status = $1, updated_at = NOW() WHERE student_id = $2 AND company_id = $3',
        [nominationTargetStatus, updated.student_id, updated.company_id]
      );
    }

    // Keep student_drive_progress in sync for Student/Company portals when the table exists
    let hasSdpTable = false;
    try {
      const tblRes = await executor.query(
        `SELECT 1 FROM information_schema.tables
         WHERE table_schema = current_schema() AND table_name = 'student_drive_progress'
         LIMIT 1`
      );
      hasSdpTable = tblRes?.rows?.length > 0;
    } catch {
      hasSdpTable = false;
    }

    if (hasSdpTable && updated.student_id && updated.company_id && !String(updated.id || '').startsWith('sdp_')) {
      const targetSdpStage = nominationTargetStatus;
      const targetCurrentStage = nominationTargetStatus === 'Shortlisted' ? 'shortlist' : 'selection';
      await executor.query(
        `UPDATE student_drive_progress sdp
         SET stage = $1,
             current_stage = $2,
             stage_updated_at = NOW()
         FROM recruitment_drives rd
         WHERE rd.id = sdp.drive_id
           AND sdp.student_id = $3
           AND COALESCE(sdp.company_id, rd.company_id) = $4`,
        [targetSdpStage, targetCurrentStage, updated.student_id, updated.company_id]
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
