import { useState, useCallback, useRef } from "react";
import { submitAssessment } from "../services/assessmentService";
import { validateSubmission } from "../validations/assessmentValidation";
import { SUBMISSION_STATE } from "../constants/assessmentConstants";

/**
 * Handles assessment submission:
 * - Prevents empty submissions
 * - Prevents duplicate submissions (guards against double-click / auto+manual race)
 * - Tracks submission state and surfaces errors
 */
export const useAssessmentSubmission = (attemptId) => {
  const [status, setStatus] = useState(SUBMISSION_STATE.IDLE);
  const [error, setError] = useState(null);
  const [resultId, setResultId] = useState(null);
  const hasSubmitted = useRef(false);

  const submit = useCallback(
    async (answers) => {
      const { valid, message } = validateSubmission(answers, hasSubmitted.current);
      if (!valid) {
        setError(message);
        return { success: false, message };
      }

      hasSubmitted.current = true;
      setStatus(SUBMISSION_STATE.SUBMITTING);
      setError(null);

      try {
        const res = await submitAssessment(attemptId);
        setResultId(res?.resultId || null);
        setStatus(SUBMISSION_STATE.SUBMITTED);
        return { success: true, resultId: res?.resultId };
      } catch (err) {
        hasSubmitted.current = false; // allow retry on failure
        setStatus(SUBMISSION_STATE.ERROR);
        setError(err.message || "Failed to submit the assessment.");
        return { success: false, message: err.message };
      }
    },
    [attemptId]
  );

  return {
    status,
    error,
    resultId,
    submit,
    isSubmitting: status === SUBMISSION_STATE.SUBMITTING,
    isSubmitted: status === SUBMISSION_STATE.SUBMITTED,
  };
};
