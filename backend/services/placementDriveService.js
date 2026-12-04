import { pool } from "../config/db.js";
import * as DriveModel from "../models/placementDriveModel.js";

const mapRecruitmentDriveForCollege = (row) => ({
  id: `rec_${row.id}`,
  driveSource: "recruitment_drive",
  recruitmentDriveId: Number(row.id),
  companyId: Number(row.company_id),
  college_id: null,
  company: row.company_name || "Company",
  role: row.role || "Software Engineer",
  package: row.salary_package || "Not specified",
  drive_date: row.drive_date,
  deadline: row.deadline,
  location: row.location || row.work_mode || "Remote",
  hiring_process: row.current_stage || "Application",
  status: String(row.status || "").toLowerCase() === "completed" ? "Completed" : "Open",
  cgpa_cutoff: null,
  allowed_branches: row.department ? [row.department] : [],
  eligible_courses: [],
  eligible_batches: [],
  skills: Array.isArray(row.required_skills) ? row.required_skills.join(", ") : "",
  total_applied: Number(row.total_applied || 0),
  total_selected: Number(row.total_selected || 0),
  rounds: [],
  isReadOnlyForCollege: true,
  created_at: row.created_at,
  updated_at: row.updated_at,
});

export const getPlacementDrives = async (scope = {}) => {
  const collegeDrives = await DriveModel.getAllPlacementDrives(scope);
  const annotatedCollegeDrives = collegeDrives.map((d) => ({
    ...d,
    driveSource: "placement_drive",
    isReadOnlyForCollege: false,
  }));

  const collegeFilter = scope?.collegeId ? Number(scope.collegeId) : null;
  const recParams = collegeFilter ? [collegeFilter] : [];
  const collegeScopeCond = collegeFilter ? "AND sdp.college_id = $1" : "";

  const recRes = await pool.query(
    `SELECT
       rd.id,
       rd.company_id,
       c.name AS company_name,
       COALESCE(rd.job_title, rd.title) AS role,
       rd.department,
       rd.required_skills,
       rd.salary_package,
       rd.work_mode,
       rd.location,
       rd.current_stage,
       rd.status,
       TO_CHAR(COALESCE(rd.deadline, rd.application_deadline, rd.created_at), 'YYYY-MM-DD') AS drive_date,
       TO_CHAR(COALESCE(rd.deadline, rd.application_deadline), 'YYYY-MM-DD') AS deadline,
       rd.created_at,
       rd.updated_at,
       (SELECT COUNT(*)::int FROM student_drive_progress sdp WHERE sdp.drive_id = rd.id ${collegeScopeCond}) AS total_applied,
       (SELECT COUNT(*)::int FROM student_drive_progress sdp WHERE sdp.drive_id = rd.id ${collegeScopeCond} AND (LOWER(COALESCE(sdp.stage, '')) IN ('selected', 'hired') OR LOWER(COALESCE(sdp.current_stage, '')) = 'selection')) AS total_selected
     FROM recruitment_drives rd
     JOIN companies c ON c.id = rd.company_id
     WHERE LOWER(COALESCE(c.status, '')) = 'approved'
       AND LOWER(COALESCE(rd.status, '')) IN ('active', 'completed')
       AND COALESCE(rd.frozen, false) = false
     ORDER BY rd.created_at DESC, rd.id DESC`,
    recParams,
  );

  const companyDrives = recRes.rows.map(mapRecruitmentDriveForCollege);
  return [...companyDrives, ...annotatedCollegeDrives];
};

export const getPlacementDrive = async (id) => {
  if (typeof id === "string" && id.startsWith("rec_")) {
    const recId = Number(id.slice(4));
    if (Number.isInteger(recId) && recId > 0) {
      const recRes = await pool.query(
        `SELECT
           rd.id, rd.company_id, c.name AS company_name,
           COALESCE(rd.job_title, rd.title) AS role,
           rd.department, rd.required_skills, rd.salary_package, rd.work_mode, rd.location,
           rd.current_stage, rd.status,
           TO_CHAR(COALESCE(rd.deadline, rd.application_deadline, rd.created_at), 'YYYY-MM-DD') AS drive_date,
           TO_CHAR(COALESCE(rd.deadline, rd.application_deadline), 'YYYY-MM-DD') AS deadline,
           rd.created_at, rd.updated_at,
           (SELECT COUNT(*)::int FROM student_drive_progress sdp WHERE sdp.drive_id = rd.id) AS total_applied,
           (SELECT COUNT(*)::int FROM student_drive_progress sdp WHERE sdp.drive_id = rd.id AND (LOWER(COALESCE(sdp.stage, '')) IN ('selected', 'hired') OR LOWER(COALESCE(sdp.current_stage, '')) = 'selection')) AS total_selected
         FROM recruitment_drives rd
         JOIN companies c ON c.id = rd.company_id
         WHERE rd.id = $1 AND LOWER(COALESCE(c.status, '')) = 'approved' AND COALESCE(rd.frozen, false) = false
         LIMIT 1`,
        [recId],
      );
      if (recRes.rows[0]) return mapRecruitmentDriveForCollege(recRes.rows[0]);
    }
    const error = new Error("Placement Drive not found");
    error.statusCode = 404;
    throw error;
  }

  const drive = await DriveModel.getPlacementDriveById(id);
  if (!drive) {
    const error = new Error("Placement Drive not found");
    error.statusCode = 404;
    throw error;
  }
  return drive;
};

export const addPlacementDrive = async (data) => {
  return await DriveModel.createPlacementDrive(data);
};

export const editPlacementDrive = async (id, data) => {
  const drive = await DriveModel.getPlacementDriveById(id);
  if (!drive) {
    const error = new Error("Placement Drive not found");
    error.statusCode = 404;
    throw error;
  }
  return await DriveModel.updatePlacementDrive(id, data);
};

export const removePlacementDrive = async (id) => {
  const drive = await DriveModel.getPlacementDriveById(id);
  if (!drive) {
    const error = new Error("Placement Drive not found");
    error.statusCode = 404;
    throw error;
  }
  return await DriveModel.deletePlacementDrive(id);
};

export const searchPlacementDrives = async (query, scope = {}) => {
  if (!query) return await DriveModel.getAllPlacementDrives(scope);
  return await DriveModel.searchPlacementDrives(query, scope);
};

export const getDriveStatistics = async (scope = {}) => {
  return await DriveModel.getDriveStatistics(scope);
};
