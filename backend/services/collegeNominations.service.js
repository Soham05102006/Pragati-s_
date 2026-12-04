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
import { sendNotification } from './notification.service.js'

const runInTransactionIfPool = async (executor, fn) => {
  if (executor && typeof executor.totalCount === 'number') {
    const client = await executor.connect();
    try {
      await client.query('BEGIN');
      const res = await fn(client);
      await client.query('COMMIT');
      return res;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
  return fn(executor);
};

const syncNominationToDriveProgress = async (
  db,
  { studentIds, companyId, collegeId, driveId, recruitmentDriveId = null, isPlacementDrive = false, role }
) => {
  if (!companyId || !Array.isArray(studentIds) || studentIds.length === 0) return null;

  let resolvedDriveId = null;
  const explicitRecDriveId = recruitmentDriveId || (!isPlacementDrive ? driveId : null);

  if (explicitRecDriveId) {
    const directRes = await db.query(
      `SELECT id FROM recruitment_drives WHERE id = $1 AND company_id = $2 LIMIT 1`,
      [Number(explicitRecDriveId), Number(companyId)],
    );
    resolvedDriveId = directRes.rows[0]?.id ?? null;
  }

  if (!resolvedDriveId) {
    const cleanRole = role ? String(role).trim() : '';
    if (cleanRole && cleanRole.toLowerCase() !== 'associate') {
      const roleMatchRes = await db.query(
        `SELECT id
         FROM recruitment_drives
         WHERE company_id = $1
           AND LOWER(COALESCE(status, 'active')) = 'active'
           AND COALESCE(frozen, false) = false
           AND (LOWER(COALESCE(job_title, '')) = LOWER($2) OR LOWER(COALESCE(title, '')) = LOWER($2))
         ORDER BY created_at DESC, id DESC
         LIMIT 1`,
        [Number(companyId), cleanRole],
      );
      resolvedDriveId = roleMatchRes.rows[0]?.id ?? null;
    } else {
      const singleActiveRes = await db.query(
        `SELECT id
         FROM recruitment_drives
         WHERE company_id = $1
           AND LOWER(COALESCE(status, 'active')) = 'active'
           AND COALESCE(frozen, false) = false
         ORDER BY created_at DESC, id DESC
         LIMIT 2`,
        [Number(companyId)],
      );
      if (singleActiveRes.rows.length === 1) {
        resolvedDriveId = singleActiveRes.rows[0].id;
      }
    }
  }

  if (!resolvedDriveId) return null;

  await db.query(
    `INSERT INTO student_drive_progress (
       student_id, drive_id, company_id, college_id, stage, current_stage, created_at, updated_at
     )
     SELECT sid, $2, $3, $4, 'nominated', 'application', NOW(), NOW()
     FROM unnest($1::int[]) AS sid
     WHERE NOT EXISTS (
       SELECT 1 FROM student_drive_progress sdp
       WHERE sdp.student_id = sid AND sdp.drive_id = $2
     )`,
    [studentIds.map(Number), Number(resolvedDriveId), Number(companyId), Number(collegeId)],
  );

  // If a previously rejected/declined candidate is explicitly re-nominated, reopen application stage
  await db.query(
    `UPDATE student_drive_progress
     SET stage = 'nominated',
         current_stage = 'application',
         stage_updated_at = NOW(),
         updated_at = NOW()
     WHERE student_id = ANY($1::int[])
       AND drive_id = $2
       AND LOWER(COALESCE(stage, '')) IN ('rejected', 'declined', 'revoked', 'expired', 'withdrawn')`,
    [studentIds.map(Number), Number(resolvedDriveId)],
  );

  return Number(resolvedDriveId);
};

const notifyNominationParticipants = async ({ studentIds, companyId, companyName, role }) => {
  try {
    const [studentUsersRes, companyUserRes] = await Promise.all([
      pool.query(
        `SELECT user_id FROM students WHERE id = ANY($1::int[]) AND user_id IS NOT NULL`,
        [studentIds.map(Number)],
      ),
      pool.query(
        `SELECT user_id FROM companies WHERE id = $1 AND user_id IS NOT NULL LIMIT 1`,
        [Number(companyId)],
      ),
    ]);

    const studentUserIds = studentUsersRes.rows.map((r) => Number(r.user_id)).filter((id) => Number.isInteger(id) && id > 0);
    if (studentUserIds.length > 0) {
      await sendNotification({
        userIds: studentUserIds,
        title: `Campus Nomination: ${companyName}`,
        message: `Your college nominated you for ${role || 'a placement role'} at ${companyName}.`,
        type: 'platform_announcement',
        linkUrl: '/student/placement',
        sendEmail: false,
        sendPush: false,
      });
    }

    const companyUserId = companyUserRes.rows[0]?.user_id ? Number(companyUserRes.rows[0].user_id) : null;
    if (companyUserId) {
      await sendNotification({
        userIds: [companyUserId],
        title: `New College Nomination (${studentIds.length})`,
        message: `${studentIds.length} student(s) were nominated for ${role || 'your placement drive'}.`,
        type: 'platform_announcement',
        linkUrl: '/company/candidates',
        sendEmail: false,
        sendPush: false,
      });
    }
  } catch (err) {
    console.warn('Nomination notification failed:', err.message);
  }
};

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

  const rawDriveVal = data.drive_id || data.driveId;
  const isRecDriveStr = typeof rawDriveVal === 'string' && rawDriveVal.trim().startsWith('rec_');
  const targetDriveId = isRecDriveStr ? null : rawDriveVal;
  const targetRecruitmentDriveId =
    data.recruitment_drive_id ||
    data.recruitmentDriveId ||
    (isRecDriveStr ? Number(rawDriveVal.trim().slice(4)) : null);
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
  } else if (targetRecruitmentDriveId) {
    const recDriveRes = await executor.query(
      `SELECT rd.id, rd.company_id, COALESCE(NULLIF(TRIM(rd.job_title), ''), rd.title) AS role, rd.salary_package AS package, c.name AS company_name
       FROM recruitment_drives rd
       LEFT JOIN companies c ON c.id = rd.company_id
       WHERE rd.id = $1`,
      [Number(targetRecruitmentDriveId)]
    );
    if (recDriveRes.rows.length > 0) {
      const recDrive = recDriveRes.rows[0];
      if (!targetCompanyId || isNaN(Number(targetCompanyId)) || Number(targetCompanyId) <= 0) {
        targetCompanyId = recDrive.company_id;
      }
      if (!targetCompanyName) targetCompanyName = recDrive.company_name;
      if (!targetRole) targetRole = recDrive.role;
      if (!targetPackage) targetPackage = recDrive.package;
    }
  }

  if (targetCompanyName && (!targetCompanyId || isNaN(Number(targetCompanyId)) || Number(targetCompanyId) <= 0)) {
    const compRes = await executor.query(
      'SELECT id FROM companies WHERE LOWER(TRIM(name)) = LOWER(TRIM($1)) LIMIT 1',
      [targetCompanyName]
    );
    if (compRes.rows.length > 0) {
      targetCompanyId = compRes.rows[0].id;
    }
  }

  if (!targetCompanyId || isNaN(Number(targetCompanyId)) || Number(targetCompanyId) <= 0) {
    const err = new Error('Company is required for nomination');
    err.statusCode = 400;
    throw err;
  }
  const companyRes = await executor.query('SELECT id, name FROM companies WHERE id = $1', [Number(targetCompanyId)]);
  if (companyRes.rows.length === 0) {
    const err = new Error('Selected company does not exist');
    err.statusCode = 400;
    throw err;
  }
  targetCompanyName = companyRes.rows[0].name;
  if (!targetRole) targetRole = 'Associate';

  // Guard against duplicate active nominations without blocking re-nominations for Rejected/Withdrawn entries
  if (targetRecruitmentDriveId) {
    const existingDriveProg = await executor.query(
      `SELECT id, stage
       FROM student_drive_progress
       WHERE student_id = $1 AND drive_id = $2
       LIMIT 1`,
      [Number(student_id), Number(targetRecruitmentDriveId)]
    );
    if (existingDriveProg.rows.length > 0) {
      const existingStage = String(existingDriveProg.rows[0].stage || '').toLowerCase();
      if (!['rejected', 'declined', 'revoked', 'expired', 'withdrawn'].includes(existingStage)) {
        const dupErr = new Error('Student is already nominated or registered for this placement drive');
        dupErr.statusCode = 409;
        throw dupErr;
      }
    }
  } else {
    const existingNomRes = await executor.query(
      `SELECT id, status
       FROM student_nominations
       WHERE student_id = $1 AND company_id = $2
       LIMIT 1`,
      [Number(student_id), Number(targetCompanyId)]
    );
    if (existingNomRes.rows.length > 0) {
      const existingNomStatus = String(existingNomRes.rows[0].status || '').toLowerCase();
      if (!['rejected', 'withdrawn'].includes(existingNomStatus)) {
        const dupErr = new Error('Student is already nominated for this company');
        dupErr.statusCode = 409;
        throw dupErr;
      }
    }
  }

  let numericPackage = 0;
  if (targetPackage !== undefined && targetPackage !== null) {
    const parsed = parseFloat(String(targetPackage).replace(/[^0-9.]/g, ''));
    if (!isNaN(parsed)) {
      numericPackage = parsed;
    }
  }

  const nomination = await runInTransactionIfPool(executor, async (db) => {
    let placementDriveId = null;
    if (targetDriveId) {
      const pdCheck = await db.query('SELECT id FROM placement_drives WHERE id = $1 LIMIT 1', [targetDriveId]);
      if (pdCheck.rows.length > 0) {
        placementDriveId = Number(pdCheck.rows[0].id);
        await db.query(
          `INSERT INTO drive_nominations (drive_id, student_id, nominated_by, status, remarks)
           VALUES ($1, $2, $3, 'Nominated', $4)
           ON CONFLICT (drive_id, student_id) DO NOTHING`,
          [placementDriveId, student_id, nominated_by, remarks || null]
        );
      }
    }

    const created = await createNomination({
      student_id,
      company_id: Number(targetCompanyId),
      company_name: targetCompanyName,
      role: targetRole,
      package: numericPackage,
      nominated_by,
      remarks,
      college_id: targetCollegeId,
      drive_id: placementDriveId,
    }, db);

    await syncNominationToDriveProgress(db, {
      studentIds: [Number(student_id)],
      companyId: Number(targetCompanyId),
      collegeId: Number(targetCollegeId),
      driveId: targetDriveId ? Number(targetDriveId) : null,
      recruitmentDriveId: targetRecruitmentDriveId ? Number(targetRecruitmentDriveId) : null,
      isPlacementDrive: Boolean(placementDriveId),
      role: targetRole,
    });

    return created;
  });

  await notifyNominationParticipants({
    studentIds: [Number(student_id)],
    companyId: Number(targetCompanyId),
    companyName: targetCompanyName,
    role: targetRole,
  });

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

  const targetDriveId =
    typeof (drive_id || driveId) === 'string' && String(drive_id || driveId).startsWith('rec_')
      ? null
      : (drive_id || driveId);
  const targetRecruitmentDriveId =
    data.recruitment_drive_id ||
    data.recruitmentDriveId ||
    (typeof (drive_id || driveId) === 'string' && String(drive_id || driveId).startsWith('rec_')
      ? Number(String(drive_id || driveId).slice(4))
      : null);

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
  } else if (targetRecruitmentDriveId) {
    const recDriveRes = await executor.query(
      `SELECT rd.id, rd.company_id, COALESCE(NULLIF(TRIM(rd.job_title), ''), rd.title) AS role, rd.salary_package AS package, c.name AS company_name
       FROM recruitment_drives rd
       LEFT JOIN companies c ON c.id = rd.company_id
       WHERE rd.id = $1`,
      [targetRecruitmentDriveId]
    );
    if (recDriveRes.rows.length > 0) {
      const recDrive = recDriveRes.rows[0];
      if (!company_id) company_id = recDrive.company_id;
      if (!company_name) company_name = recDrive.company_name;
      if (!role) role = recDrive.role;
      if (!pkg) pkg = recDrive.package;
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

  const results = await runInTransactionIfPool(executor, async (db) => {
    // If drive is specified and exists in placement_drives, also populate drive_nominations
    let placementDriveId = null;
    if (targetDriveId) {
      const pdCheck = await db.query('SELECT id FROM placement_drives WHERE id = $1 LIMIT 1', [targetDriveId]);
      if (pdCheck.rows.length > 0) {
        placementDriveId = Number(pdCheck.rows[0].id);
        await db.query(
          `INSERT INTO drive_nominations (drive_id, student_id, nominated_by, status, remarks)
           SELECT $1, unnest($2::int[]), $3, 'Nominated', $4
           ON CONFLICT (drive_id, student_id) DO NOTHING`,
          [placementDriveId, student_ids, nominated_by, remarks || null]
        );
      }
    }

    const createdRows = await bulkCreateNominations({
      student_ids,
      company_id: Number(company_id),
      company_name,
      role,
      package: numericPackage,
      nominated_by,
      remarks,
      college_id: targetCollegeId,
      drive_id: placementDriveId,
    }, db);

    await syncNominationToDriveProgress(db, {
      studentIds: student_ids,
      companyId: Number(company_id),
      collegeId: Number(targetCollegeId),
      driveId: targetDriveId ? Number(targetDriveId) : null,
      recruitmentDriveId: targetRecruitmentDriveId,
      isPlacementDrive: Boolean(placementDriveId),
      role,
    });

    return createdRows;
  });

  await notifyNominationParticipants({
    studentIds: student_ids,
    companyId: Number(company_id),
    companyName: company_name,
    role,
  });

  return {
    totalNominated: results.length,
    nominations: results,
  };
};
