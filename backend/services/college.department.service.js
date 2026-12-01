// import * as departmentModel from "../models/college.department.models.js";
// import * as statsModel from "../models/college.departmentstatistics.models.js";

// /**
//  * Location: backend/services/college.department.service.js
//  */

// const formatDepartment = (row) => ({
//   id: row.id,
//   name: row.name,
//   code: row.code,
//   hod: row.hod,
//   description: row.description,

//   isActive: row.is_active,
//   createdAt: row.created_at,
//   updatedAt: row.updated_at,

//   // Statistics
//   totalStudents: Number(row.total_students ?? 0),
//   totalCourses: Number(row.total_courses ?? 0),
//   totalFaculty: Number(row.total_faculty ?? 0),
//   averageCredits: Number(row.average_credits ?? 0),
// });

// export const getDepartments = async ({
//   page = 1,
//   pageSize = 20,
//   activeOnly = false,
//   collegeId = null,
// } = {}) => {
//   const limit = Math.min(Math.max(Number(pageSize) || 20, 1), 100);
//   const offset = (Math.max(Number(page) || 1, 1) - 1) * limit;

//   const [rows, total] = await Promise.all([
//     departmentModel.getAllDepartments({
//       limit,
//       offset,
//       activeOnly,
//       collegeId,
//     }),
//     departmentModel.countDepartments({
//       activeOnly,
//     }),
//   ]);

//   return {
//     departments: rows.map(formatDepartment),
//     meta: {
//       page: Math.max(Number(page) || 1, 1),
//       pageSize: limit,
//       total,
//       totalPages: Math.ceil(total / limit) || 1,
//     },
//   };
// };

// export const getDepartment = async (id, collegeId = null) => {
//   const department = await departmentModel.getDepartmentById(id, collegeId);

//   if (!department) {
//     const err = new Error(`Department with id ${id} was not found.`);
//     err.statusCode = 404;
//     throw err;
//   }

//   return formatDepartment(department);
// };

// export const addDepartment = async (payload) => {
//   const { name, code, hod, description } = payload;

//   const normalizedCode = code.trim().toUpperCase();

//   const [existingByCode, existingByName] = await Promise.all([
//     departmentModel.getDepartmentByCode(normalizedCode),
//     departmentModel.getDepartmentByName(name.trim()),
//   ]);

//   if (existingByCode) {
//     const err = new Error(
//       `Department code "${normalizedCode}" is already in use.`
//     );
//     err.statusCode = 409;
//     throw err;
//   }

//   if (existingByName) {
//     const err = new Error(
//       `Department name "${name}" is already in use.`
//     );
//     err.statusCode = 409;
//     throw err;
//   }

//   const created = await departmentModel.createDepartment({
//     name: name.trim(),
//     code: normalizedCode,
//     hod,
//     description,
//   });

//   // Create statistics row
//   if (payload.totalCourses !== undefined || payload.totalStudents !== undefined || payload.totalFaculty !== undefined) {
//     const numCourses = payload.totalCourses !== undefined && payload.totalCourses !== "" && !Number.isNaN(Number(payload.totalCourses))
//       ? Number(payload.totalCourses)
//       : undefined;
//     const numStudents = payload.totalStudents !== undefined && payload.totalStudents !== "" && !Number.isNaN(Number(payload.totalStudents))
//       ? Number(payload.totalStudents)
//       : undefined;
//     await statsModel.updateDepartmentStatistics(created.id, {
//       totalCourses: numCourses,
//       totalStudents: numStudents,
//       totalFaculty: payload.totalFaculty !== undefined ? Number(payload.totalFaculty) : undefined,
//     });
//   } else {
//     await statsModel.recomputeDepartmentStatistics(created.id);
//   }

//   // Fetch updated department including statistics
//   const department = await departmentModel.getDepartmentById(created.id);

//   return formatDepartment(department);
// };

// export const editDepartment = async (id, payload) => {
//   const existing = await departmentModel.getDepartmentById(id);

//   if (!existing) {
//     const err = new Error(`Department with id ${id} was not found.`);
//     err.statusCode = 404;
//     throw err;
//   }

//   const fields = {};

//   if (payload.name !== undefined)
//     fields.name = payload.name.trim();

//   if (payload.code !== undefined)
//     fields.code = payload.code.trim().toUpperCase();

//   if (payload.hod !== undefined)
//     fields.hod = payload.hod;

//   if (payload.description !== undefined)
//     fields.description = payload.description;

//   if (payload.isActive !== undefined)
//     fields.is_active = payload.isActive;

//   if (fields.code && fields.code !== existing.code) {
//     const owner = await departmentModel.getDepartmentByCode(fields.code);

//     if (owner && owner.id !== Number(id)) {
//       const err = new Error(
//         `Department code "${fields.code}" is already in use.`
//       );
//       err.statusCode = 409;
//       throw err;
//     }
//   }

//   if (fields.name && fields.name !== existing.name) {
//     const owner = await departmentModel.getDepartmentByName(fields.name);

//     if (owner && owner.id !== Number(id)) {
//       const err = new Error(
//         `Department name "${fields.name}" is already in use.`
//       );
//       err.statusCode = 409;
//       throw err;
//     }
//   }

//   await departmentModel.updateDepartment(id, fields);

//   if (payload.totalCourses !== undefined || payload.courses !== undefined || payload.totalStudents !== undefined || payload.totalFaculty !== undefined) {
//     const numCourses = payload.totalCourses !== undefined
//       ? Number(payload.totalCourses)
//       : (Array.isArray(payload.courses) ? payload.courses.length : undefined);

//     await statsModel.updateDepartmentStatistics(id, {
//       totalCourses: numCourses,
//       totalStudents: payload.totalStudents !== undefined ? Number(payload.totalStudents) : undefined,
//       totalFaculty: payload.totalFaculty !== undefined ? Number(payload.totalFaculty) : undefined,
//     });
//   } else {
//     // Recompute statistics after update
//     await statsModel.recomputeDepartmentStatistics(id);
//   }

//   // Return updated department with statistics
//   const updated = await departmentModel.getDepartmentById(id);

//   return formatDepartment(updated);
// };

// export const removeDepartment = async (id) => {
//   const existing = await departmentModel.getDepartmentById(id);

//   if (!existing) {
//     const err = new Error(`Department with id ${id} was not found.`);
//     err.statusCode = 404;
//     throw err;
//   }

//   await departmentModel.deleteDepartment(id);

//   return {
//     id: Number(id),
//   };
// };

// export const searchDepartments = async (
//   searchTerm,
//   {
//     page = 1,
//     pageSize = 20,
//     collegeId = null,
//   } = {}
// ) => {
//   const limit = Math.min(Math.max(Number(pageSize) || 20, 1), 100);

//   const offset =
//     (Math.max(Number(page) || 1, 1) - 1) * limit;

//   const rows = await departmentModel.searchDepartments(
//     searchTerm.trim(),
//     {
//       limit,
//       offset,
//       collegeId,
//     }
//   );

//   return rows.map(formatDepartment);
// };

// export default {
//   getDepartments,
//   getDepartment,
//   addDepartment,
//   editDepartment,
//   removeDepartment,
//   searchDepartments,
// };






import { pool } from "../config/db.js";
import * as departmentModel from "../models/college.department.models.js";
import * as statsModel from "../models/college.departmentstatistics.models.js";

/**
 * Location: backend/services/college.department.service.js
 */

const formatDepartment = (row) => {
  if (!row) return null;

  return {
    id: row.id,
    name: row.name,
    code: row.code,
    hod: row.hod,
    description: row.description,

    isActive: row.is_active,
    isConfiguredOnly: row.is_configured_only === true,

    createdAt: row.created_at,
    updatedAt: row.updated_at,

    totalStudents: Number(row.total_students ?? 0),
    totalCourses: Number(row.total_courses ?? 0),
    totalFaculty: Number(row.total_faculty ?? 0),
    averageCredits: Number(row.average_credits ?? 0),
  };
};

const createError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const isSharedDepartment = (department) =>
  department.college_id === null ||
  department.college_id === undefined;

// ======================================================
// GET ALL DEPARTMENTS
// ======================================================

export const getDepartments = async ({
  page = 1,
  pageSize = 20,
  activeOnly = false,
  collegeId = null,
} = {}) => {
  const currentPage = Math.max(Number(page) || 1, 1);
  const limit = Math.min(Math.max(Number(pageSize) || 20, 1), 100);
  const offset = (currentPage - 1) * limit;

  const [rows, total] = await Promise.all([
    departmentModel.getAllDepartments({
      limit,
      offset,
      activeOnly,
      collegeId,
    }),

    departmentModel.countDepartments({
      activeOnly,
      collegeId,
    }),
  ]);

  return {
    departments: rows.map(formatDepartment),
    meta: {
      page: currentPage,
      pageSize: limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

// ======================================================
// GET DEPARTMENT BY ID
// ======================================================

export const getDepartment = async (id, collegeId = null) => {
  const department = await departmentModel.getDepartmentById(
    id,
    collegeId
  );

  if (!department) {
    throw createError(
      `Department with id ${id} was not found.`,
      404
    );
  }

  return formatDepartment(department);
};

// ======================================================
// ADD DEPARTMENT
// ======================================================

export const addDepartment = async (
  payload,
  collegeId = null
) => {
  const name = String(payload.name || "").trim();
  const code = String(payload.code || "").trim().toUpperCase();

  if (!name || !code) {
    throw createError(
      "Department name and code are required.",
      400
    );
  }

  const [existingByCode, existingByName] = await Promise.all([
    departmentModel.getDepartmentByCode(code, collegeId),
    departmentModel.getDepartmentByName(name, collegeId),
  ]);

  if (existingByCode) {
    throw createError(
      `Department code "${code}" is already in use.`,
      409
    );
  }

  if (existingByName) {
    throw createError(
      `Department name "${name}" is already in use.`,
      409
    );
  }

  const created = await departmentModel.createDepartment({
    name,
    code,
    hod: payload.hod,
    description: payload.description,
    collegeId,
  });

  await statsModel.recomputeDepartmentStatistics(created.id);

  const department = await departmentModel.getDepartmentById(
    created.id,
    collegeId
  );

  return formatDepartment(department);
};

// ======================================================
// EDIT DEPARTMENT
// ======================================================

export const editDepartment = async (
  id,
  payload,
  collegeId = null
) => {
  const existing = await departmentModel.getDepartmentById(
    id,
    collegeId
  );

  if (!existing) {
    throw createError(
      `Department with id ${id} was not found.`,
      404
    );
  }

  if (
    collegeId !== null &&
    collegeId !== undefined &&
    isSharedDepartment(existing)
  ) {
    throw createError(
      "This is a shared department and cannot be edited by a college account.",
      403
    );
  }

  const fields = {};

  if (payload.name !== undefined) {
    fields.name = String(payload.name).trim();
  }

  if (payload.code !== undefined) {
    fields.code = String(payload.code).trim().toUpperCase();
  }

  if (payload.hod !== undefined) {
    fields.hod = payload.hod ? String(payload.hod).trim() : null;
  }

  if (payload.description !== undefined) {
    fields.description = payload.description;
  }

  if (payload.isActive !== undefined) {
    fields.is_active = payload.isActive;
  }

  if (fields.code && fields.code !== existing.code) {
    const owner = await departmentModel.getDepartmentByCode(
      fields.code,
      collegeId
    );

    if (owner && owner.id !== Number(id)) {
      throw createError(
        `Department code "${fields.code}" is already in use.`,
        409
      );
    }
  }

  if (fields.name && fields.name !== existing.name) {
    const owner = await departmentModel.getDepartmentByName(
      fields.name,
      collegeId
    );

    if (owner && owner.id !== Number(id)) {
      throw createError(
        `Department name "${fields.name}" is already in use.`,
        409
      );
    }
  }

  const updatedRow = await departmentModel.updateDepartment(
    id,
    fields,
    collegeId
  );

  if (!updatedRow) {
    throw createError(
      `Department with id ${id} could not be updated.`,
      404
    );
  }

  if (fields.name && fields.name !== existing.name) {
    const targetCollegeId = collegeId || existing.college_id;
    if (targetCollegeId) {
      await pool.query(
        `UPDATE colleges
         SET departments = array_replace(departments, $1, $2)
         WHERE id = $3`,
        [existing.name, fields.name, targetCollegeId]
      );
      await pool.query(
        `UPDATE students
         SET department = $1
         WHERE (college_id = $2 OR college_id IS NULL)
           AND (department_id = $3 OR department = $4)`,
        [fields.name, targetCollegeId, id, existing.name]
      );
    }
  }

  if (payload.totalCourses !== undefined || payload.totalStudents !== undefined) {
    await pool.query(
      `INSERT INTO department_statistics (department_id, total_courses, total_students, updated_at)
       VALUES ($1, COALESCE($2, 0), COALESCE($3, 0), NOW())
       ON CONFLICT (department_id)
       DO UPDATE SET
         total_courses = COALESCE($2, department_statistics.total_courses),
         total_students = COALESCE($3, department_statistics.total_students),
         updated_at = NOW()`,
      [
        id,
        payload.totalCourses !== undefined && payload.totalCourses !== "" ? Number(payload.totalCourses) : null,
        payload.totalStudents !== undefined && payload.totalStudents !== "" ? Number(payload.totalStudents) : null,
      ]
    );
  }

  await statsModel.recomputeDepartmentStatistics(id);

  const updated = await departmentModel.getDepartmentById(
    id,
    collegeId
  );

  return formatDepartment(updated);
};

// ======================================================
// DELETE DEPARTMENT
// ======================================================

export const removeDepartment = async (
  id,
  collegeId = null
) => {
  const existing = await departmentModel.getDepartmentById(
    id,
    collegeId
  );

  if (!existing) {
    throw createError(
      `Department with id ${id} was not found.`,
      404
    );
  }

  if (
    collegeId !== null &&
    collegeId !== undefined &&
    isSharedDepartment(existing)
  ) {
    throw createError(
      "This is a shared department and cannot be deleted by a college account.",
      403
    );
  }

  const deleted = await departmentModel.deleteDepartment(
    id,
    collegeId
  );

  if (!deleted) {
    throw createError(
      `Department with id ${id} could not be deleted.`,
      404
    );
  }

  return {
    id: Number(id),
  };
};

// ======================================================
// SEARCH DEPARTMENTS
// ======================================================

export const searchDepartments = async (
  searchTerm,
  {
    page = 1,
    pageSize = 20,
    collegeId = null,
  } = {}
) => {
  const limit = Math.min(Math.max(Number(pageSize) || 20, 1), 100);
  const offset = (Math.max(Number(page) || 1, 1) - 1) * limit;

  const rows = await departmentModel.searchDepartments(
    String(searchTerm || "").trim(),
    {
      limit,
      offset,
      collegeId,
    }
  );

  return rows.map(formatDepartment);
};

export default {
  getDepartments,
  getDepartment,
  addDepartment,
  editDepartment,
  removeDepartment,
  searchDepartments,
};
