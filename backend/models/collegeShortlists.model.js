import { pool } from '../config/db.js';

// ─── Helper for Pool vs Client Executor ────────────────────────────────────────
const resolveClient = async (db = pool) => {
  if (db && typeof db.totalCount === 'number') {
    const client = await db.connect();
    return { client, release: () => client.release() };
  }
  return { client: db, release: () => {} };
};

// eligible_students is a VIEW over students — all JOINs work as before.

const parseDriveIdFilter = (rawDrive) => {
  if (rawDrive === undefined || rawDrive === null) return { active: false, driveId: null };
  const rawStr = String(rawDrive).trim();
  if (!rawStr) return { active: false, driveId: null };
  const clean = rawStr.replace(/^rec_/i, '');
  if (!/^\d+$/.test(clean)) {
    return { active: true, driveId: null };
  }
  const num = Number(clean);
  if (!Number.isSafeInteger(num) || num <= 0) {
    return { active: true, driveId: null };
  }
  return { active: true, driveId: num };
};

const parseShortlistId = (id) => {
  if (typeof id === 'number') {
    return Number.isSafeInteger(id) && id > 0 ? { kind: 'shortlist', id } : null;
  }
  const raw = String(id ?? '').trim();
  if (/^\d+$/.test(raw)) {
    const num = Number(raw);
    return Number.isSafeInteger(num) && num > 0 ? { kind: 'shortlist', id: num } : null;
  }
  const sdpMatch = /^sdp_(\d+)$/i.exec(raw);
  if (sdpMatch) {
    const num = Number(sdpMatch[1]);
    return Number.isSafeInteger(num) && num > 0 ? { kind: 'sdp', id: num } : null;
  }
  return null;
};

const hasUnifiedRecruitmentTables = async (executor = pool) => {
  try {
    const res = await executor.query(
      `SELECT COUNT(*)::int AS table_count
       FROM information_schema.tables
       WHERE table_schema = current_schema()
         AND table_name IN ('student_drive_progress', 'recruitment_drives', 'offers', 'companies', 'colleges')`
    );
    return Number(res?.rows?.[0]?.table_count || 0) === 5;
  } catch {
    return false;
  }
};

const mapShortlistStatusToSdp = (status) => {
  const s = String(status || '').trim().toLowerCase();
  if (s === 'selected') return { stage: 'Selected', current_stage: 'selection' };
  if (s === 'rejected') return { stage: 'Rejected', current_stage: 'selection' };
  if (s === 'shortlisted' || s === 'on hold') return { stage: 'Shortlisted', current_stage: 'shortlist' };
  return { stage: null, current_stage: null };
};

const EFFECTIVE_SHORTLIST_STATUS_SQL = `CASE
  WHEN UPPER(COALESCE(o.offer_status, '')) = 'ACCEPTED'
    OR LOWER(COALESCE(sdp_match.stage, '')) IN ('selected', 'hired', 'accepted')
    OR LOWER(COALESCE(s.status, '')) = 'selected'
    THEN 'Selected'
  WHEN UPPER(COALESCE(o.offer_status, '')) IN ('DECLINED', 'REVOKED', 'EXPIRED')
    OR LOWER(COALESCE(sdp_match.stage, '')) IN ('rejected', 'declined', 'revoked', 'expired', 'fail', 'failed')
    OR LOWER(COALESCE(s.status, '')) = 'rejected'
    THEN 'Rejected'
  WHEN UPPER(COALESCE(o.offer_status, '')) IN ('PENDING', 'SENT')
    OR LOWER(COALESCE(sdp_match.stage, '')) IN ('offered', 'offer_sent')
    THEN 'Offered'
  WHEN LOWER(COALESCE(s.status, '')) = 'on hold'
    THEN 'On Hold'
  ELSE COALESCE(NULLIF(TRIM(s.status), ''), 'Shortlisted')
END`;

const EFFECTIVE_SDP_STATUS_SQL = `CASE
  WHEN UPPER(COALESCE(o.offer_status, '')) = 'ACCEPTED'
    OR LOWER(COALESCE(sdp.stage, '')) IN ('selected', 'hired', 'accepted')
    THEN 'Selected'
  WHEN UPPER(COALESCE(o.offer_status, '')) IN ('DECLINED', 'REVOKED', 'EXPIRED')
    OR LOWER(COALESCE(sdp.stage, '')) IN ('rejected', 'declined', 'revoked', 'expired', 'fail', 'failed')
    THEN 'Rejected'
  WHEN UPPER(COALESCE(o.offer_status, '')) IN ('PENDING', 'SENT')
    OR LOWER(COALESCE(sdp.stage, '')) IN ('offered', 'offer_sent')
    THEN 'Offered'
  ELSE 'Shortlisted'
END`;

const normalizeUnifiedRow = (row) => {
  if (!row) return null;
  const { shortlist_row_id, id_key, ...rest } = row;
  return {
    ...rest,
    id: shortlist_row_id !== null && shortlist_row_id !== undefined ? shortlist_row_id : id_key,
  };
};

export const getShortlistedStudents = async ({ company_id, drive_id, college_id, status, limit, offset }, executor = pool) => {
  if (!college_id) {
    const error = new Error('College tenant context is required to query shortlists');
    error.statusCode = 403;
    throw error;
  }

  const unified = await hasUnifiedRecruitmentTables(executor);

  if (!unified) {
    const params = [college_id];
    let idx = 1;
    const conditions = ['COALESCE(s.college_id, e.college_id) = $1'];

    if (company_id) {
      idx++;
      conditions.push(`s.company_id = $${idx}`);
      params.push(company_id);
    }

    if (status) {
      idx++;
      conditions.push(`LOWER(s.status) = LOWER($${idx})`);
      params.push(status);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const countResult = await executor.query(
      `SELECT COUNT(*)
       FROM shortlisted_students s
       JOIN eligible_students e ON e.id = s.student_id
       ${whereClause}`,
      params
    );
    const total = parseInt(countResult.rows[0].count, 10);

    const dataParams = [...params, limit, offset];

    const result = await executor.query(
      `SELECT
         s.*,
         e.name           AS student_name,
         e.enrollment_no,
         e.department,
         e.course,
         e.cgpa,
         e.batch,
         e.email,
         COALESCE(s.college_id, e.college_id) AS college_id
       FROM shortlisted_students s
       JOIN eligible_students e ON e.id = s.student_id
       ${whereClause}
       ORDER BY s.shortlist_date DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    return { rows: result.rows, total };
  }

  const params = [college_id];
  let idx = 1;
  const outerConditions = ['1 = 1'];

  if (company_id) {
    idx++;
    outerConditions.push(`u.company_id = $${idx}`);
    params.push(company_id);
  }

  const driveFilter = parseDriveIdFilter(drive_id);
  if (driveFilter.active) {
    if (driveFilter.driveId !== null) {
      idx++;
      outerConditions.push(`u.recruitment_drive_id = $${idx}`);
      params.push(driveFilter.driveId);
    } else {
      outerConditions.push('1 = 0');
    }
  }

  if (status) {
    idx++;
    outerConditions.push(`LOWER(u.status) = LOWER($${idx})`);
    params.push(status);
  }

  const unifiedCte = `WITH unified_shortlists AS (
    SELECT
      s.id AS shortlist_row_id,
      s.id::text AS id_key,
      s.nomination_id,
      s.student_id,
      s.company_id,
      COALESCE(NULLIF(TRIM(s.company_name), ''), c.name, to_jsonb(n)->>'company_name', '') AS company_name,
      COALESCE(NULLIF(TRIM(s.round), ''), NULLIF(TRIM(sdp_match.stage), ''), 'Initial') AS round,
      ${EFFECTIVE_SHORTLIST_STATUS_SQL} AS status,
      s.status AS raw_status,
      COALESCE(s.shortlist_date, s.created_at, sdp_match.stage_updated_at) AS shortlist_date,
      s.remarks,
      s.created_at,
      GREATEST(
        COALESCE(s.updated_at, s.created_at),
        COALESCE(sdp_match.stage_updated_at, s.created_at),
        COALESCE(o.updated_at, s.created_at)
      ) AS updated_at,
      COALESCE(s.college_id, e.college_id) AS college_id,
      col.name AS college_name,
      e.name AS student_name,
      e.enrollment_no,
      e.department,
      e.course,
      e.cgpa,
      e.batch,
      e.email,
      COALESCE(sdp_match.drive_id, rd_nom.id) AS drive_id,
      COALESCE(sdp_match.drive_id, rd_nom.id) AS recruitment_drive_id,
      COALESCE(sdp_match.drive_title, rd_nom.title) AS drive_title,
      COALESCE(
        NULLIF(TRIM(sdp_match.drive_job_title), ''),
        NULLIF(TRIM(rd_nom.job_title), ''),
        NULLIF(TRIM(to_jsonb(n)->>'role'), ''),
        NULLIF(TRIM(sdp_match.drive_title), ''),
        NULLIF(TRIM(rd_nom.title), '')
      ) AS role,
      COALESCE(
        NULLIF(TRIM(o.package), ''),
        NULLIF(TRIM(sdp_match.drive_salary_package), ''),
        NULLIF(TRIM(rd_nom.salary_package), ''),
        NULLIF(TRIM(to_jsonb(n)->>'package'), '')
      ) AS package,
      o.offer_status,
      o.offer_letter_number,
      COALESCE(sdp_match.stage, s.status) AS recruitment_stage,
      'shortlisted_students'::text AS source_type
    FROM shortlisted_students s
    JOIN eligible_students e ON e.id = s.student_id
    LEFT JOIN colleges col ON col.id = COALESCE(s.college_id, e.college_id)
    LEFT JOIN companies c ON c.id = s.company_id
    LEFT JOIN LATERAL (
      SELECT sn.*
      FROM student_nominations sn
      WHERE sn.id = s.nomination_id
         OR (s.nomination_id IS NULL AND sn.student_id = s.student_id AND sn.company_id = s.company_id)
      ORDER BY (sn.id = s.nomination_id) DESC NULLS LAST, sn.updated_at DESC NULLS LAST, sn.id DESC
      LIMIT 1
    ) n ON true
    LEFT JOIN LATERAL (
      SELECT
        sdp.id AS sdp_id,
        sdp.drive_id,
        sdp.stage,
        sdp.current_stage,
        sdp.stage_updated_at,
        rd.title AS drive_title,
        rd.job_title AS drive_job_title,
        rd.salary_package AS drive_salary_package
      FROM student_drive_progress sdp
      JOIN recruitment_drives rd ON rd.id = sdp.drive_id
      WHERE sdp.student_id = s.student_id
        AND COALESCE(sdp.company_id, rd.company_id) = s.company_id
      ORDER BY
        (CASE
          WHEN NULLIF(to_jsonb(n)->>'drive_id', '') ~ '^\\d+$'
               AND sdp.drive_id = (to_jsonb(n)->>'drive_id')::int THEN 0
          ELSE 1
        END),
        sdp.stage_updated_at DESC NULLS LAST,
        sdp.id DESC
      LIMIT 1
    ) sdp_match ON true
    LEFT JOIN recruitment_drives rd_nom
      ON rd_nom.id = CASE
        WHEN sdp_match.drive_id IS NULL AND NULLIF(to_jsonb(n)->>'drive_id', '') ~ '^\\d+$'
          THEN (to_jsonb(n)->>'drive_id')::int
        ELSE NULL
      END
    LEFT JOIN LATERAL (
      SELECT o2.*
      FROM offers o2
      WHERE o2.student_id = s.student_id
        AND (
          (COALESCE(sdp_match.drive_id, rd_nom.id) IS NOT NULL AND o2.drive_id = COALESCE(sdp_match.drive_id, rd_nom.id))
          OR (COALESCE(sdp_match.drive_id, rd_nom.id) IS NULL AND EXISTS (
            SELECT 1 FROM recruitment_drives rd2 WHERE rd2.id = o2.drive_id AND rd2.company_id = s.company_id
          ))
        )
      ORDER BY o2.updated_at DESC NULLS LAST, o2.id DESC
      LIMIT 1
    ) o ON true
    WHERE COALESCE(s.college_id, e.college_id) = $1

    UNION ALL

    SELECT
      NULL::int AS shortlist_row_id,
      ('sdp_' || sdp.id::text) AS id_key,
      NULL::int AS nomination_id,
      sdp.student_id,
      COALESCE(sdp.company_id, rd.company_id) AS company_id,
      COALESCE(c.name, '') AS company_name,
      COALESCE(NULLIF(TRIM(sdp.stage), ''), NULLIF(TRIM(sdp.current_stage), ''), 'Shortlisted') AS round,
      ${EFFECTIVE_SDP_STATUS_SQL} AS status,
      COALESCE(NULLIF(TRIM(sdp.stage), ''), 'Shortlisted') AS raw_status,
      COALESCE(sdp.stage_updated_at, sdp.created_at) AS shortlist_date,
      NULL::text AS remarks,
      sdp.created_at,
      GREATEST(COALESCE(sdp.stage_updated_at, sdp.created_at), COALESCE(o.updated_at, sdp.created_at)) AS updated_at,
      COALESCE(sdp.college_id, e.college_id) AS college_id,
      col.name AS college_name,
      e.name AS student_name,
      e.enrollment_no,
      e.department,
      e.course,
      e.cgpa,
      e.batch,
      e.email,
      sdp.drive_id AS drive_id,
      sdp.drive_id AS recruitment_drive_id,
      rd.title AS drive_title,
      COALESCE(NULLIF(TRIM(rd.job_title), ''), NULLIF(TRIM(rd.title), '')) AS role,
      COALESCE(NULLIF(TRIM(o.package), ''), NULLIF(TRIM(rd.salary_package), '')) AS package,
      o.offer_status,
      o.offer_letter_number,
      COALESCE(sdp.stage, sdp.current_stage) AS recruitment_stage,
      'student_drive_progress'::text AS source_type
    FROM student_drive_progress sdp
    JOIN recruitment_drives rd ON rd.id = sdp.drive_id
    JOIN eligible_students e ON e.id = sdp.student_id
    LEFT JOIN colleges col ON col.id = COALESCE(sdp.college_id, e.college_id)
    LEFT JOIN companies c ON c.id = COALESCE(sdp.company_id, rd.company_id)
    LEFT JOIN LATERAL (
      SELECT o2.*
      FROM offers o2
      WHERE o2.student_id = sdp.student_id
        AND o2.drive_id = sdp.drive_id
      ORDER BY o2.updated_at DESC NULLS LAST, o2.id DESC
      LIMIT 1
    ) o ON true
    WHERE COALESCE(sdp.college_id, e.college_id) = $1
      AND NOT EXISTS (
        SELECT 1
        FROM shortlisted_students ss
        WHERE ss.student_id = sdp.student_id
          AND ss.company_id = COALESCE(sdp.company_id, rd.company_id)
      )
      AND (
        LOWER(COALESCE(sdp.stage, '')) IN (
          'shortlisted', 'shortlist', 'interview', 'interviews',
          'technical_interview', 'hr_interview', 'hr',
          'offered', 'offer_sent', 'selected', 'hired', 'accepted'
        )
        OR LOWER(COALESCE(sdp.current_stage, '')) IN ('shortlist', 'interviews', 'selection')
        OR o.id IS NOT NULL
      )
  )`;

  const whereClause = `WHERE ${outerConditions.join(' AND ')}`;

  const countResult = await executor.query(
    `${unifiedCte}
     SELECT COUNT(*)::int AS count
     FROM unified_shortlists u
     ${whereClause}`,
    params
  );
  const total = parseInt(countResult.rows[0].count, 10);

  const dataParams = [...params, limit, offset];
  const result = await executor.query(
    `${unifiedCte}
     SELECT u.*
     FROM unified_shortlists u
     ${whereClause}
     ORDER BY u.shortlist_date DESC NULLS LAST, u.updated_at DESC NULLS LAST
     LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
    dataParams
  );

  return { rows: result.rows.map(normalizeUnifiedRow), total };
};

/**
 * Internal-only unscoped shortlist lookup.
 * WARNING: Do not expose this function directly to API routes or external consumers.
 * For college-scoped access, use getShortlistByIdScoped(id, college_id).
 */
export const getShortlistById = async (id, executor = pool) => {
  const parsed = parseShortlistId(id);
  if (!parsed) return null;

  if (parsed.kind === 'sdp') {
    if (!(await hasUnifiedRecruitmentTables(executor))) return null;
    const result = await executor.query(
      `SELECT
         ('sdp_' || sdp.id::text) AS id,
         NULL::int AS nomination_id,
         sdp.student_id,
         COALESCE(sdp.company_id, rd.company_id) AS company_id,
         COALESCE(c.name, '') AS company_name,
         COALESCE(NULLIF(TRIM(sdp.stage), ''), NULLIF(TRIM(sdp.current_stage), ''), 'Shortlisted') AS round,
         ${EFFECTIVE_SDP_STATUS_SQL} AS status,
         COALESCE(sdp.stage_updated_at, sdp.created_at) AS shortlist_date,
         sdp.created_at,
         GREATEST(COALESCE(sdp.stage_updated_at, sdp.created_at), COALESCE(o.updated_at, sdp.created_at)) AS updated_at,
         COALESCE(sdp.college_id, e.college_id) AS college_id,
         col.name AS college_name,
         e.name AS student_name,
         e.enrollment_no,
         e.department,
         e.course,
         e.cgpa,
         e.batch,
         e.email,
         sdp.drive_id,
         sdp.drive_id AS recruitment_drive_id,
         rd.title AS drive_title,
         COALESCE(NULLIF(TRIM(rd.job_title), ''), NULLIF(TRIM(rd.title), '')) AS role,
         COALESCE(NULLIF(TRIM(o.package), ''), NULLIF(TRIM(rd.salary_package), '')) AS package,
         o.offer_status,
         o.offer_letter_number
       FROM student_drive_progress sdp
       JOIN recruitment_drives rd ON rd.id = sdp.drive_id
       JOIN eligible_students e ON e.id = sdp.student_id
       LEFT JOIN colleges col ON col.id = COALESCE(sdp.college_id, e.college_id)
       LEFT JOIN companies c ON c.id = COALESCE(sdp.company_id, rd.company_id)
       LEFT JOIN LATERAL (
         SELECT o2.*
         FROM offers o2
         WHERE o2.student_id = sdp.student_id
           AND o2.drive_id = sdp.drive_id
         ORDER BY o2.updated_at DESC NULLS LAST, o2.id DESC
         LIMIT 1
       ) o ON true
       WHERE sdp.id = $1`,
      [parsed.id]
    );
    return result.rows[0] || null;
  }

  const result = await executor.query(
    `SELECT
       s.*,
       e.name           AS student_name,
       e.enrollment_no,
       e.department,
       e.course,
       e.cgpa,
       e.batch,
       e.email,
       COALESCE(s.college_id, e.college_id) AS college_id
     FROM shortlisted_students s
     JOIN eligible_students e ON e.id = s.student_id
     WHERE s.id = $1`,
    [parsed.id]
  );
  return result.rows[0] || null;
};

/**
 * Scoped shortlist lookup by ID and authenticated college ID.
 * Guarantees that ordinary lookups cannot expose another tenant's records.
 */
export const getShortlistByIdScoped = async (id, college_id, executor = pool) => {
  const validCollegeId = validateCollegeId(college_id, 'getShortlistByIdScoped');
  const parsed = parseShortlistId(id);
  if (!parsed) return null;

  if (parsed.kind === 'sdp') {
    if (!(await hasUnifiedRecruitmentTables(executor))) return null;
    const result = await executor.query(
      `SELECT
         ('sdp_' || sdp.id::text) AS id,
         NULL::int AS nomination_id,
         sdp.student_id,
         COALESCE(sdp.company_id, rd.company_id) AS company_id,
         COALESCE(c.name, '') AS company_name,
         COALESCE(NULLIF(TRIM(sdp.stage), ''), NULLIF(TRIM(sdp.current_stage), ''), 'Shortlisted') AS round,
         ${EFFECTIVE_SDP_STATUS_SQL} AS status,
         COALESCE(sdp.stage_updated_at, sdp.created_at) AS shortlist_date,
         sdp.created_at,
         GREATEST(COALESCE(sdp.stage_updated_at, sdp.created_at), COALESCE(o.updated_at, sdp.created_at)) AS updated_at,
         COALESCE(sdp.college_id, e.college_id) AS college_id,
         col.name AS college_name,
         e.name AS student_name,
         e.enrollment_no,
         e.department,
         e.course,
         e.cgpa,
         e.batch,
         e.email,
         sdp.drive_id,
         sdp.drive_id AS recruitment_drive_id,
         rd.title AS drive_title,
         COALESCE(NULLIF(TRIM(rd.job_title), ''), NULLIF(TRIM(rd.title), '')) AS role,
         COALESCE(NULLIF(TRIM(o.package), ''), NULLIF(TRIM(rd.salary_package), '')) AS package,
         o.offer_status,
         o.offer_letter_number
       FROM student_drive_progress sdp
       JOIN recruitment_drives rd ON rd.id = sdp.drive_id
       JOIN eligible_students e ON e.id = sdp.student_id
       LEFT JOIN colleges col ON col.id = COALESCE(sdp.college_id, e.college_id)
       LEFT JOIN companies c ON c.id = COALESCE(sdp.company_id, rd.company_id)
       LEFT JOIN LATERAL (
         SELECT o2.*
         FROM offers o2
         WHERE o2.student_id = sdp.student_id
           AND o2.drive_id = sdp.drive_id
         ORDER BY o2.updated_at DESC NULLS LAST, o2.id DESC
         LIMIT 1
       ) o ON true
       WHERE sdp.id = $1
         AND COALESCE(sdp.college_id, e.college_id) = $2`,
      [parsed.id, validCollegeId]
    );
    return result.rows[0] || null;
  }

  const result = await executor.query(
    `SELECT
       s.*,
       e.name           AS student_name,
       e.enrollment_no,
       e.department,
       e.course,
       e.cgpa,
       e.batch,
       e.email,
       COALESCE(s.college_id, e.college_id) AS college_id
     FROM shortlisted_students s
     JOIN eligible_students e ON e.id = s.student_id
     WHERE s.id = $1
       AND (
         s.college_id = $2
         OR (s.college_id IS NULL AND e.college_id = $2)
       )`,
    [parsed.id, validCollegeId]
  );
  return result.rows[0] || null;
};

export const validateCollegeId = (college_id, operationName = 'mutation') => {
  if (college_id === null || college_id === undefined || typeof college_id === 'boolean') {
    const error = new Error(`College tenant context (positive integer college_id) is strictly required for ${operationName}`);
    error.statusCode = 403;
    throw error;
  }

  if (typeof college_id === 'string' && college_id.trim() === '') {
    const error = new Error(`College tenant context (positive integer college_id) is strictly required for ${operationName}`);
    error.statusCode = 403;
    throw error;
  }

  const numericId = Number(college_id);

  if (!Number.isSafeInteger(numericId) || numericId <= 0) {
    const error = new Error(`College tenant context (positive integer college_id) is strictly required for ${operationName}`);
    error.statusCode = 403;
    throw error;
  }

  return numericId;
};

export const updateShortlist = async (id, { status, round, remarks } = {}, college_id, executor = pool) => {
  const validCollegeId = validateCollegeId(college_id, 'updateShortlist');
  const parsed = parseShortlistId(id);
  if (!parsed) return null;

  if (parsed.kind === 'sdp') {
    if (!(await hasUnifiedRecruitmentTables(executor))) return null;
    const { stage, current_stage } = mapShortlistStatusToSdp(status);
    const result = await executor.query(
      `UPDATE student_drive_progress sdp
       SET stage = COALESCE($1, sdp.stage),
           current_stage = COALESCE($2, sdp.current_stage),
           stage_updated_at = NOW()
       FROM recruitment_drives rd
       WHERE rd.id = sdp.drive_id
         AND sdp.id = $3
         AND (
           sdp.college_id = $4
           OR (sdp.college_id IS NULL AND EXISTS (
             SELECT 1 FROM students s WHERE s.id = sdp.student_id AND s.college_id = $4
           ))
         )
       RETURNING
         ('sdp_' || sdp.id::text) AS id,
         NULL::int AS nomination_id,
         sdp.student_id,
         COALESCE(sdp.company_id, rd.company_id) AS company_id,
         sdp.drive_id,
         sdp.drive_id AS recruitment_drive_id,
         COALESCE($5, sdp.stage) AS round,
         COALESCE($6, sdp.stage) AS status,
         sdp.stage_updated_at AS updated_at,
         COALESCE(sdp.college_id, $4) AS college_id`,
      [stage, current_stage, parsed.id, validCollegeId, round ?? null, status ?? null]
    );
    return result.rows[0] || null;
  }

  const result = await executor.query(
    `UPDATE shortlisted_students
     SET status = COALESCE($1, status),
         round = COALESCE($2, round),
         remarks = COALESCE($3, remarks),
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $4
       AND (
         college_id = $5
         OR (college_id IS NULL AND EXISTS (
           SELECT 1 FROM students s WHERE s.id = shortlisted_students.student_id AND s.college_id = $5
         ))
       )
     RETURNING *`,
    [status ?? null, round ?? null, remarks ?? null, parsed.id, validCollegeId]
  );
  return result.rows[0] || null;
};

export const removeShortlistedStudent = async (id, college_id, executor = pool) => {
  const validCollegeId = validateCollegeId(college_id, 'removeShortlistedStudent');
  const parsed = parseShortlistId(id);
  if (!parsed || parsed.kind !== 'shortlist') return null;

  const result = await executor.query(
    `DELETE FROM shortlisted_students
     WHERE id = $1
       AND (
         college_id = $2
         OR (college_id IS NULL AND EXISTS (
           SELECT 1 FROM students s WHERE s.id = shortlisted_students.student_id AND s.college_id = $2
         ))
       )
     RETURNING *`,
    [parsed.id, validCollegeId]
  );
  return result.rows[0] || null;
};

export const createShortlist = async ({
  nomination_id,
  student_id,
  company_id,
  company_name,
  round,
  remarks,
  college_id,
}, executor = pool) => {
  const validCollegeId = validateCollegeId(college_id, 'createShortlist');

  // Verify student exists and belongs to this college
  const studentRes = await executor.query(
    `SELECT id, college_id FROM students WHERE id = $1`,
    [student_id]
  );
  if (studentRes.rows.length === 0) {
    const error = new Error('Student not found');
    error.statusCode = 404;
    throw error;
  }
  if (Number(studentRes.rows[0].college_id) !== validCollegeId) {
    const error = new Error('Unauthorized: student belongs to another college');
    error.statusCode = 403;
    throw error;
  }

  // If nomination_id is provided, verify it belongs to this college and student
  if (nomination_id) {
    const nomRes = await executor.query(
      `SELECT id, student_id, college_id, company_id, company_name FROM student_nominations WHERE id = $1`,
      [nomination_id]
    );
    if (nomRes.rows.length === 0) {
      const error = new Error('Nomination not found');
      error.statusCode = 404;
      throw error;
    }
    const nom = nomRes.rows[0];
    if (nom.college_id !== null && Number(nom.college_id) !== validCollegeId) {
      const error = new Error('Unauthorized: nomination belongs to another college');
      error.statusCode = 403;
      throw error;
    }
    if (Number(nom.student_id) !== Number(student_id)) {
      const error = new Error('Mismatched relationship: nomination does not belong to the supplied student');
      error.statusCode = 400;
      throw error;
    }
    company_id = company_id || nom.company_id;
    company_name = company_name || nom.company_name;
  }

  // Database-level scoped insertion
  const result = await executor.query(
    `INSERT INTO shortlisted_students
       (nomination_id, student_id, company_id, company_name, round, remarks, college_id)
     SELECT $1, s.id, $3, $4, $5, $6, $7
     FROM students s
     WHERE s.id = $2 AND s.college_id = $7
     RETURNING *`,
    [nomination_id || null, student_id, company_id, company_name, round, remarks, validCollegeId]
  );

  if (result.rows.length === 0) {
    const error = new Error('Unauthorized: student does not belong to the authenticated college');
    error.statusCode = 403;
    throw error;
  }

  return result.rows[0];
};

export const bulkCreateShortlists = async ({
  student_ids = [],
  nomination_ids = [],
  company_id,
  company_name,
  round = 'Round 1',
  remarks = 'Bulk Shortlisted',
  college_id,
}, executor = pool) => {
  const validCollegeId = validateCollegeId(college_id, 'bulkCreateShortlists');

  const { client, release } = await resolveClient(executor);
  try {
    await client.query('BEGIN');
    const results = [];

    if (nomination_ids.length > 0) {
      // Validate all nomination_ids are valid positive safe integers
      for (const nId of nomination_ids) {
        const num = Number(nId);
        if (!Number.isSafeInteger(num) || num <= 0) {
          const error = new Error(`Invalid nomination ID: ${nId}`);
          error.statusCode = 400;
          throw error;
        }
      }

      // 1. Pre-validate ALL nomination_ids to guarantee atomicity and tenant isolation
      const nomCheckRes = await client.query(
        `SELECT n.id, n.student_id, n.company_id, n.company_name, n.college_id, s.college_id AS student_college_id
         FROM student_nominations n
         JOIN students s ON s.id = n.student_id
         WHERE n.id = ANY($1::int[])`,
        [nomination_ids]
      );

      const nomMap = new Map();
      if (nomCheckRes?.rows) {
        nomCheckRes.rows.forEach((r) => nomMap.set(Number(r.id), r));

        for (const nId of nomination_ids) {
          const numId = Number(nId);
          if (!nomMap.has(numId)) {
            const error = new Error(`Nomination ${nId} not found`);
            error.statusCode = 404;
            throw error;
          }
          const record = nomMap.get(numId);
          const effectiveCollege = record.college_id !== null ? Number(record.college_id) : Number(record.student_college_id);
          if (effectiveCollege !== validCollegeId || Number(record.student_college_id) !== validCollegeId) {
            const error = new Error(`Unauthorized: nomination ${nId} belongs to another college`);
            error.statusCode = 403;
            throw error;
          }
        }
      }

      // 2. Perform updates and inserts
      for (const nId of nomination_ids) {
        const nom = nomMap.get(Number(nId)) || { id: Number(nId) };
        await client.query(
          `UPDATE student_nominations
           SET status = 'Shortlisted', updated_at = NOW()
           WHERE id = $1 AND (
             college_id = $2
             OR (college_id IS NULL AND EXISTS (
               SELECT 1 FROM students s WHERE s.id = student_nominations.student_id AND s.college_id = $2
             ))
           )`,
          [nom.id, validCollegeId]
        );

        const insRes = await client.query(
          `INSERT INTO shortlisted_students
             (nomination_id, student_id, company_id, company_name, round, remarks, college_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING *`,
          [nom.id, nom.student_id, nom.company_id || company_id, nom.company_name || company_name, round, remarks, validCollegeId]
        );
        results.push(insRes.rows[0]);
      }
    } else if (student_ids.length > 0) {
      // Validate all student_ids are valid positive safe integers
      for (const sId of student_ids) {
        const num = Number(sId);
        if (!Number.isSafeInteger(num) || num <= 0) {
          const error = new Error(`Invalid student ID: ${sId}`);
          error.statusCode = 400;
          throw error;
        }
      }

      // 1. Pre-validate ALL student_ids
      const studentCheckRes = await client.query(
        `SELECT id, college_id FROM students WHERE id = ANY($1::int[])`,
        [student_ids]
      );

      const sMap = new Map();
      if (studentCheckRes?.rows) {
        studentCheckRes.rows.forEach((r) => sMap.set(Number(r.id), Number(r.college_id)));

        for (const sId of student_ids) {
          const numId = Number(sId);
          if (!sMap.has(numId)) {
            const error = new Error(`Student ${sId} not found`);
            error.statusCode = 404;
            throw error;
          }
          if (sMap.get(numId) !== validCollegeId) {
            const error = new Error(`Unauthorized: student ${sId} belongs to another college`);
            error.statusCode = 403;
            throw error;
          }
        }
      }

      // 2. Perform updates and inserts
      for (const sId of student_ids) {
        const numId = Number(sId);
        const nomRes = await client.query(
          `SELECT id, company_id, company_name FROM student_nominations
           WHERE student_id = $1
             AND (
               college_id = $2
               OR (college_id IS NULL AND EXISTS (
                 SELECT 1 FROM students s WHERE s.id = student_nominations.student_id AND s.college_id = $2
               ))
             )
           ORDER BY id DESC LIMIT 1`,
          [numId, validCollegeId]
        );
        const nom = nomRes.rows?.[0] || {};
        if (nom.id) {
          await client.query(
            `UPDATE student_nominations
             SET status = 'Shortlisted', updated_at = NOW()
             WHERE id = $1 AND (
               college_id = $2
               OR (college_id IS NULL AND EXISTS (
                 SELECT 1 FROM students s WHERE s.id = student_nominations.student_id AND s.college_id = $2
               ))
             )`,
            [nom.id, validCollegeId]
          );
        }

        const insRes = await client.query(
          `INSERT INTO shortlisted_students
             (nomination_id, student_id, company_id, company_name, round, remarks, college_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING *`,
          [nom.id || null, numId, nom.company_id || company_id, nom.company_name || company_name, round, remarks, validCollegeId]
        );
        results.push(insRes.rows[0]);
      }
    }

    await client.query('COMMIT');
    return results;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    release();
  }
};
