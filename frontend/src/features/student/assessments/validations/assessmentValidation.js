// Validation helpers for the Assessments feature.
// Keep business/validation logic here, never inline inside components.

export const validateAssessmentId = (assessmentId) => {
  if (assessmentId === null || assessmentId === undefined || assessmentId === "") {
    return { valid: false, message: "Assessment ID is required." };
  }
  if (Number.isNaN(Number(assessmentId))) {
    return { valid: false, message: "Assessment ID must be a valid number." };
  }
  return { valid: true, message: null };
};

export const validateQuestionId = (questionId) => {
  if (questionId === null || questionId === undefined || questionId === "") {
    return { valid: false, message: "Question ID is required." };
  }
  if (Number.isNaN(Number(questionId))) {
    return { valid: false, message: "Question ID must be a valid number." };
  }
  return { valid: true, message: null };
};

export const validateAnswer = (answer) => {
  if (answer === null || answer === undefined || String(answer).trim() === "") {
    return { valid: false, message: "Answer cannot be empty." };
  }
  return { valid: true, message: null };
};

/**
 * Validates a submission before it is sent to the backend.
 * - Prevents empty submissions (no answers at all).
 * - Prevents duplicate submissions via the isAlreadySubmitted flag.
 */
export const validateSubmission = (answers, isAlreadySubmitted) => {
  if (isAlreadySubmitted) {
    return { valid: false, message: "This assessment has already been submitted." };
  }
  if (!answers || Object.keys(answers).length === 0) {
    return { valid: false, message: "Please answer at least one question before submitting." };
  }
  return { valid: true, message: null };
};
