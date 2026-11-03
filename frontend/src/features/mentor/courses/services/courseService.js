import api from "../../../../services/api";

export const getCourseDetails = async (courseId) => {
  const response = await api.get(`/mentor/courses/${courseId}`);
  return response.data;
};

export const updateCourseDetails = async (courseId, updateData) => {
  const response = await api.patch(`/mentor/courses/${courseId}`, updateData);
  return response.data;
};

export const getCourseStudentAccess = async (courseId) => {
  const response = await api.get(`/mentor/courses/${courseId}/students`);
  return response.data?.data ?? response.data;
};

export const updateCourseStudentAccess = async (courseId, studentIds) => {
  const response = await api.put(`/mentor/courses/${courseId}/students`, { studentIds });
  return response.data?.data ?? response.data;
};

export const getCourseEnrollmentRequests = async (courseId) => {
  const response = await api.get(`/mentor/courses/${courseId}/enrollments`);
  return response.data?.data ?? response.data;
};

export const reviewCourseEnrollment = async (courseId, enrollmentId, status) => {
  const response = await api.patch(
    `/mentor/courses/${courseId}/enrollments/${enrollmentId}`,
    { status },
  );
  return response.data?.data ?? response.data;
};
