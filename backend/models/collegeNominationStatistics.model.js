import { pool } from '../config/db.js';
import { MIN_CGPA_FOR_ELIGIBILITY } from '../constants/collegeStudentNominations.constants.js';

const hasRecruitmentProgressTables = async (executor = pool) => {
  try {
    const res = await executor.query(
      `SELECT COUNT(*)::int AS table_count
       FROM information_schema.tables
       WHERE table_schema = current_schema()
         AND table_name IN ('student_drive_progress', 'recruitment_drives', 'offers')`
    );
    return Number(res?.rows?.[0]?.table_count || 0) === 3;
  } catch {
    return false;
  }
};

export const getNominationStatistics = async (collegeId, executor = pool) => {
  if (!collegeId) {
    const error = new Error('College ID is required to fetch nomination statistics');
    error.statusCode = 403;
    throw error;
  }

  const hasUnified = await hasRecruitmentProgressTables(executor);
  const params = [MIN_CGPA_FOR_ELIGIBILITY, collegeId];
  const collegeFilterStudents = 'AND s.college_id = $2';
  const collegeFilterNominations = 'AND s.college_id = $2';
  const collegeFilterShortlists = 'AND COALESCE(ss.college_id, s.college_id) = $2';

  const shortlistedCountSql = hasUnified
    ? `SELECT COUNT(*)::int FROM (
         SELECT ss.id::text AS entry_key
         FROM shortlisted_students ss
         JOIN students s ON s.id = ss.student_id
         WHERE 1=1 ${collegeFilterShortlists}
         UNION ALL
         SELECT ('sdp_' || sdp.id::text) AS entry_key
         FROM student_drive_progress sdp
         JOIN recruitment_drives rd ON rd.id = sdp.drive_id
         JOIN students s ON s.id = sdp.student_id
         LEFT JOIN LATERAL (
           SELECT o2.offer_status
           FROM offers o2
           WHERE o2.student_id = sdp.student_id
             AND o2.drive_id = sdp.drive_id
           ORDER BY o2.updated_at DESC NULLS LAST, o2.id DESC
           LIMIT 1
         ) o ON true
         WHERE COALESCE(sdp.college_id, s.college_id) = $2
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
             OR o.offer_status IS NOT NULL
           )
       ) unified_shortlisted`
    : `SELECT COUNT(*)
       FROM shortlisted_students ss
       JOIN students s ON s.id = ss.student_id
       WHERE 1=1 ${collegeFilterShortlists}`;

  const selectedCountSql = hasUnified
    ? `SELECT COUNT(*)::int FROM (
         SELECT ss.id::text AS entry_key
         FROM shortlisted_students ss
         JOIN students s ON s.id = ss.student_id
         WHERE 1=1 ${collegeFilterShortlists}
           AND (
             LOWER(COALESCE(ss.status, '')) = 'selected'
             OR EXISTS (
               SELECT 1
               FROM student_drive_progress sdp
               JOIN recruitment_drives rd ON rd.id = sdp.drive_id
               WHERE sdp.student_id = ss.student_id
                 AND COALESCE(sdp.company_id, rd.company_id) = ss.company_id
                 AND LOWER(COALESCE(sdp.stage, '')) IN ('selected', 'hired', 'accepted')
             )
             OR EXISTS (
               SELECT 1
               FROM offers o
               JOIN recruitment_drives rd ON rd.id = o.drive_id
               WHERE o.student_id = ss.student_id
                 AND rd.company_id = ss.company_id
                 AND UPPER(COALESCE(o.offer_status, '')) = 'ACCEPTED'
             )
           )
         UNION ALL
         SELECT ('sdp_' || sdp.id::text) AS entry_key
         FROM student_drive_progress sdp
         JOIN recruitment_drives rd ON rd.id = sdp.drive_id
         JOIN students s ON s.id = sdp.student_id
         WHERE COALESCE(sdp.college_id, s.college_id) = $2
           AND NOT EXISTS (
             SELECT 1
             FROM shortlisted_students ss
             WHERE ss.student_id = sdp.student_id
               AND ss.company_id = COALESCE(sdp.company_id, rd.company_id)
           )
           AND (
             LOWER(COALESCE(sdp.stage, '')) IN ('selected', 'hired', 'accepted')
             OR EXISTS (
               SELECT 1
               FROM offers o
               WHERE o.student_id = sdp.student_id
                 AND o.drive_id = sdp.drive_id
                 AND UPPER(COALESCE(o.offer_status, '')) = 'ACCEPTED'
             )
           )
       ) unified_selected`
    : `SELECT COUNT(*)
       FROM shortlisted_students ss
       JOIN students s ON s.id = ss.student_id
       WHERE ss.status = 'Selected' ${collegeFilterShortlists}`;

  const result = await executor.query(`
    SELECT
      (
        SELECT COUNT(*)
        FROM students s
        WHERE s.cgpa >= $1
          AND s.placement_status != 'Placed'
          AND s.id NOT IN (
            SELECT sn.student_id 
            FROM student_nominations sn
            WHERE sn.status NOT IN ('Rejected', 'Withdrawn')
          )
          ${collegeFilterStudents}
      )::int as total_eligible,
      (
        SELECT COUNT(*)
        FROM students s
        WHERE s.cgpa >= $1
          AND s.placement_status != 'Placed'
          AND s.id NOT IN (
            SELECT sn.student_id 
            FROM student_nominations sn
            WHERE sn.status NOT IN ('Rejected', 'Withdrawn')
          )
          ${collegeFilterStudents}
      )::int as eligible_count,
      (
        SELECT COUNT(*)
        FROM student_nominations sn
        JOIN students s ON s.id = sn.student_id
        WHERE 1=1 ${collegeFilterNominations}
      )::int as total_nominated,
      (
        SELECT COUNT(*)
        FROM student_nominations sn
        JOIN students s ON s.id = sn.student_id
        WHERE 1=1 ${collegeFilterNominations}
      )::int as nominated_count,
      (
        SELECT COUNT(*)
        FROM student_nominations sn
        JOIN students s ON s.id = sn.student_id
        WHERE sn.status = 'Approved' ${collegeFilterNominations}
      )::int as total_approved,
      (
        SELECT COUNT(*)
        FROM student_nominations sn
        JOIN students s ON s.id = sn.student_id
        WHERE sn.status = 'Approved' ${collegeFilterNominations}
      )::int as approved_count,
      (
        SELECT COUNT(*)
        FROM student_nominations sn
        JOIN students s ON s.id = sn.student_id
        WHERE sn.status = 'Rejected' ${collegeFilterNominations}
      )::int as total_rejected,
      (
        SELECT COUNT(*)
        FROM student_nominations sn
        JOIN students s ON s.id = sn.student_id
        WHERE sn.status = 'Rejected' ${collegeFilterNominations}
      )::int as rejected_count,
      (
        SELECT COUNT(*)
        FROM student_nominations sn
        JOIN students s ON s.id = sn.student_id
        WHERE sn.status IN ('Pending', 'Waiting', 'Nominated') ${collegeFilterNominations}
      )::int as total_pending,
      (
        SELECT COUNT(*)
        FROM student_nominations sn
        JOIN students s ON s.id = sn.student_id
        WHERE sn.status IN ('Pending', 'Waiting', 'Nominated') ${collegeFilterNominations}
      )::int as waiting_count,
      (${shortlistedCountSql})::int as total_shortlisted,
      (${shortlistedCountSql})::int as shortlisted_count,
      (${selectedCountSql})::int as total_selected,
      (${selectedCountSql})::int as selected_count
  `, params);

  return result.rows[0];
};

export const getCompanyWiseStatistics = async (collegeId) => {
  if (!collegeId) {
    const error = new Error('College ID is required to fetch company statistics');
    error.statusCode = 403;
    throw error;
  }

  const params = [collegeId];
  const filter = 'JOIN students s ON s.id = sn.student_id WHERE s.college_id = $1';

  const result = await pool.query(`
    SELECT
      sn.company_id,
      sn.company_name,
      COUNT(*)::int as total_nominations,
      COUNT(CASE WHEN sn.status = 'Approved' THEN 1 END)::int as approved,
      COUNT(CASE WHEN sn.status = 'Rejected' THEN 1 END)::int as rejected,
      COUNT(CASE WHEN sn.status IN ('Pending', 'Waiting', 'Nominated') THEN 1 END)::int as pending
    FROM student_nominations sn
    ${filter}
    GROUP BY sn.company_id, sn.company_name
    ORDER BY total_nominations DESC
  `, params);

  return result.rows;
};

export const getDepartmentWiseStatistics = async (collegeId) => {
  if (!collegeId) {
    const error = new Error('College ID is required to fetch department statistics');
    error.statusCode = 403;
    throw error;
  }

  const params = [MIN_CGPA_FOR_ELIGIBILITY, collegeId];
  const filter = 'AND e.college_id = $2';

  const result = await pool.query(`
    SELECT
      e.department,
      COUNT(DISTINCT e.id)::int as total_eligible,
      COUNT(DISTINCT n.id)::int as total_nominated,
      COUNT(DISTINCT s.id)::int as total_shortlisted
    FROM students e
    LEFT JOIN student_nominations n ON e.id = n.student_id
    LEFT JOIN shortlisted_students s ON e.id = s.student_id
    WHERE e.cgpa >= $1
      AND e.placement_status != 'Placed'
      ${filter}
    GROUP BY e.department
    ORDER BY e.department
  `, params);

  return result.rows;
};
