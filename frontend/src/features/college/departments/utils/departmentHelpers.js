export const searchDepartments = (
  departments,
  searchTerm
) => {
  if (!searchTerm) return departments;

  const search = searchTerm.toLowerCase();

  return departments.filter(
    (department) =>
      (department.name && department.name.toLowerCase().includes(search)) ||
      (department.code && department.code.toLowerCase().includes(search)) ||
      (department.hod && department.hod.toLowerCase().includes(search))
  );
};
export const searchCourses = (
  courses,
  search
) => {
  const searchValue =
    search.toLowerCase();

  return courses.filter(
    (course) =>
      course.name
        .toLowerCase()
        .includes(searchValue) ||
      course.code
        .toLowerCase()
        .includes(searchValue)
  );
};

export const filterDepartments = (
  departments = [],
  filter = ""
) => {
  if (!filter || filter === "ALL" || filter === "") {
    return departments;
  }

  return departments.filter(
    (department) =>
      department.code === filter ||
      department.name === filter ||
      String(department.id) === String(filter)
  );
};

export const filterDepartmentsByCourse = (
  departments = [],
  courseFilter = "",
  courses = []
) => {
  if (!courseFilter || courseFilter === "ALL" || courseFilter === "") {
    return departments;
  }

  const selectedCourse = courses.find(
    (c) =>
      String(c.id) === String(courseFilter) ||
      c.courseCode === courseFilter ||
      c.courseName === courseFilter
  );

  if (!selectedCourse) {
    return departments;
  }

  const courseDeptId = selectedCourse.departmentId ?? selectedCourse.department_id;
  const courseDeptCode = (selectedCourse.departmentCode || "").toUpperCase();
  const courseDeptName = (selectedCourse.departmentName || "").toLowerCase();

  return departments.filter((department) => {
    if (courseDeptId && department.id && Number(department.id) === Number(courseDeptId)) {
      return true;
    }
    if (courseDeptCode && department.code && department.code.toUpperCase() === courseDeptCode) {
      return true;
    }
    if (courseDeptName && department.name && department.name.toLowerCase() === courseDeptName) {
      return true;
    }
    return false;
  });
};

export const calculateTotalStudents = (
  departments
) => {
  return departments.reduce(
    (total, department) =>
      total + department.totalStudents,
    0
  );
};

export const calculateTotalCourses = (
  departments
) => {
  return departments.reduce(
    (total, department) =>
      total + department.totalCourses,
    0
  );
};