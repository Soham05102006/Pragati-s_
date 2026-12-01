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
  filterDepartmentsByCourse,
} from "../utils/departmentHelpers";

import { fetchDashboardData } from "../../dashboard/services/dashboardService";

const extractList = (response) => {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.data?.departments)) {
    return response.data.departments;
  }
  if (Array.isArray(response?.departments)) {
    return response.departments;
  }
  if (Array.isArray(response?.data?.courses)) {
    return response.data.courses;
  }
  if (Array.isArray(response?.courses)) {
    return response.courses;
  }

  return [];
};

const extractTotalCourses = (response, coursesList = []) => {
  const possibleTotals = [
    response?.meta?.total,
    response?.data?.meta?.total,
    response?.pagination?.total,
    response?.total,
  ];

  const total = possibleTotals.find(
    (value) => value !== undefined && value !== null && Number.isFinite(Number(value))
  );

  return total !== undefined ? Number(total) : coursesList.length;
};

const extractTotalStudents = (response) => {
  const findTotal = (value, depth = 0) => {
    if (!value || typeof value !== "object" || depth > 5) {
      return null;
    }

    if (
      value.totalStudents !== undefined ||
      value.total_students !== undefined
    ) {
      const result = Number(
        value.totalStudents ?? value.total_students
      );

      return Number.isFinite(result) ? result : null;
    }

    for (const nestedValue of Object.values(value)) {
      if (nestedValue && typeof nestedValue === "object") {
        const result = findTotal(nestedValue, depth + 1);

        if (result !== null) return result;
      }
    }

    return null;
  };

  return findTotal(response);
};

const getErrorMessage = (error, fallback) => {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.error ||
    error?.message ||
    fallback
  );
};

export const useDepartmentData = () => {
  const [departments, setDepartments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [totalCourses, setTotalCourses] = useState(0);
  const [totalStudents, setTotalStudents] = useState(null);

  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [courseFilter, setCourseFilter] = useState("");

  const [selectedDepartment, setSelectedDepartment] = useState(null);
  const [departmentToDelete, setDepartmentToDelete] = useState(null);

  const [selectedCourse, setSelectedCourse] = useState(null);
  const [courseToDelete, setCourseToDelete] = useState(null);

  const [showDepartmentForm, setShowDepartmentForm] = useState(false);
  const [showEditForm, setShowEditForm] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const [showCourseModal, setShowCourseModal] = useState(false);
  const [showCourseDeleteModal, setShowCourseDeleteModal] = useState(false);

  // Load departments, courses and dashboard information.
  const loadData = async () => {
    setLoading(true);

    try {
      const results = await Promise.allSettled([
        getDepartments(),
        getCourses(),
        fetchDashboardData(),
      ]);

      const [departmentResult, courseResult, dashboardResult] = results;

      if (departmentResult.status === "fulfilled") {
        setDepartments(extractList(departmentResult.value));
      } else {
        console.error(
          "Error loading departments:",
          departmentResult.reason
        );
      }

      if (courseResult.status === "fulfilled") {
        const courseResponse = courseResult.value;
        const courseList = extractList(courseResponse);

        setCourses(courseList);
        setTotalCourses(
          extractTotalCourses(courseResponse, courseList)
        );
      } else {
        console.error(
          "Error loading courses:",
          courseResult.reason
        );
      }

      if (dashboardResult.status === "fulfilled") {
        setTotalStudents(
          extractTotalStudents(dashboardResult.value)
        );
      } else {
        console.error(
          "Error loading dashboard data:",
          dashboardResult.reason
        );
        setTotalStudents(null);
      }
    } catch (error) {
      console.error("Error loading department page:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredDepartments = useMemo(() => {
    let result = searchDepartments(departments, search);
    result = filterDepartments(result, filter);
    result = filterDepartmentsByCourse(result, courseFilter, courses);
    return result;
  }, [departments, search, filter, courseFilter, courses]);

  // Department handlers
  const handleViewDepartment = (department) => {
    setSelectedDepartment(department);
  };

  const handleCloseDepartment = () => {
    setSelectedDepartment(null);
  };

  const openDepartmentForm = () => {
    setShowDepartmentForm(true);
  };

  const closeDepartmentForm = () => {
    setShowDepartmentForm(false);
  };

  const openEditDepartment = (department) => {
    setSelectedDepartment(department);
    setShowEditForm(true);
  };

  const closeEditDepartment = () => {
    setShowEditForm(false);
    setSelectedDepartment(null);
  };

  const openDeleteDepartment = (department) => {
    setDepartmentToDelete(department);
    setShowDeleteModal(true);
  };

  const closeDeleteDepartment = () => {
    setShowDeleteModal(false);
    setDepartmentToDelete(null);
  };

  const handleAddDepartment = async (data) => {
    try {
      await addDepartment(data);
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

  const handleEditDepartment = async (data) => {
    if (!selectedDepartment?.id) return false;

    try {
      await updateDepartment(selectedDepartment.id, data);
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

  const handleDeleteDepartment = async () => {
    if (!departmentToDelete?.id) return false;

    try {
      await deleteDepartment(departmentToDelete.id);
      await loadData();

      closeDeleteDepartment();
      setSelectedDepartment(null);

      return true;
    } catch (error) {
      console.error(
        "Error deleting department:",
        error?.response?.data || error
      );

      return false;
    }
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

  const handleCourseSubmit = async (data) => {
    try {
      if (selectedCourse?.id) {
        await updateCourse(selectedCourse.id, data);
      } else {
        await addCourse(data);
      }

      // Refresh the list and backend total after successful save.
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

  const handleDeleteCourse = async () => {
    if (!courseToDelete?.id) return false;

    try {
      await deleteCourse(courseToDelete.id);

      // Refresh the list and backend total after successful deletion.
      await loadData();

      closeCourseDelete();
      setSelectedCourse(null);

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
    totalCourses,
    totalStudents,
    loading,

    search,
    setSearch,
    filter,
    setFilter,
    courseFilter,
    setCourseFilter,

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