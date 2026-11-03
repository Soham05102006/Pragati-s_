import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";
import {
  createQuestion,
  getQuestions,
  getQuestionBankStats,
  getQuestionBankTags,
  createQuiz,
  updateQuiz,
  getQuizzes,
  getQuizAttempts,
  getQuizAttempt,
  getQuestionById,
  updateQuestion,
  deleteQuestion,
  generateQuiz,

} from "../controllers/questionBank.controller.js";
import {
  validateCreateQuestion,
  validateUpdateQuestion,
  validateGenerateQuiz,
  validateCreateQuiz,
  validateUpdateQuiz,
} from "../validators/questionBank.validator.js";

const router = express.Router();

router.get(
  "/question-bank/stats",
  authMiddleware,
  roleMiddleware("mentor"),
  getQuestionBankStats,
);
router.get(
  "/question-bank/tags",
  authMiddleware,
  roleMiddleware("mentor"),
  getQuestionBankTags,
);
router.get(
  "/question-bank/quizzes",
  authMiddleware,
  roleMiddleware("mentor"),
  getQuizzes,
);
router.get(
  "/question-bank/attempts",
  authMiddleware,
  roleMiddleware("mentor"),
  getQuizAttempts,
);
router.get(
  "/question-bank/attempts/:id",
  authMiddleware,
  roleMiddleware("mentor"),
  getQuizAttempt,
);
router.post(
  "/question-bank/quizzes",
  authMiddleware,
  roleMiddleware("mentor"),
  validateCreateQuiz,
  createQuiz,
);
router.put(
  "/question-bank/quizzes/:id",
  authMiddleware,
  roleMiddleware("mentor"),
  validateUpdateQuiz,
  updateQuiz,
);
router.get(
  "/question-bank",
  authMiddleware,
  roleMiddleware("mentor"),
  getQuestions,
);
router.post(
  "/question-bank",
  authMiddleware,
  roleMiddleware("mentor"),
  validateCreateQuestion,
  createQuestion,
);

router.get(
  "/question-bank/:id",
  authMiddleware,
  roleMiddleware("mentor"),
  getQuestionById,
);
router.put(
  "/question-bank/:id",
  authMiddleware,
  roleMiddleware("mentor"),
  validateUpdateQuestion,
  updateQuestion,
);

router.delete(
  "/question-bank/:id",
  authMiddleware,
  roleMiddleware("mentor"),
  deleteQuestion,
);

router.post(
  "/assessments/:id/generate",
  authMiddleware,
  roleMiddleware("mentor"),
  validateGenerateQuiz,
  generateQuiz,
);

export default router;
