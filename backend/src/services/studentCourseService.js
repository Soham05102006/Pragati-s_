import studentCourseModel from '../models/studentCourseModel.js';

export const listCourses = async (studentId) => {
  return studentCourseModel.listStudentCourses(studentId);
};

export const listCourseCatalog = async (studentId) => {
  return studentCourseModel.listStudentCourseCatalog(studentId);
};

export const enrollInCourse = async (studentId, courseId) => {
  const enrollment = await studentCourseModel.enrollStudentInCourse(studentId, courseId);
  if (!enrollment) {
    const error = new Error('Course not found or unavailable');
    error.statusCode = 404;
    throw error;
  }
  return enrollment;
};

export const getCourseDiscussions = async (studentId, courseId) => {
  return studentCourseModel.getCourseDiscussions(studentId, courseId);
};

export const createCourseDiscussion = async (studentId, courseId, payload) => {
  return studentCourseModel.createCourseDiscussion(
    studentId,
    courseId,
    payload?.body,
    payload?.parentId ?? null,
  );
};

export const getCourseReviews = async (studentId, courseId) => {
  return studentCourseModel.getCourseReviews(studentId, courseId);
};

export const saveCourseReview = async (studentId, courseId, payload) => {
  return studentCourseModel.saveCourseReview(
    studentId,
    courseId,
    Number(payload?.rating),
    payload?.body ?? '',
  );
};

export const getCourseCertificate = async (studentId, courseId) => {
  return studentCourseModel.getCourseCertificate(studentId, courseId);
};

export const getCourse = async (studentId, courseId) => {
  const course = await studentCourseModel.getStudentCourseById(studentId, courseId);
  if (!course) {
    const error = new Error('Course not found');
    error.statusCode = 404;
    throw error;
  }
  return course;
};

export const getLesson = async (studentId, lessonId) => {
  const lesson = await studentCourseModel.getStudentLessonById(studentId, lessonId);
  if (!lesson) {
    const error = new Error('Lesson not found');
    error.statusCode = 404;
    throw error;
  }
  return lesson;
};

export const saveWatchProgress = async (studentId, lessonId, watchedSeconds, totalSeconds) => {
  return studentCourseModel.saveWatchProgress(
    studentId,
    lessonId,
    watchedSeconds,
    totalSeconds,
  );
};

export const updateLessonProgress = async (studentId, courseId, lessonId, completed) => {
  const progress = await studentCourseModel.updateLessonProgress(
    studentId,
    courseId,
    lessonId,
    completed,
  );

  if (!progress) {
    const error = new Error('Lesson not found for this course');
    error.statusCode = 404;
    throw error;
  }

  return progress;
};

export const getLessonNotes = async (studentId, lessonId) => {
  await getLesson(studentId, lessonId);
  return studentCourseModel.getLessonNotes(studentId, lessonId);
};

export const saveLessonNote = async (studentId, lessonId, payload) => {
  await getLesson(studentId, lessonId);
  return studentCourseModel.saveLessonNote(
    studentId,
    lessonId,
    payload?.note,
    payload?.timestampSeconds ?? null,
    payload?.noteId ?? null,
  );
};

export const deleteLessonNote = async (studentId, lessonId, noteId) => {
  await getLesson(studentId, lessonId);
  return studentCourseModel.deleteLessonNote(studentId, lessonId, noteId);
};

export const createResourceDownloadUrl = async (studentId, resourceId) => {
  return studentCourseModel.createResourceDownloadUrl(studentId, resourceId);
};

export const resolveResourceDownload = async (resourceId, studentId, expires, signature) => {
  return studentCourseModel.resolveResourceDownload(resourceId, studentId, expires, signature);
};

export default {
  listCourses,
  listCourseCatalog,
  enrollInCourse,
  getCourseDiscussions,
  createCourseDiscussion,
  getCourseReviews,
  saveCourseReview,
  getCourseCertificate,
  getCourse,
  getLesson,
  saveWatchProgress,
  updateLessonProgress,
  getLessonNotes,
  saveLessonNote,
  deleteLessonNote,
  createResourceDownloadUrl,
  resolveResourceDownload,
};
