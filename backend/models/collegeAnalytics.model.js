/**
 * Location: backend/models/collegeAnalytics.model.js
 */
import { pool } from "../config/db.js";
import {
  getCollegeActiveDrivesCount,
  getCollegeCompaniesCount,
} from "../services/college.dashboard.service.js";

/**
 * Helper to parse package numeric values in SQL
 */
const SQL_PKG_VALUE = `NULLIF((regexp_match(COALESCE(package, ''), '([0-9]+(?:\\.[0-9]+)?)'))[1], '')::numeric`;
const SQL_AVG_PACKAGE = `COALESCE(AVG(${SQL_PKG_VALUE}), 0)`;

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

  // College-scoped active drives and distinct recruiting companies match Dashboard single source of truth
  const activeDrives = await getCollegeActiveDrivesCount(collegeId);
  const totalCompanies = await getCollegeCompaniesCount(collegeId);

  // Real package distribution across placed students matching filters
  const pkgDistRes = await pool.query(
    `SELECT
      COUNT(*) FILTER (WHERE ${SQL_PKG_VALUE} < 5)::int AS band_0_5,
      COUNT(*) FILTER (WHERE ${SQL_PKG_VALUE} >= 5 AND ${SQL_PKG_VALUE} < 10)::int AS band_5_10,
      COUNT(*) FILTER (WHERE ${SQL_PKG_VALUE} >= 10 AND ${SQL_PKG_VALUE} < 15)::int AS band_10_15,
      COUNT(*) FILTER (WHERE ${SQL_PKG_VALUE} >= 15)::int AS band_15_plus
     FROM students
     WHERE ${whereClause}
       AND placement_status = 'Placed'
       AND package IS NOT NULL
       AND TRIM(package) <> ''
       AND ${SQL_PKG_VALUE} IS NOT NULL`,
    params
  );
  const pkgCounts = pkgDistRes.rows[0] || {};
  const packageDistribution = [
    { range: '< 5 LPA', count: pkgCounts.band_0_5 || 0 },
    { range: '5 - 10 LPA', count: pkgCounts.band_5_10 || 0 },
    { range: '10 - 15 LPA', count: pkgCounts.band_10_15 || 0 },
    { range: '15+ LPA', count: pkgCounts.band_15_plus || 0 },
  ].filter((band) => band.count > 0);

  // Real monthly hiring series respecting filters
  const hasFilters =
    (filters.batch && filters.batch !== 'All') ||
    (filters.department && filters.department !== 'All') ||
    (filters.company && filters.company !== 'All') ||
    Boolean(filters.startDate) ||
    Boolean(filters.endDate);

  let monthlyHiring = [];
  if (!hasFilters) {
    const monthlyRes = await pool.query(
      `SELECT report_month AS month, total_placed::int AS hired
       FROM monthly_reports
       WHERE college_id = $1
       ORDER BY report_month ASC`,
      [collegeId]
    );
    monthlyHiring = monthlyRes.rows;
  }

  if (monthlyHiring.length === 0) {
    const dynMonthlyRes = await pool.query(
      `SELECT
        TO_CHAR(COALESCE(updated_at, created_at), 'YYYY-MM') AS month,
        COUNT(*)::int AS hired
       FROM students
       WHERE ${whereClause}
         AND placement_status = 'Placed'
       GROUP BY TO_CHAR(COALESCE(updated_at, created_at), 'YYYY-MM'),
                DATE_TRUNC('month', COALESCE(updated_at, created_at))
       ORDER BY DATE_TRUNC('month', COALESCE(updated_at, created_at)) ASC`,
      params
    );
    monthlyHiring = dynMonthlyRes.rows;
  }

  return {
    college_id: collegeId,
    total_students: total,
    total_placed: placed,
    placement_rate: parseFloat(placementRate),
    average_package: parseFloat(stats.average_package || 0),
    top_recruiter: topRecruiter,
    active_drives: activeDrives,
    total_companies: totalCompanies,
    package_distribution: packageDistribution,
    monthly_hiring: monthlyHiring,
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
      COALESCE(MAX(${SQL_PKG_VALUE}), 0)::numeric(8,2) as highest_package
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
