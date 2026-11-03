import express from 'express';
import authMiddleware from '../../middleware/authMiddleware.js';
import roleMiddleware from '../../middleware/roleMiddleware.js';
import {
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
  serveResourceFile,
} from '../controllers/studentCourseController.js';

const router = express.Router();

router.get('/resources/:resourceId/file', serveResourceFile);
router.use(authMiddleware, roleMiddleware('student'));
router.get('/lessons/:lessonId', getLesson);
router.post('/lessons/:lessonId/progress', saveWatchProgress);
router.get('/lessons/:lessonId/notes', getLessonNotes);
router.post('/lessons/:lessonId/notes', saveLessonNote);
router.patch('/lessons/:lessonId/notes/:noteId', saveLessonNote);
router.delete('/lessons/:lessonId/notes/:noteId', deleteLessonNote);
router.get('/resources/:resourceId/download', createResourceDownloadUrl);
router.get('/catalog', listCourseCatalog);
router.post('/:courseId/enroll', enrollInCourse);
router.get('/:courseId/discussions', getCourseDiscussions);
router.post('/:courseId/discussions', createCourseDiscussion);
router.get('/:courseId/reviews', getCourseReviews);
router.post('/:courseId/reviews', saveCourseReview);
router.get('/:courseId/certificate', getCourseCertificate);
router.get('/', listCourses);
router.get('/:courseId', getCourse);
router.patch('/:courseId/lessons/:lessonId/progress', updateLessonProgress);

export default router;
