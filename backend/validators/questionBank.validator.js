const VALID_TYPES = [
  "mcq",
  "multi_select",
  "true_false",
  "fill_blank",
  "match_following",
];
const VALID_DIFFICULTIES = ["easy", "medium", "hard"];

export const validateCreateQuestion = (req, res, next) => {
  const { type, difficulty, body, options, correct, timeLimitSec, tags } =
    req.body;

  if (!type || !VALID_TYPES.includes(type)) {
    return res.status(400).json({
      success: false,
      message: `Invalid question type. Must be one of: ${VALID_TYPES.join(", ")}`,
    });
  }

  if (difficulty !== undefined && !VALID_DIFFICULTIES.includes(difficulty)) {
    return res.status(400).json({
      success: false,
      message: `Invalid difficulty. Must be one of: ${VALID_DIFFICULTIES.join(", ")}`,
    });
  }

  if (!body || typeof body !== "string" || !body.trim()) {
    return res.status(400).json({
      success: false,
      message: "Question body is required and must be a non-empty string",
    });
  }

  if (
    options !== undefined &&
    options !== null &&
    !Array.isArray(options) &&
    typeof options !== "object"
  ) {
    return res.status(400).json({
      success: false,
      message: "Options must be an array or an object",
    });
  }

  if (correct === undefined || correct === null) {
    return res.status(400).json({
      success: false,
      message: "Correct answer(s) must be specified",
    });
  }

  if (
    timeLimitSec !== undefined &&
    timeLimitSec !== null &&
    (typeof timeLimitSec !== "number" ||
      timeLimitSec <= 0 ||
      !Number.isInteger(timeLimitSec))
  ) {
    return res.status(400).json({
      success: false,
      message: "timeLimitSec must be a positive integer",
    });
  }

  if (tags !== undefined && tags !== null && !Array.isArray(tags)) {
    return res.status(400).json({
      success: false,
      message: "Tags must be an array of strings",
    });
  }

  next();
};

export const validateUpdateQuestion = (req, res, next) => {
  const { type, difficulty, body, options, correct, timeLimitSec, tags } =
    req.body;

  if (type !== undefined && !VALID_TYPES.includes(type)) {
    return res.status(400).json({
      success: false,
      message: `Invalid question type. Must be one of: ${VALID_TYPES.join(", ")}`,
    });
  }

  if (difficulty !== undefined && !VALID_DIFFICULTIES.includes(difficulty)) {
    return res.status(400).json({
      success: false,
      message: `Invalid difficulty. Must be one of: ${VALID_DIFFICULTIES.join(", ")}`,
    });
  }

  if (body !== undefined && (typeof body !== "string" || !body.trim())) {
    return res.status(400).json({
      success: false,
      message: "Question body must be a non-empty string",
    });
  }

  if (
    options !== undefined &&
    options !== null &&
    !Array.isArray(options) &&
    typeof options !== "object"
  ) {
    return res.status(400).json({
      success: false,
      message: "Options must be an array or an object",
    });
  }

  if (
    timeLimitSec !== undefined &&
    timeLimitSec !== null &&
    (typeof timeLimitSec !== "number" ||
      timeLimitSec <= 0 ||
      !Number.isInteger(timeLimitSec))
  ) {
    return res.status(400).json({
      success: false,
      message: "timeLimitSec must be a positive integer",
    });
  }

  if (tags !== undefined && tags !== null && !Array.isArray(tags)) {
    return res.status(400).json({
      success: false,
      message: "Tags must be an array of strings",
    });
  }

  next();
};

export const validateGenerateQuiz = (req, res, next) => {
  const {
    skillTags,
    difficulty,
    questionCount,
    randomizeOrder,
    randomizeOptions,
  } = req.body;

  if (
    skillTags !== undefined &&
    skillTags !== null &&
    !Array.isArray(skillTags)
  ) {
    return res.status(400).json({
      success: false,
      message: "skillTags must be an array of strings",
    });
  }

  if (
    difficulty !== undefined &&
    difficulty !== null &&
    !VALID_DIFFICULTIES.includes(difficulty)
  ) {
    return res.status(400).json({
      success: false,
      message: `Invalid difficulty. Must be one of: ${VALID_DIFFICULTIES.join(", ")}`,
    });
  }

  if (
    questionCount !== undefined &&
    questionCount !== null &&
    (typeof questionCount !== "number" ||
      questionCount <= 0 ||
      !Number.isInteger(questionCount))
  ) {
    return res.status(400).json({
      success: false,
      message: "questionCount must be a positive integer",
    });
  }

  if (
    randomizeOrder !== undefined &&
    randomizeOrder !== null &&
    typeof randomizeOrder !== "boolean"
  ) {
    return res.status(400).json({
      success: false,
      message: "randomizeOrder must be a boolean",
    });
  }

  if (
    randomizeOptions !== undefined &&
    randomizeOptions !== null &&
    typeof randomizeOptions !== "boolean"
  ) {
    return res.status(400).json({
      success: false,
      message: "randomizeOptions must be a boolean",
    });
  }

  next();
};

export const validateCreateQuiz = (req, res, next) => {
  const {
    name,
    description,
    questions,
    quizDuration,
    passingPercentage,
    totalQuestions,
    perQuestionTimer,
    negativeMarkValue,
    selectionMode,
    answerReveal,
    scheduledAt,
  } = req.body;
  if (typeof name !== "string" || !name.trim()) {
    return res.status(400).json({ success: false, message: "Quiz name is required" });
  }
  if (description !== undefined && typeof description !== "string") {
    return res.status(400).json({ success: false, message: "Description must be a string" });
  }
  if (selectionMode !== undefined && !["manual", "random"].includes(selectionMode)) {
    return res.status(400).json({ success: false, message: "selectionMode must be manual or random" });
  }
  if (!Array.isArray(questions) || questions.length === 0) {
    return res.status(400).json({ success: false, message: "Select at least one question" });
  }
  const questionIds = questions.map((question) => (
    question && typeof question === "object" ? question.id : question
  ));
  if (questionIds.some((id) => !Number.isSafeInteger(Number(id)) || Number(id) <= 0)) {
    return res.status(400).json({ success: false, message: "Selected question IDs must be positive integers" });
  }
  if (new Set(questionIds.map(Number)).size !== questions.length) {
    return res.status(400).json({ success: false, message: "A question cannot be selected more than once" });
  }
  for (const question of questions) {
    if (!question || typeof question !== "object") continue;
    if (question.type !== undefined && !["mcq", "multi_select", "true_false", "fill_blank", "match_following"].includes(question.type)) {
      return res.status(400).json({ success: false, message: "Invalid question type" });
    }
    if (question.difficulty !== undefined && !["easy", "medium", "hard"].includes(String(question.difficulty).toLowerCase())) {
      return res.status(400).json({ success: false, message: "Invalid question difficulty" });
    }
    if (question.timeLimitSec !== undefined
      && (!Number.isSafeInteger(Number(question.timeLimitSec)) || Number(question.timeLimitSec) <= 0)) {
      return res.status(400).json({ success: false, message: "Question time limit must be a positive whole number" });
    }
    if (question.tags !== undefined
      && (!Array.isArray(question.tags) || question.tags.some((tag) => typeof tag !== "string"))) {
      return res.status(400).json({ success: false, message: "Question tags must be an array of strings" });
    }
    if (question.marks !== undefined && (!Number.isSafeInteger(Number(question.marks)) || Number(question.marks) <= 0)) {
      return res.status(400).json({ success: false, message: "Question marks must be a positive whole number" });
    }
    if (question.body !== undefined && (typeof question.body !== "string" || !question.body.trim())) {
      return res.status(400).json({ success: false, message: "Edited question text must not be empty" });
    }
    if (question.options !== undefined && question.options !== null
      && !Array.isArray(question.options) && typeof question.options !== "object") {
      return res.status(400).json({ success: false, message: "Question options must be a JSON object or array" });
    }
    if (question.correct !== undefined && question.correct === null) {
      return res.status(400).json({ success: false, message: "Question correct answer must not be null" });
    }
  }
  if (typeof scheduledAt !== "string" || Number.isNaN(Date.parse(scheduledAt))) {
    return res.status(400).json({ success: false, message: "A valid scheduled date and time is required" });
  }
  if (new Date(scheduledAt).getTime() <= Date.now()) {
    return res.status(400).json({ success: false, message: "The scheduled date must be in the future" });
  }
  if (quizDuration !== undefined && (!Number.isSafeInteger(Number(quizDuration)) || Number(quizDuration) <= 0)) {
    return res.status(400).json({ success: false, message: "Quiz duration must be a positive whole number" });
  }
  if (
    passingPercentage !== undefined &&
    (!Number.isFinite(Number(passingPercentage)) || Number(passingPercentage) < 0 || Number(passingPercentage) > 100)
  ) {
    return res.status(400).json({ success: false, message: "Passing percentage must be between 0 and 100" });
  }
  for (const [field, value] of [["totalQuestions", totalQuestions], ["perQuestionTimer", perQuestionTimer]]) {
    if (value !== undefined && (!Number.isSafeInteger(Number(value)) || Number(value) < 0)) {
      return res.status(400).json({ success: false, message: `${field} must be a non-negative whole number` });
    }
  }
  if (
    negativeMarkValue !== undefined &&
    (!Number.isFinite(Number(negativeMarkValue)) || Number(negativeMarkValue) < 0)
  ) {
    return res.status(400).json({ success: false, message: "negativeMarkValue must be non-negative" });
  }
  if (
    answerReveal !== undefined &&
    !["immediately", "after_submission", "never"].includes(answerReveal)
  ) {
    return res.status(400).json({ success: false, message: "Invalid answerReveal setting" });
  }
  for (const key of ["negativeMarking", "shuffleQuestions", "shuffleOptions"]) {
    if (req.body[key] !== undefined && typeof req.body[key] !== "boolean") {
      return res.status(400).json({ success: false, message: `${key} must be a boolean` });
    }
  }
  next();
};

export const validateUpdateQuiz = validateCreateQuiz;
