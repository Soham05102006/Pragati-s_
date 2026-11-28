export const validateDepartment = (values) => {
  const errors = {};

  if (!values?.name?.trim()) {
    errors.name = "Department name is required.";
  }

  if (!values?.code?.trim()) {
    errors.code = "Department code is required.";
  }

  if (values?.hod && typeof values.hod === "string" && values.hod.trim().length > 0 && values.hod.trim().length < 2) {
    errors.hod = "HOD name must be at least 2 characters.";
  }

  if (
    values?.totalStudents !== undefined &&
    values?.totalStudents !== "" &&
    values?.totalStudents !== null &&
    (Number.isNaN(Number(values.totalStudents)) || Number(values.totalStudents) < 0)
  ) {
    errors.totalStudents = "Enter a valid student count.";
  }

  if (
    values?.totalCourses !== undefined &&
    values?.totalCourses !== "" &&
    values?.totalCourses !== null &&
    (Number.isNaN(Number(values.totalCourses)) || Number(values.totalCourses) < 0)
  ) {
    errors.totalCourses = "Enter a valid course count.";
  }

  return errors;
};