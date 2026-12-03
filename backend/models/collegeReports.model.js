
import { pool } from "../config/db.js";
import {
  getPlacementAnalytics,
  getCompanyAnalytics,
  getDepartmentAnalytics,
  getDashboardAnalytics,
} from "./collegeAnalytics.model.js";

import { buildStudentFilterWhere } from "./collegeAnalytics.model.js";

const getReports = async ({ limit = 20, offset = 0, type, status, collegeId = null } = {}) => {
  const values = [];
  let query =
    'SELECT id, title, type, status, format, content, college_id AS "collegeId", created_at AS "createdAt", updated_at AS "updatedAt" FROM generated_reports WHERE 1=1';

  if (collegeId !== null && collegeId !== undefined) {
    values.push(Number(collegeId));
    query += ` AND college_id = $${values.length}`;
  }

  if (type) {
    values.push(type);
    query += ` AND type = $${values.length}`;
  }

  if (status) {
    values.push(status);
    query += ` AND status = $${values.length}`;
  }

  values.push(limit, offset);
  query += ` ORDER BY created_at DESC LIMIT $${values.length - 1} OFFSET $${values.length}`;

  return (await pool.query(query, values)).rows;
};

const countReports = async ({ type, status, collegeId = null } = {}) => {
  const values = [];
  let query = "SELECT COUNT(*)::INTEGER AS total FROM generated_reports WHERE 1=1";

  if (collegeId !== null && collegeId !== undefined) {
    values.push(Number(collegeId));
    query += ` AND college_id = $${values.length}`;
  }

  if (type) {
    values.push(type);
    query += ` AND type = $${values.length}`;
  }

  if (status) {
    values.push(status);
    query += ` AND status = $${values.length}`;
  }

  return (await pool.query(query, values)).rows[0]?.total || 0;
};

const createReport = async (payload = {}) => {
  const createdBy =
    Number.isInteger(Number(payload.createdBy)) && Number(payload.createdBy) > 0
      ? Number(payload.createdBy)
      : null;
  const legacyCreatedBy =
    payload.legacyCreatedBy ??
    payload.legacy_created_by ??
    (createdBy !== null ? String(createdBy) : null);
  const collegeId =
    Number.isInteger(Number(payload.collegeId ?? payload.college_id)) &&
    Number(payload.collegeId ?? payload.college_id) > 0
      ? Number(payload.collegeId ?? payload.college_id)
      : null;

  const result = await pool.query(
    `INSERT INTO generated_reports
      (title, type, status, format, content, created_by, legacy_created_by, college_id, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())
     RETURNING id, title, type, status, format, content,
       created_by AS "createdBy", legacy_created_by AS "legacyCreatedBy",
       college_id AS "collegeId",
       created_at AS "createdAt", updated_at AS "updatedAt"`,
    [
      payload.title || "Generated Report",
      payload.type || "dashboard",
      payload.status || "completed",
      payload.format || "json",
      payload.content ? JSON.stringify(payload.content) : "{}",
      createdBy,
      legacyCreatedBy,
      collegeId,
    ]
  );

  return result.rows[0];
};

const createHistoryEntry = async ({ reportId, action = "generated" } = {}) =>
  (
    await pool.query(
      `INSERT INTO report_history (report_id, action, created_at)
       VALUES ($1, $2, NOW())
       RETURNING id, report_id AS "reportId", action, created_at AS "createdAt"`,
      [reportId, action]
    )
  ).rows[0];

const getReportById = async (id, collegeId = null) => {
  const values = [id];
  let query =
    'SELECT id, title, type, status, format, content, college_id AS "collegeId", created_at AS "createdAt", updated_at AS "updatedAt" FROM generated_reports WHERE id = $1';

  if (collegeId !== null && collegeId !== undefined) {
    values.push(Number(collegeId));
    query += ` AND college_id = $${values.length}`;
  }

  return (await pool.query(query, values)).rows[0] || null;
};

const deleteReport = async (id, collegeId = null) => {
  const values = [id];
  let query = "DELETE FROM generated_reports WHERE id = $1";

  if (collegeId !== null && collegeId !== undefined) {
    values.push(Number(collegeId));
    query += ` AND college_id = $${values.length}`;
  }

  query += " RETURNING id";
  return (await pool.query(query, values)).rows[0] || null;
};

const getMonthlyReport = async (collegeId, { month } = {}) => {
  const result = month
    ? await pool.query(
        "SELECT * FROM monthly_reports WHERE college_id = $1 AND report_month = $2",
        [collegeId, month]
      )
    : await pool.query(
        "SELECT * FROM monthly_reports WHERE college_id = $1 ORDER BY report_month DESC LIMIT 1",
        [collegeId]
      );

  return result.rows[0] || null;
};

const getYearlyReport = async (collegeId, { year } = {}) => {
  const result = year
    ? await pool.query(
        "SELECT * FROM yearly_reports WHERE college_id = $1 AND report_year = $2",
        [collegeId, Number.parseInt(year, 10)]
      )
    : await pool.query(
        "SELECT * FROM yearly_reports WHERE college_id = $1 ORDER BY report_year DESC LIMIT 1",
        [collegeId]
      );

  return result.rows[0] || null;
};

/**
 * Fetch actual college records for report generation.
 */
const exportAnalyticsReport = async (
  collegeId,
  reportType = "dashboard",
  filters = {}
) => {
  const normalizedFilters = {
    ...filters,
    department:
      !filters.department ||
      filters.department.toLowerCase().includes("all")
        ? "All"
        : filters.department,
    company:
      !filters.company ||
      filters.company.toLowerCase().includes("all")
        ? "All"
        : filters.company,
    batch:
      !filters.batch ||
      filters.batch.toLowerCase().includes("all")
        ? "All"
        : filters.batch,
  };

  switch (reportType.toLowerCase()) {
    case "placements":
    case "placement":
      return getPlacementAnalytics(collegeId, normalizedFilters);

    case "companies":
    case "company":
      return getCompanyAnalytics(collegeId, normalizedFilters);

    case "departments":
    case "department":
      return getDepartmentAnalytics(collegeId, normalizedFilters);

    case "students": {
      const { whereClause, params } = buildStudentFilterWhere(
        collegeId,
        normalizedFilters
      );

      return (
        await pool.query(
          `SELECT enrollment_no, name, email, department, course,
                  cgpa, placement_status, placed_at, package
           FROM students
           WHERE ${whereClause}
           ORDER BY name ASC`,
          params
        )
      ).rows;
    }

    case "dashboard":
    case "analytics":
    default:
      return [await getDashboardAnalytics(collegeId, normalizedFilters)];
  }
};

export {
  getReports,
  countReports,
  createReport,
  createHistoryEntry,
  getReportById,
  deleteReport,
  getMonthlyReport,
  getYearlyReport,
  exportAnalyticsReport,
};

export default {
  getReports,
  countReports,
  createReport,
  createHistoryEntry,
  getReportById,
  deleteReport,
  getMonthlyReport,
  getYearlyReport,
  exportAnalyticsReport,
};
