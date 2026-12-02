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
  const { status, company_id, driveId, drive_id } = query;
  const { rows, total } = await getAllNominations({
    status,
    company_id,
    drive_id: driveId || drive_id,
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

  const targetDriveId = data.drive_id || data.driveId;
  let targetCompanyId = company_id || data.companyId;
  let targetCompanyName = company_name || data.companyName;
  let targetRole = role;
  let targetPackage = pkg;

  if (targetDriveId) {
    const driveRes = await executor.query(
      'SELECT id, company, role, package FROM placement_drives WHERE id = $1',
      [targetDriveId]
    );
    if (driveRes.rows.length > 0) {
      const drive = driveRes.rows[0];
      if (!targetCompanyName) targetCompanyName = drive.company;
      if (!targetRole) targetRole = drive.role;
      if (!targetPackage) targetPackage = drive.package;
    }
  }

  if (targetCompanyName && (!targetCompanyId || isNaN(Number(targetCompanyId)))) {
    const compRes = await executor.query(
      'SELECT id FROM companies WHERE LOWER(TRIM(name)) = LOWER(TRIM($1)) LIMIT 1',
      [targetCompanyName]
    );
    if (compRes.rows.length > 0) {
      targetCompanyId = compRes.rows[0].id;
    }
  }

  if (!targetCompanyId || isNaN(Number(targetCompanyId))) {
    const err = new Error('Company is required for nomination');
    err.statusCode = 400;
    throw err;
  }
  const companyRes = await executor.query('SELECT id, name FROM companies WHERE id = $1', [targetCompanyId]);
  if (companyRes.rows.length === 0) {
    const err = new Error('Selected company does not exist');
    err.statusCode = 400;
    throw err;
  }
  targetCompanyName = companyRes.rows[0].name;
  if (!targetRole) targetRole = 'Associate';

  let numericPackage = 0;
  if (targetPackage !== undefined && targetPackage !== null) {
    const parsed = parseFloat(String(targetPackage).replace(/[^0-9.]/g, ''));
    if (!isNaN(parsed)) {
      numericPackage = parsed;
    }
  }

  if (targetDriveId) {
    await executor.query(
      `INSERT INTO drive_nominations (drive_id, student_id, nominated_by, status, remarks)
       VALUES ($1, $2, $3, 'Nominated', $4)
       ON CONFLICT (drive_id, student_id) DO NOTHING`,
      [targetDriveId, student_id, nominated_by, remarks || null]
    );
  }

  const nomination = await createNomination({
    student_id,
    company_id: Number(targetCompanyId),
    company_name: targetCompanyName,
    role: targetRole,
    package: numericPackage,
    nominated_by,
    remarks,
    college_id: targetCollegeId,
    drive_id: targetDriveId ? Number(targetDriveId) : null,
  }, executor);
  return nomination;
};

export const updateNominationService = async (id, data, collegeId, executor = pool) => {
  if (!collegeId) {
    const error = new Error('College tenant context is required');
    error.statusCode = 403;
    throw error;
  }

  // Parse numeric package
  let numericPackage = undefined;
  const rawPkg = data.package ?? data.pkg;
  if (rawPkg !== undefined && rawPkg !== null && rawPkg !== '') {
    const parsed = parseFloat(String(rawPkg).replace(/[^0-9.]/g, ''));
    if (!isNaN(parsed)) {
      numericPackage = parsed;
    }
  }

  // Resolve company_id if company_name changed
  let companyId = data.company_id || data.companyId;
  const companyName = data.company_name || data.companyName || data.company;
  if (companyName && (!companyId || isNaN(Number(companyId)))) {
    const compRes = await executor.query(
      'SELECT id FROM companies WHERE LOWER(TRIM(name)) = LOWER(TRIM($1)) LIMIT 1',
      [companyName.trim()]
    );
    if (compRes.rows.length > 0) {
      companyId = compRes.rows[0].id;
    }
  }

  const updatePayload = {
    company_name: companyName ? companyName.trim() : undefined,
    company_id: companyId ? Number(companyId) : undefined,
    role: data.role ? data.role.trim() : undefined,
    package: numericPackage,
    status: data.status,
    remarks: data.remarks !== undefined ? data.remarks : undefined,
  };

  const updated = await updateNominationWithShortlist(id, updatePayload, collegeId, executor);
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
  let {
    student_ids: rawStudentIds = [],
    college_id,
    company_id,
    company_name,
    drive_id,
    driveId,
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

  const targetDriveId = drive_id || driveId;

  // Resolve drive info if drive is selected
  if (targetDriveId) {
    const driveRes = await executor.query(
      'SELECT id, company, role, package FROM placement_drives WHERE id = $1',
      [targetDriveId]
    );
    if (driveRes.rows.length > 0) {
      const drive = driveRes.rows[0];
      if (!company_name) company_name = drive.company;
      if (!role) role = drive.role;
      if (!pkg) pkg = drive.package;
      if (!company_id) company_id = drive.id;
    }
  }

  // If company_name is known, attempt to find matching company in companies table
  if (company_name && (!company_id || isNaN(Number(company_id)))) {
    const compRes = await executor.query(
      'SELECT id FROM companies WHERE LOWER(TRIM(name)) = LOWER(TRIM($1)) LIMIT 1',
      [company_name]
    );
    if (compRes.rows.length > 0) {
      company_id = compRes.rows[0].id;
    }
  }

  // Safe defaults if still missing
  if (!company_id) company_id = targetDriveId || 1;
  if (!company_name) company_name = 'Campus Recruitment';
  if (!role) role = 'Associate';

  // Sanitize package decimal value
  let numericPackage = 0;
  if (pkg !== undefined && pkg !== null) {
    const parsed = parseFloat(String(pkg).replace(/[^0-9.]/g, ''));
    if (!isNaN(parsed)) {
      numericPackage = parsed;
    }
  }

  // If drive is specified, also populate drive_nominations so drive-scoped queries reflect nominations
  if (targetDriveId) {
    await executor.query(
      `INSERT INTO drive_nominations (drive_id, student_id, nominated_by, status, remarks)
       SELECT $1, unnest($2::int[]), $3, 'Nominated', $4
       ON CONFLICT (drive_id, student_id) DO NOTHING`,
      [targetDriveId, student_ids, nominated_by, remarks || null]
    );
  }

  const results = await bulkCreateNominations({
    student_ids,
    company_id: Number(company_id),
    company_name,
    role,
    package: numericPackage,
    nominated_by,
    remarks,
    college_id: targetCollegeId,
    drive_id: targetDriveId ? Number(targetDriveId) : null,
  }, executor);

  return {
    totalNominated: results.length,
    nominations: results,
  };
};
