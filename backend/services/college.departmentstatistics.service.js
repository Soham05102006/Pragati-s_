// import * as statsModel from "../models/college.departmentstatistics.models.js";
// import * as departmentModel from "../models/college.department.models.js";

// /**
//  * Location: backend/services/college.departmentstatistics.service.js
//  */

// const formatStatistics = (row) => ({
//   departmentId: row.department_id,
//   departmentName: row.department_name,
//   departmentCode: row.department_code,
//   totalCourses: row.total_courses,
//   totalStudents: row.total_students,
//   totalFaculty: row.total_faculty,
//   averageCredits: Number(row.average_credits),
//   updatedAt: row.updated_at,
// });

// // =====================================================
// // GET
// // =====================================================

// export const getStatistics = async (departmentId = null) => {
//   if (departmentId) {
//     const department =
//       await departmentModel.getDepartmentById(departmentId);

//     if (!department) {
//       const err = new Error(
//         `Department with id ${departmentId} was not found.`
//       );
//       err.statusCode = 404;
//       throw err;
//     }

//     let stats =
//       await statsModel.getDepartmentStatistics(departmentId);

//     if (!stats) {
//       stats =
//         await statsModel.recomputeDepartmentStatistics(
//           departmentId
//         );
//     }

//     stats.department_name = department.name;
//     stats.department_code = department.code;

//     return formatStatistics(stats);
//   }

//   const rows =
//     await statsModel.getDepartmentStatistics();

//   return rows.map(formatStatistics);
// };

// // =====================================================
// // UPDATE
// // =====================================================

// export const updateStatistics = async (payload) => {

//   const departmentId = Number(
//     payload.departmentId ?? payload.department_id
//   );

//   const department =
//     await departmentModel.getDepartmentById(departmentId);

//   if (!department) {
//     const err = new Error(
//       `Department with id ${departmentId} was not found.`
//     );
//     err.statusCode = 404;
//     throw err;
//   }

//   const {
//     totalCourses,
//     totalStudents,
//     totalFaculty,
//   } = payload;

//   const numCourses =
//     totalCourses !== undefined && totalCourses !== "" && !Number.isNaN(Number(totalCourses))
//       ? Number(totalCourses)
//       : undefined;

//   // Only recompute from college_courses if totalCourses was not explicitly provided
//   if (numCourses === undefined) {
//     await statsModel.recomputeDepartmentStatistics(
//       departmentId
//     );
//   }

//   // Then update editable fields
//   const updated =
//     await statsModel.updateDepartmentStatistics(
//       departmentId,
//       {
//         totalCourses: numCourses,
//         totalStudents: totalStudents !== undefined && totalStudents !== "" && !Number.isNaN(Number(totalStudents)) ? Number(totalStudents) : undefined,
//         totalFaculty: totalFaculty !== undefined && totalFaculty !== "" && !Number.isNaN(Number(totalFaculty)) ? Number(totalFaculty) : undefined,
//       }
//     );

//   updated.department_name = department.name;
//   updated.department_code = department.code;

//   return formatStatistics(updated);
// };

// export default {
//   getStatistics,
//   updateStatistics,
// };/


import * as statsModel from "../models/college.departmentstatistics.models.js";
import * as departmentModel from "../models/college.department.models.js";

/**
 * Location: backend/services/college.departmentstatistics.service.js
 */

const formatStatistics = (row) => ({
  departmentId: row.department_id,
  departmentName: row.department_name,
  departmentCode: row.department_code,
  totalCourses: Number(row.total_courses) || 0,
  totalStudents: Number(row.total_students) || 0,
  totalFaculty: Number(row.total_faculty) || 0,
  averageCredits: Number(row.average_credits) || 0,
  updatedAt: row.updated_at,
});

// GET STATISTICS
export const getStatistics = async (departmentId = null) => {
  if (departmentId) {
    const department =
      await departmentModel.getDepartmentById(departmentId);

    if (!department) {
      const err = new Error(
        `Department with id ${departmentId} was not found.`
      );
      err.statusCode = 404;
      throw err;
    }

    let stats =
      await statsModel.getDepartmentStatistics(departmentId);

    if (!stats) {
      stats =
        await statsModel.recomputeDepartmentStatistics(departmentId);
    }

    stats.department_name = department.name;
    stats.department_code = department.code;

    return formatStatistics(stats);
  }

  const rows = await statsModel.getDepartmentStatistics();

  return rows.map(formatStatistics);
};

// UPDATE STATISTICS
export const updateStatistics = async (payload) => {
  const departmentId = Number(
    payload.departmentId ?? payload.department_id
  );

  if (!Number.isInteger(departmentId) || departmentId <= 0) {
    const err = new Error("A valid department ID is required.");
    err.statusCode = 400;
    throw err;
  }

  const department =
    await departmentModel.getDepartmentById(departmentId);

  if (!department) {
    const err = new Error(
      `Department with id ${departmentId} was not found.`
    );
    err.statusCode = 404;
    throw err;
  }

  // Always recalculate students from actual student records.
  // Never accept totalStudents from the frontend.
  await statsModel.recomputeDepartmentStatistics(departmentId);

  const parseOptionalNumber = (value) => {
    if (
      value === undefined ||
      value === null ||
      value === "" ||
      Number.isNaN(Number(value))
    ) {
      return undefined;
    }

    return Number(value);
  };

  const updated = await statsModel.updateDepartmentStatistics(
    departmentId,
    {
      totalCourses: parseOptionalNumber(payload.totalCourses),
      totalFaculty: parseOptionalNumber(payload.totalFaculty),
      averageCredits: parseOptionalNumber(payload.averageCredits),
    }
  );

  updated.department_name = department.name;
  updated.department_code = department.code;

  return formatStatistics(updated);
};

export default {
  getStatistics,
  updateStatistics,
};
