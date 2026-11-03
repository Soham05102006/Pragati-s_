import * as service from "../services/questionBank.service.js";

// Helper to get resolved mentor ID or throw 403
const getMentorId = async (req, res) => {
  const userUuid = req.user?.userId || req.user?.id || req.user?.uid;
  if (!userUuid) {
    res.status(401).json({ success: false, message: "Unauthorized" });
    return null;
  }
  const mentorId = await service.resolveMentorIntId(userUuid);
  if (!mentorId) {
    res
      .status(403)
      .json({ success: false, message: "Mentor profile not found" });
    return null;
  }
  return mentorId;
};

export const createQuestion = async (req, res) => {
  try {
    const mentorId = await getMentorId(req, res);
    if (!mentorId) return;

    const result = await service.createQuestion(mentorId, req.body);
    return res.status(201).json({
      success: true,
      questionId: result.questionId,
      message: "Question added to bank",
    });
  } catch (error) {
    console.error("createQuestion Controller Error:", error);
    return res
      .status(500)
      .json({ success: false, message: "Internal server error" });
  }
};

export const getQuestions = async (req, res) => {
  try {
    const mentorId = await getMentorId(req, res);
    if (!mentorId) return;

    const result = await service.getQuestions(mentorId, req.query);
    return res.status(200).json(result);
  } catch (error) {
    console.error("getQuestions Controller Error:", error);
    return res
      .status(500)
      .json({ success: false, message: "Internal server error" });
  }
};

export const getQuestionBankStats = async (req, res) => {
  try {
    const mentorId = await getMentorId(req, res);
    if (!mentorId) return;
    return res.status(200).json(await service.getQuestionBankStats(mentorId));
  } catch (error) {
    console.error("getQuestionBankStats Controller Error:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const getQuestionBankTags = async (req, res) => {
  try {
    const mentorId = await getMentorId(req, res);
    if (!mentorId) return;
    return res.status(200).json({ tags: await service.getQuestionBankTags(mentorId) });
  } catch (error) {
    console.error("getQuestionBankTags Controller Error:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const createQuiz = async (req, res) => {
  try {
    const mentorId = await getMentorId(req, res);
    if (!mentorId) return;
    const result = await service.createQuiz(mentorId, req.body);
    if (result.status === "MENTOR_NOT_FOUND") {
      return res.status(403).json({ success: false, message: "Mentor profile not found" });
    }
    if (result.status === "INVALID_QUESTIONS") {
      return res.status(400).json({
        success: false,
        message: "One or more selected questions are unavailable or not owned by this mentor",
      });
    }
    if (result.status === "INVALID_SCHEDULE") {
      return res.status(400).json({ success: false, message: "The scheduled date must be in the future" });
    }
    return res.status(201).json({ success: true, quiz: result.quiz });
  } catch (error) {
    console.error("createQuiz Controller Error:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const updateQuiz = async (req, res) => {
  try {
    const mentorId = await getMentorId(req, res);
    if (!mentorId) return;
    const assessmentId = Number.parseInt(req.params.id, 10);
    if (!Number.isSafeInteger(assessmentId) || assessmentId <= 0) {
      return res.status(400).json({ success: false, message: "Invalid quiz ID" });
    }
    const result = await service.updateQuiz(mentorId, assessmentId, req.body);
    if (result.status === "NOT_FOUND") {
      return res.status(404).json({ success: false, message: "Quiz not found" });
    }
    if (result.status === "DEADLINE_PASSED") {
      return res.status(409).json({
        success: false,
        message: "This quiz can no longer be edited because its scheduled date has arrived",
      });
    }
    if (result.status === "INVALID_SCHEDULE") {
      return res.status(400).json({ success: false, message: "The scheduled date must be in the future" });
    }
    if (result.status === "INVALID_QUESTIONS") {
      return res.status(400).json({
        success: false,
        message: "One or more selected questions are unavailable or not owned by this mentor",
      });
    }
    return res.status(200).json({ success: true, quiz: result.quiz });
  } catch (error) {
    console.error("updateQuiz Controller Error:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const getQuizzes = async (req, res) => {
  try {
    const mentorId = await getMentorId(req, res);
    if (!mentorId) return;
    const quizzes = await service.listQuizzes(mentorId);
    return res.status(200).json({ success: true, quizzes });
  } catch (error) {
    console.error("getQuizzes Controller Error:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const getQuizAttempts = async (req, res) => {
  try {
    const mentorId = await getMentorId(req, res);
    if (!mentorId) return;
    const result = await service.listQuizAttempts(mentorId, req.query);
    return res.status(200).json({ success: true, ...result });
  } catch (error) {
    console.error("getQuizAttempts Controller Error:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const getQuizAttempt = async (req, res) => {
  try {
    const mentorId = await getMentorId(req, res);
    if (!mentorId) return;
    const attemptId = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(attemptId) || attemptId <= 0) {
      return res.status(400).json({ success: false, message: "Invalid attempt ID" });
    }
    const attempt = await service.getQuizAttemptById(mentorId, attemptId);
    if (!attempt) {
      return res.status(404).json({ success: false, message: "Quiz attempt not found" });
    }
    return res.status(200).json({ success: true, attempt });
  } catch (error) {
    console.error("getQuizAttempt Controller Error:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const getQuestionById = async (req, res) => {
  try {
    const mentorId = await getMentorId(req, res);
    if (!mentorId) return;

    const questionId = Number.parseInt(req.params.id, 10);

    if (!Number.isInteger(questionId) || questionId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid question ID",
      });
    }

    const question = await service.getQuestionById(questionId, mentorId);

    if (!question) {
      return res.status(404).json({
        success: false,
        message: "Question not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: question,
    });
  } catch (error) {
    console.error("getQuestionById Controller Error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};
export const updateQuestion = async (req, res) => {
  try {
    const mentorId = await getMentorId(req, res);
    if (!mentorId) return;

    const questionId = parseInt(req.params.id, 10);
    const question = await service.getQuestionById(questionId, mentorId);

    if (!question) {
      return res
        .status(404)
        .json({ success: false, message: "Question not found" });
    }

    // Ownership Verification Check
    await service.updateQuestion(questionId, mentorId, req.body);
    return res.status(200).json({
      success: true,
      message: "Question updated successfully",
    });
  } catch (error) {
    console.error("updateQuestion Controller Error:", error);
    return res
      .status(500)
      .json({ success: false, message: "Internal server error" });
  }
};

export const deleteQuestion = async (req, res) => {
  try {
    const mentorId = await getMentorId(req, res);
    if (!mentorId) return;

    const questionId = parseInt(req.params.id, 10);
    const question = await service.getQuestionById(questionId, mentorId);

    if (!question) {
      return res
        .status(404)
        .json({ success: false, message: "Question not found" });
    }

    // Ownership Verification Check
    await service.deleteQuestion(questionId, mentorId);
    return res.status(200).json({
      success: true,
      message: "Question soft-deleted from repository bank successfully",
    });
  } catch (error) {
    console.error("deleteQuestion Controller Error:", error);
    return res
      .status(500)
      .json({ success: false, message: "Internal server error" });
  }
};

export const generateQuiz = async (req, res) => {
  try {
    const mentorId = await getMentorId(req, res);
    if (!mentorId) return;

    const assessmentId = parseInt(req.params.id, 10);
    const result = await service.generateQuiz(mentorId, assessmentId, req.body);

    if (result.status === "NOT_FOUND") {
      return res
        .status(404)
        .json({ success: false, message: "Assessment not found" });
    }

    if (result.status === "FORBIDDEN") {
      return res.status(403).json({
        success: false,
        message:
          "Forbidden: You are not authorized to generate questions for this assessment",
      });
    }

    return res.status(200).json({
      success: true,
      assessmentId,
      questionsAdded: result.questionsAdded,
      message: "Quiz generated successfully",
      questions: result.questions,
    });
  } catch (error) {
    console.error("generateQuiz Controller Error:", error);
    return res
      .status(500)
      .json({ success: false, message: "Internal server error" });
  }
};
