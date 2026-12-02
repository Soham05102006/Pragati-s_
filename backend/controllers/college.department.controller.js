// import * as departmentService from "../services/college.department.service.js";
// import { resolveCollegeId } from "../services/collegeContext.service.js";

// /**
//  * Location: backend/controllers/college.department.controller.js
//  */

// export const getDepartments = async (req, res, next) => {
//   try {
//     const { page, pageSize, activeOnly } = req.query;
//     let collegeId = req.query.collegeId || req.query.college_id;
//     if (!collegeId && req.user) {
//       collegeId = await resolveCollegeId(req.user);
//     }

//     const result = await departmentService.getDepartments({
//       page,
//       pageSize,
//       activeOnly: activeOnly === "true",
//       collegeId,
//     });
//     res.status(200).json({ success: true, data: result.departments, meta: result.meta });
//   } catch (err) {
//     next(err);
//   }
// };

// export const getDepartmentById = async (req, res, next) => {
//   try {
//     let collegeId = req.query.collegeId || req.query.college_id;
//     if (!collegeId && req.user) {
//       collegeId = await resolveCollegeId(req.user);
//     }
//     const department = await departmentService.getDepartment(req.params.id, collegeId);
//     res.status(200).json({ success: true, data: department });
//   } catch (err) {
//     next(err);
//   }
// };

// export const createDepartment = async (req, res, next) => {
//   try {
//     const department = await departmentService.addDepartment(req.body);
//     res.status(201).json({ success: true, message: "Department created successfully.", data: department });
//   } catch (err) {
//     next(err);
//   }
// };

// export const updateDepartment = async (req, res, next) => {
//   try {
//     const department = await departmentService.editDepartment(req.params.id, req.body);
//     res.status(200).json({ success: true, message: "Department updated successfully.", data: department });
//   } catch (err) {
//     next(err);
//   }
// };

// export const deleteDepartment = async (req, res, next) => {
//   try {
//     const result = await departmentService.removeDepartment(req.params.id);
//     res.status(200).json({ success: true, message: "Department deleted successfully.", data: result });
//   } catch (err) {
//     next(err);
//   }
// };

// export const searchDepartments = async (req, res, next) => {
//   try {
//     const { q, page, pageSize } = req.query;
//     if (!q || q.trim() === "") {
//       return res.status(400).json({ success: false, error: "Query parameter 'q' is required for search." });
//     }
//     let collegeId = req.query.collegeId || req.query.college_id;
//     if (!collegeId && req.user) {
//       collegeId = await resolveCollegeId(req.user);
//     }
//     const departments = await departmentService.searchDepartments(q, { page, pageSize, collegeId });
//     res.status(200).json({ success: true, data: departments });
//   } catch (err) {
//     next(err);
//   }
// };

// export default {
//   getDepartments,
//   getDepartmentById,
//   createDepartment,
//   updateDepartment,
//   deleteDepartment,
//   searchDepartments,
// };





import * as departmentService from "../services/college.department.service.js";
import { resolveCollegeId } from "../services/collegeContext.service.js";

/**
 * Location: backend/controllers/college.department.controller.js
 */

// Resolve college ID from authenticated user.
// College/HOD users cannot override their college ID using query parameters.
const getCollegeId = async (req) => {
  const role = String(req.user?.role || "").toLowerCase();

  if (role === "college" || role === "hod") {
    const collegeId = await resolveCollegeId(req.user);

    if (!collegeId) {
      const error = new Error(
        "Unable to resolve college for the logged-in user."
      );
      error.statusCode = 403;
      throw error;
    }

    return Number(collegeId);
  }

  if (role !== "admin") {
    const error = new Error("Access forbidden: insufficient permissions.");
    error.statusCode = 403;
    throw error;
  }

  const requestedId =
    req.query.collegeId || req.query.college_id;

  if (requestedId !== undefined) {
    const parsedId = Number(requestedId);

    if (!Number.isInteger(parsedId) || parsedId <= 0) {
      const error = new Error("Invalid college ID.");
      error.statusCode = 400;
      throw error;
    }

    return parsedId;
  }

  return null;
};

// ======================================================
// GET /departments
// ======================================================

export const getDepartments = async (req, res, next) => {
  try {
    const collegeId = await getCollegeId(req);

    const result = await departmentService.getDepartments({
      page: req.query.page,
      pageSize: req.query.pageSize,
      activeOnly: req.query.activeOnly === "true",
      collegeId,
    });

    res.status(200).json({
      success: true,
      data: result.departments,
      meta: result.meta,
    });
  } catch (error) {
    next(error);
  }
};

// ======================================================
// GET /departments/:id
// ======================================================

export const getDepartmentById = async (req, res, next) => {
  try {
    const collegeId = await getCollegeId(req);

    const department = await departmentService.getDepartment(
      req.params.id,
      collegeId
    );

    res.status(200).json({
      success: true,
      data: department,
    });
  } catch (error) {
    next(error);
  }
};

// ======================================================
// POST /departments
// ======================================================

export const createDepartment = async (req, res, next) => {
  try {
    const collegeId = await getCollegeId(req);

    const department = await departmentService.addDepartment(
      req.body,
      collegeId
    );

    res.status(201).json({
      success: true,
      message: "Department created successfully.",
      data: department,
    });
  } catch (error) {
    next(error);
  }
};

// ======================================================
// PUT /departments/:id
// ======================================================

export const updateDepartment = async (req, res, next) => {
  try {
    const collegeId = await getCollegeId(req);

    const department = await departmentService.editDepartment(
      req.params.id,
      req.body,
      collegeId
    );

    res.status(200).json({
      success: true,
      message: "Department updated successfully.",
      data: department,
    });
  } catch (error) {
    next(error);
  }
};

// ======================================================
// DELETE /departments/:id
// ======================================================

export const deleteDepartment = async (req, res, next) => {
  try {
    const collegeId = await getCollegeId(req);

    const result = await departmentService.removeDepartment(
      req.params.id,
      collegeId
    );

    res.status(200).json({
      success: true,
      message: "Department deleted successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

// ======================================================
// GET /departments/search
// ======================================================

export const searchDepartments = async (req, res, next) => {
  try {
    const { q, page, pageSize } = req.query;

    if (!q || !q.trim()) {
      return res.status(400).json({
        success: false,
        error: "Query parameter 'q' is required for search.",
      });
    }

    const collegeId = await getCollegeId(req);

    const departments = await departmentService.searchDepartments(
      q,
      {
        page,
        pageSize,
        collegeId,
      }
    );

    res.status(200).json({
      success: true,
      data: departments,
    });
  } catch (error) {
    next(error);
  }
};

export default {
  getDepartments,
  getDepartmentById,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  searchDepartments,
};
