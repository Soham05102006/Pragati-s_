import { pool } from "../config/db.js";
import { resolveUserIntId } from "./userResolver.js";
import { resolveCollegeId } from "../services/collegeContext.service.js";
import { getPlacementDriveById } from "../models/placementDriveModel.js";

const normalizeName = (val) => String(val || "").trim().toLowerCase();

const forbidden = (message) => {
  const err = new Error(message);
  err.statusCode = 403;
  return err;
};

/**
 * Resolves the verified company row owned by the authenticated user.
 */
export const resolveVerifiedCompany = async (user) => {
  if (!user || user.role !== "company") return null;

  const rawId = user.id ?? user.uid ?? user.userId ?? user.authUserId;
  const intUserId = await resolveUserIntId(rawId);
  if (!intUserId) return null;

  const res = await pool.query(
    `SELECT c.id, c.name
     FROM companies c
     JOIN users u ON u.id = c.user_id
     WHERE u.id = $1 AND u.role = 'company'
     LIMIT 2`,
    [intUserId]
  );

  if (res.rows.length !== 1) return null;
  const company = res.rows[0];

  if (user.companyId != null && Number(user.companyId) !== Number(company.id)) {
    return null;
  }

  return company;
};

/**
 * Enforces resource ownership when creating a placement drive.
 */
export const authorizePlacementDriveCreate = async (req) => {
  const role = req.user?.role;
  if (role === "admin") {
    return { role: "admin" };
  }

  if (role === "company") {
    const company = await resolveVerifiedCompany(req.user);
    if (!company) {
      throw forbidden("Forbidden: Verified company profile required");
    }
    if (
      req.body?.company &&
      normalizeName(req.body.company) !== normalizeName(company.name)
    ) {
      throw forbidden("Forbidden: Cannot create placement drive for another company");
    }
    if (req.body) {
      req.body.company = company.name;
      req.body.college_id = null;
    }
    return { role: "company", companyId: company.id, companyName: company.name };
  }

  if (role === "college") {
    const collegeId = await resolveCollegeId(req.user);
    if (!collegeId) {
      throw forbidden("Forbidden: Unable to resolve verified college profile");
    }
    req.body = req.body || {};
    req.body.college_id = collegeId;
    return { role: "college", collegeId };
  }

  throw forbidden("Forbidden: insufficient permissions");
};

/**
 * Enforces resource ownership when mutating or inspecting an existing placement drive.
 * @param {object} req
 * @param {number|string} driveId
 * @param {{ mode?: "write" | "tenant_nomination" }} [options]
 */
export const authorizePlacementDriveAccess = async (
  req,
  driveId,
  { mode = "write" } = {}
) => {
  const role = req.user?.role;
  if (!["admin", "college", "company"].includes(role)) {
    throw forbidden("Forbidden: insufficient permissions");
  }

  const drive = await getPlacementDriveById(driveId);
  if (!drive) {
    const err = new Error("Placement Drive not found");
    err.statusCode = 404;
    throw err;
  }

  if (role === "admin") {
    return { role: "admin", drive };
  }

  if (role === "company") {
    const company = await resolveVerifiedCompany(req.user);
    if (!company) {
      throw forbidden("Forbidden: Verified company profile required");
    }
    if (normalizeName(drive.company) !== normalizeName(company.name)) {
      throw forbidden("Forbidden: Placement drive belongs to another company");
    }
    if (
      req.body?.company &&
      normalizeName(req.body.company) !== normalizeName(company.name)
    ) {
      throw forbidden("Forbidden: Cannot reassign placement drive to another company");
    }
    return { role: "company", companyId: company.id, companyName: company.name, drive };
  }

  const collegeId = await resolveCollegeId(req.user);
  if (!collegeId) {
    throw forbidden("Forbidden: Unable to resolve verified college profile");
  }

  if (mode !== "tenant_nomination") {
    if (
      drive.college_id === null ||
      drive.college_id === undefined ||
      Number(drive.college_id) !== Number(collegeId)
    ) {
      throw forbidden("Forbidden: Placement drive belongs to another college or company");
    }
  }

  return { role: "college", collegeId, drive };
};

/**
 * Verifies every requested student ID belongs strictly to the authenticated college.
 */
export const assertCollegeOwnsStudentIds = async (collegeId, rawStudentIds) => {
  const ids = (Array.isArray(rawStudentIds) ? rawStudentIds : [rawStudentIds])
    .map((v) => Number(v))
    .filter((v) => Number.isInteger(v) && v > 0);

  if (ids.length === 0) {
    const err = new Error("Valid positive student IDs are required");
    err.statusCode = 400;
    throw err;
  }

  const uniqueIds = [...new Set(ids)];
  const res = await pool.query(
    `SELECT id, college_id FROM students WHERE id = ANY($1::int[])`,
    [uniqueIds]
  );

  if (res.rows.length !== uniqueIds.length) {
    throw forbidden("Forbidden: One or more student IDs do not belong to your college");
  }

  for (const row of res.rows) {
    if (row.college_id == null || Number(row.college_id) !== Number(collegeId)) {
      throw forbidden("Forbidden: Cannot access or modify students belonging to another college");
    }
  }
};
