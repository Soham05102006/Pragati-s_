/**
 * Location: backend/models/collegeAnalytics.model.js
 */
import { pool } from "../config/db.js";

/**
 * Helper to parse package numeric values in SQL
 */
const SQL_AVG_PACKAGE = `COALESCE(AVG(NULLIF(regexp_replace(package, '[^0-9.]', '', 'g'), '')::numeric), 0)`;

/**
 * Helper to build filter conditions and params for student queries
 */
export const buildStudentFilterWhere = (collegeId, filters = {}, baseParamIdx = 1) => {
  const conditions = [`college_id = $${baseParamIdx}`];
  const params = [collegeId];
  let idx = baseParamIdx;

  if (filters.batch && filters.batch !== 'All') {
    idx++;
    conditions.push(`batch = $${idx}`);
    params.push(filters.batch);
  }
  if (filters.department && filters.department !== 'All') {
    idx++;
    conditions.push(`department ILIKE $${idx}`);
    params.push(`%${filters.department}%`);
  }
  if (filters.company && filters.company !== 'All') {
    idx++;
    // Option A: Filter by actual placement company (students.placed_at)
    conditions.push(`placed_at ILIKE $${idx}`);
    params.push(`%${filters.company}%`);
  }
  if (filters.startDate) {
    idx++;
    conditions.push(`created_at >= $${idx}`);
    params.push(filters.startDate);
  }
  if (filters.endDate) {
    idx++;
    conditions.push(`created_at <= $${idx}`);
    params.push(filters.endDate);
  }

  return { whereClause: conditions.join(' AND '), params };
};

/**
 * Gets dashboard analytics summary.
 */
export const getDashboardAnalytics = async (collegeId, filters = {}) => {
  const { whereClause, params } = buildStudentFilterWhere(collegeId, filters);

  // Compute dynamically from students table with filters
  const statsRes = await pool.query(
    `SELECT 
      COUNT(*)::int as total_students,
      COUNT(*) FILTER (WHERE placement_status = 'Placed')::int as total_placed,
      ${SQL_AVG_PACKAGE}::numeric(8,2) as average_package
     FROM students 
     WHERE ${whereClause}`,
    params
  );

  const stats = statsRes.rows[0];
  const total = stats.total_students;
  const placed = stats.total_placed;
  const placementRate = total > 0 ? ((placed / total) * 100).toFixed(2) : "0.00";

  // Query top recruiter
  const recRes = await pool.query(
    `SELECT placed_at as top_recruiter, COUNT(*) as count 
     FROM students 
     WHERE ${whereClause} AND placement_status = 'Placed' AND placed_at IS NOT NULL AND placed_at <> ''
     GROUP BY placed_at 
     ORDER BY count DESC, placed_at ASC 
     LIMIT 1`,
    params
  );
  const topRecruiter = recRes.rows[0]?.top_recruiter || null;

  // Active drives and total companies match dashboard single source of truth
  const drivesRes = await pool.query(
    "SELECT COUNT(*)::int as count FROM placement_drives WHERE status IN ('Active', 'Open', 'Upcoming')"
  );
  const activeDrives = parseInt(drivesRes.rows[0]?.count || 0, 10);

  const compRes = await pool.query("SELECT COUNT(*)::int as count FROM companies");
  const totalCompanies = parseInt(compRes.rows[0]?.count || 0, 10);

  return {
    college_id: collegeId,
    total_students: total,
    total_placed: placed,
    placement_rate: parseFloat(placementRate),
    average_package: parseFloat(stats.average_package || 0),
    top_recruiter: topRecruiter,
    active_drives: activeDrives,
    total_companies: totalCompanies,
  };
};

/**
 * Gets overview statistics (total students, placed, rates, active drives, companies).
 */
export const getOverviewStatistics = async (collegeId, filters = {}) => {
  return getDashboardAnalytics(collegeId, filters);
};

/**
 * Gets placement analytics.
 */
export const getPlacementAnalytics = async (collegeId, filters = {}) => {
  const { whereClause, params } = buildStudentFilterWhere(collegeId, filters);

  // Compute dynamically from students batch years
  const batchRes = await pool.query(
    `SELECT 
      batch::int as year,
      COUNT(*)::int as total_students,
      COUNT(*) FILTER (WHERE placement_status = 'Placed')::int as total_placed,
      ${SQL_AVG_PACKAGE}::numeric(8,2) as average_package,
      COALESCE(MAX(NULLIF(regexp_replace(package, '[^0-9.]', '', 'g'), '')::numeric), 0)::numeric(8,2) as highest_package
     FROM students 
     WHERE ${whereClause} AND batch ~ '^[0-9]+$'
     GROUP BY batch 
     ORDER BY batch ASC`,
    params
  );

  return batchRes.rows.map(r => ({
    ...r,
    placement_rate: r.total_students > 0 ? parseFloat(((r.total_placed / r.total_students) * 100).toFixed(2)) : 0.00
  }));
};

/**
 * Gets department-wise analytics.
 */
export const getDepartmentAnalytics = async (collegeId, filters = {}) => {
  const { whereClause, params } = buildStudentFilterWhere(collegeId, filters);

  // Compute dynamically from students grouped by department
  const deptRes = await pool.query(
    `SELECT 
      department as department_name,
      COUNT(*)::int as total_students,
      COUNT(*) FILTER (WHERE placement_status = 'Placed')::int as total_placed,
      ${SQL_AVG_PACKAGE}::numeric(8,2) as average_package
     FROM students 
     WHERE ${whereClause} AND department IS NOT NULL
     GROUP BY department
     ORDER BY total_students DESC`,
    params
  );

  return deptRes.rows.map((r, index) => ({
    id: index + 1,
    department_name: r.department_name,
    department_code: r.department_name.split(' ').map(w => w[0]).join('').toUpperCase().substring(0, 10),
    total_students: r.total_students,
    total_placed: r.total_placed,
    placement_rate: r.total_students > 0 ? parseFloat(((r.total_placed / r.total_students) * 100).toFixed(2)) : 0.00,
    average_package: parseFloat(r.average_package || 0),
  }));
};

/**
 * Gets company hiring statistics.
 */
export const getCompanyAnalytics = async (collegeId, filters = {}) => {
  const { whereClause, params } = buildStudentFilterWhere(collegeId, filters);

  // Compute dynamically from students placed (all placed students counted so total_hired matches total_placed)
  const companyRes = await pool.query(
    `SELECT 
      COALESCE(NULLIF(TRIM(placed_at), ''), 'Direct / Unspecified') as company_name,
      COUNT(*)::int as total_hired,
      ${SQL_AVG_PACKAGE}::numeric(8,2) as average_package
     FROM students 
     WHERE ${whereClause} AND placement_status = 'Placed'
     GROUP BY COALESCE(NULLIF(TRIM(placed_at), ''), 'Direct / Unspecified')
     ORDER BY total_hired DESC`,
    params
  );

  return companyRes.rows.map((r, index) => ({
    id: index + 1,
    company_name: r.company_name,
    company_id: null,
    total_hired: r.total_hired,
    average_package: parseFloat(r.average_package || 0),
  }));
};

export default {
  getDashboardAnalytics,
  getOverviewStatistics,
  getPlacementAnalytics,
  getDepartmentAnalytics,
  getCompanyAnalytics,
};
