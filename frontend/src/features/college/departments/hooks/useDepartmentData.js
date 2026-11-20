
import { useEffect, useMemo, useState } from "react";

import {
  getDepartments,
  getCourses,
  addDepartment,
  updateDepartment,
  deleteDepartment,
  addCourse,
  updateCourse,
  deleteCourse,
} from "../services/departmentService";

import { DEFAULT_FILTER } from "../constants/departmentConstants";

import {
  searchDepartments,
  filterDepartments,
} from "../utils/departmentHelpers";

import {
  updateDepartmentStatistics,
} from "../services/departmentStatisticsService";

import {
  fetchDashboardData,
} from "../../dashboard/services/dashboardService";

// Extract array safely from API response
const extractList = (response) => {
  if (Array.isArray(response)) return response;

  if (Array.isArray(response?.data)) {
    return response.data;
  }

  if (Array.isArray(response?.data?.departments)) {
    return response.data.departments;
  }

  if (Array.isArray(response?.departments)) {
    return response.departments;
  }

  return [];
};

// Extract dashboard total students safely
const extractTotalStudents = (response) => {
  const findStudentCount = (obj) => {
    if (!obj || typeof obj !== "object") return null;

    if (Array.isArray(obj)) {
      for (const item of obj) {
        const result = findStudentCount(item);
        if (result !== null) return result;
      }

      return null;
    }

    const possibleKeys = ["totalStudents", "total_students"];

    for (const key of possibleKeys) {
      if (
        Object.prototype.hasOwnProperty.call(obj, key) &&
        obj[key] !== null &&
        obj[key] !== undefined
      ) {
        const value = Number(obj[key]);

        if (Number.isFinite(value)) {
          return value;
        }
      }
    }

    for (const value of Object.values(obj)) {
      if (value && typeof value === "object") {
        const result = findStudentCount(value);

        if (result !== null) {
          return result;
        }
      }
    }

    return null;
  };

  return findStudentCount(response);
};

// Extract the created department ID
const extractDepartmentId = (response) => {
  return (
    response?.id ||
    response?.department?.id ||
    response?.data?.id ||
    response?.data?.department?.id ||
    response?.department_id ||
    response?.data?.department_id ||
    null
  );
};

export const useDepartmentData = () => {
  const [departments, setDepartments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [totalStudents, setTotalStudents] = useState(null);

  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState(DEFAULT_FILTER);

  const [selectedDepartment, setSelectedDepartment] = useState(null);
  const [departmentToDelete, setDepartmentToDelete] = useState(null);

  const [selectedCourse, setSelectedCourse] = useState(null);
  const [courseToDelete, setCourseToDelete] = useState(null);

  const [showDepartmentForm, setShowDepartmentForm] = useState(false);
  const [showEditForm, setShowEditForm] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showCourseModal, setShowCourseModal] = useState(false);
  const [showCourseDeleteModal, setShowCourseDeleteModal] = useState(false);

  // Load departments, courses and college-wide dashboard totals
  const loadData = async () => {
    setLoading(true);

    try {
      const results = await Promise.allSettled([
        getDepartments(),
        getCourses(),
        fetchDashboardData(),
      ]);

      // Departments
      if (results[0].status === "fulfilled") {
        const departmentList = extractList(results[0].value);

        setDepartments(departmentList);

        console.log("Departments loaded:", departmentList);
      } else {
        console.error(
          "Department API Error:",
          results[0].reason?.response?.data || results[0].reason
        );
      }

      // Courses
      if (results[1].status === "fulfilled") {
        const courseList = extractList(results[1].value);

        setCourses(courseList);

        console.log("Courses loaded:", courseList);
      } else {
        console.error(
          "Course API Error:",
          results[1].reason?.response?.data || results[1].reason
        );
      }

      // College-wide student count
      if (results[2].status === "fulfilled") {
        const dashboardResponse = results[2].value;

        console.log(
          "FULL DASHBOARD API RESPONSE:",
          dashboardResponse
        );

        const count = extractTotalStudents(dashboardResponse);

        console.log("College total students:", count);

        setTotalStudents(count);
      } else {
        console.error(
          "Dashboard API Error:",
          results[2].reason?.response?.data || results[2].reason
        );

        setTotalStudents(null);
      }
    } catch (error) {
      console.error(
        "Error loading department page data:",
        error?.response?.data || error
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredDepartments = useMemo(() => {
    const searchedDepartments = searchDepartments(
      departments,
      search
    );

    return filterDepartments(
      searchedDepartments,
      filter
    );
  }, [departments, search, filter]);

  // Department view handlers
  const handleViewDepartment = (department) => {
    setSelectedDepartment(department);
  };

  const handleCloseDepartment = () => {
    setSelectedDepartment(null);
  };

  // Department form handlers
  const openDepartmentForm = () => {
    setShowDepartmentForm(true);
  };

  const closeDepartmentForm = () => {
    setShowDepartmentForm(false);
  };

  // Edit department handlers
  const openEditDepartment = (department) => {
    setSelectedDepartment(department);
    setShowEditForm(true);
  };

  const closeEditDepartment = () => {
    setShowEditForm(false);
    setSelectedDepartment(null);
  };

  // Delete department handlers
  const openDeleteDepartment = (department) => {
    setSelectedDepartment(null);
    setDepartmentToDelete(department);
    setShowDeleteModal(true);
  };

  const closeDeleteDepartment = () => {
    setShowDeleteModal(false);
    setDepartmentToDelete(null);
    setSelectedDepartment(null);
  };

  // Course handlers
  const handleViewCourse = (course) => {
    setSelectedCourse(course);
  };

  const closeCourseView = () => {
    setSelectedCourse(null);
  };

  const openCourseForm = (course = null) => {
    setSelectedCourse(course);
    setShowCourseModal(true);
  };

  const closeCourseForm = () => {
    setShowCourseModal(false);
    setSelectedCourse(null);
  };

  const openCourseDelete = (course) => {
    setCourseToDelete(course);
    setShowCourseDeleteModal(true);
  };

  const closeCourseDelete = () => {
    setShowCourseDeleteModal(false);
    setCourseToDelete(null);
  };

  // Add department
  const handleAddDepartment = async (data) => {
    try {
      const payload = {
        name: data.name?.trim(),
        code: data.code?.trim(),
        hod: data.hod?.trim(),

        totalCourses:
          data.totalCourses !== "" &&
          data.totalCourses !== undefined &&
          !Number.isNaN(Number(data.totalCourses))
            ? Number(data.totalCourses)
            : undefined,

        totalStudents:
          data.totalStudents !== "" &&
          data.totalStudents !== undefined &&
          !Number.isNaN(Number(data.totalStudents))
            ? Number(data.totalStudents)
            : undefined,
      };

      const response = await addDepartment(payload);

      console.log("Add department response:", response);

      const departmentId = extractDepartmentId(response);

      if (
        departmentId &&
        (payload.totalStudents !== undefined ||
          payload.totalCourses !== undefined)
      ) {
        try {
          await updateDepartmentStatistics({
            departmentId,
            totalStudents: payload.totalStudents,
            totalCourses: payload.totalCourses,
          });
        } catch (statisticsError) {
          console.error(
            "Department created, but statistics update failed:",
            statisticsError?.response?.data || statisticsError
          );
        }
      }

      await loadData();

      closeDepartmentForm();

      return true;
    } catch (error) {
      console.error(
        "Error adding department:",
        error?.response?.data || error
      );

      return false;
    }
  };

  // Edit department
  const handleEditDepartment = async (data) => {
    try {
      if (!selectedDepartment) {
        console.error("No department selected for editing.");
        return false;
      }

      const departmentId =
        selectedDepartment.id || selectedDepartment.department_id;

      if (!departmentId) {
        console.error("Selected department does not have a valid ID.");
        return false;
      }

      const payload = {
        name: data.name?.trim(),
        code: data.code?.trim(),
        hod: data.hod?.trim(),
        description: data.description,

        totalCourses:
          data.totalCourses !== "" &&
          data.totalCourses !== undefined &&
          !Number.isNaN(Number(data.totalCourses))
            ? Number(data.totalCourses)
            : undefined,

        totalStudents:
          data.totalStudents !== "" &&
          data.totalStudents !== undefined &&
          !Number.isNaN(Number(data.totalStudents))
            ? Number(data.totalStudents)
            : undefined,
      };

      const response = await updateDepartment(
        departmentId,
        payload
      );

      console.log("Update department response:", response);

      if (
        payload.totalStudents !== undefined ||
        payload.totalCourses !== undefined
      ) {
        try {
          await updateDepartmentStatistics({
            departmentId,
            totalStudents: payload.totalStudents,
            totalCourses: payload.totalCourses,
          });
        } catch (statisticsError) {
          console.error(
            "Department updated, but statistics update failed:",
            statisticsError?.response?.data || statisticsError
          );
        }
      }

      await loadData();

      closeEditDepartment();

      return true;
    } catch (error) {
      console.error(
        "Error updating department:",
        error?.response?.data || error
      );

      return false;
    }
  };

  // Delete department
  const handleDeleteDepartment = async () => {
    if (!departmentToDelete) return false;

    try {
      const departmentId =
        departmentToDelete.id || departmentToDelete.department_id;

      if (!departmentId) return false;

      await deleteDepartment(departmentId);

      await loadData();

      closeDeleteDepartment();

      return true;
    } catch (error) {
      console.error(
        "Error deleting department:",
        error?.response?.data || error
      );

      return false;
    }
  };

  // Add or update course
  const handleCourseSubmit = async (data) => {
    try {
      if (selectedCourse) {
        await updateCourse(selectedCourse.id, data);
      } else {
        await addCourse(data);
      }

      await loadData();

      closeCourseForm();

      return true;
    } catch (error) {
      console.error(
        "Error saving course:",
        error?.response?.data || error
      );

      return false;
    }
  };

  // Delete course
  const handleDeleteCourse = async () => {
    if (!courseToDelete) return false;

    try {
      await deleteCourse(courseToDelete.id);

      await loadData();

      closeCourseDelete();

      return true;
    } catch (error) {
      console.error(
        "Error deleting course:",
        error?.response?.data || error
      );

      return false;
    }
  };

  return {
    departments,
    filteredDepartments,
    courses,
    totalStudents,
    loading,

    search,
    setSearch,

    filter,
    setFilter,

    selectedDepartment,
    departmentToDelete,

    selectedCourse,
    courseToDelete,

    showDepartmentForm,
    showEditForm,
    showDeleteModal,
    showCourseModal,
    showCourseDeleteModal,

    handleViewDepartment,
    handleCloseDepartment,

    openDepartmentForm,
    closeDepartmentForm,

    openEditDepartment,
    closeEditDepartment,

    openDeleteDepartment,
    closeDeleteDepartment,

    handleViewCourse,
    closeCourseView,

    openCourseForm,
    closeCourseForm,

    openCourseDelete,
    closeCourseDelete,

    handleAddDepartment,
    handleEditDepartment,
    handleDeleteDepartment,

    handleCourseSubmit,
    handleDeleteCourse,

    reload: loadData,
  };
};
