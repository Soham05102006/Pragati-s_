import { useState, useEffect, useCallback } from "react";
import {
  getAssessmentById,
  startAssessment,
  saveAnswer,
} from "../services/assessmentService";
import { validateAssessmentId, validateAnswer } from "../validations/assessmentValidation";

/**
 * Core hook for the assessment attempt lifecycle:
 * - Loads assessment details + questions (details page & attempt page)
 * - Starts an attempt (creates attemptId)
 * - Tracks the current question index
 * - Manages selected answers in memory and persists them via the service
 */
export const useAssessmentAttempt = (assessmentId) => {
  const [assessmentData, setAssessmentData] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [attemptId, setAttemptId] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState(null);

  const fetchDetails = useCallback(async () => {
    const { valid, message } = validateAssessmentId(assessmentId);
    if (!valid) {
      setError(message);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await getAssessmentById(assessmentId);
      setAssessmentData(data?.assessment || null);
      setQuestions(data?.questions || []);
    } catch (err) {
      setError(err.message || "Failed to load assessment details.");
    } finally {
      setLoading(false);
    }
  }, [assessmentId]);

  useEffect(() => {
    fetchDetails();
  }, [fetchDetails]);

  const start = useCallback(async () => {
    setStarting(true);
    setError(null);
    try {
      const res = await startAssessment(assessmentId);
      setAttemptId(res?.attemptId || null);
      setCurrentIndex(0);
      setAnswers({});
      return res?.attemptId;
    } catch (err) {
      setError(err.message || "Failed to start the assessment.");
      return null;
    } finally {
      setStarting(false);
    }
  }, [assessmentId]);

  const selectAnswer = useCallback(
    async (questionId, answer) => {
      const { valid } = validateAnswer(answer);
      if (!valid) return;

      // Update local state immediately for a responsive UI.
      setAnswers((prev) => ({ ...prev, [questionId]: answer }));

      // Persist in the background; do not block navigation on this.
      try {
        await saveAnswer(attemptId, questionId, answer);
      } catch (err) {
        setError(err.message || "Failed to save your answer. It is stored locally for now.");
      }
    },
    [attemptId]
  );

  const goToQuestion = useCallback(
    (index) => {
      if (index < 0 || index >= questions.length) return;
      setCurrentIndex(index);
    },
    [questions.length]
  );

  const goNext = useCallback(() => {
    setCurrentIndex((prev) => Math.min(prev + 1, questions.length - 1));
  }, [questions.length]);

  const goPrevious = useCallback(() => {
    setCurrentIndex((prev) => Math.max(prev - 1, 0));
  }, []);

  return {
    assessmentData,
    questions,
    attemptId,
    currentIndex,
    answers,
    loading,
    starting,
    error,
    start,
    selectAnswer,
    goToQuestion,
    goNext,
    goPrevious,
  };
};
