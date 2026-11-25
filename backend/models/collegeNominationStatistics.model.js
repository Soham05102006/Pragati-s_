import { pool } from '../config/db.js';
import { MIN_CGPA_FOR_ELIGIBILITY } from '../constants/collegeStudentNominations.constants.js';

export const getNominationStatistics = async (collegeId) => {
  if (!collegeId) {
    const error = new Error('College ID is required to fetch nomination statistics');
    error.statusCode = 403;
    throw error;
  }

  const params = [MIN_CGPA_FOR_ELIGIBILITY, collegeId];
  const collegeFilterStudents = 'AND s.college_id = $2';
  const collegeFilterNominations = 'AND s.college_id = $2';
  const collegeFilterShortlists = 'AND s.college_id = $2';

  const result = await pool.query(`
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
      (
        SELECT COUNT(*)
        FROM shortlisted_students ss
        JOIN students s ON s.id = ss.student_id
        WHERE 1=1 ${collegeFilterShortlists}
      )::int as total_shortlisted,
      (
        SELECT COUNT(*)
        FROM shortlisted_students ss
        JOIN students s ON s.id = ss.student_id
        WHERE 1=1 ${collegeFilterShortlists}
      )::int as shortlisted_count,
      (
        SELECT COUNT(*)
        FROM shortlisted_students ss
        JOIN students s ON s.id = ss.student_id
        WHERE ss.status = 'Selected' ${collegeFilterShortlists}
      )::int as total_selected,
      (
        SELECT COUNT(*)
        FROM shortlisted_students ss
        JOIN students s ON s.id = ss.student_id
        WHERE ss.status = 'Selected' ${collegeFilterShortlists}
      )::int as selected_count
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
