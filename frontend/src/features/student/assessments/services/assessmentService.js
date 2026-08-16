// Assessment Service
// Single source of truth for all Assessments API calls.
// Handles request formatting, response handling, error handling, and data mapping.
// No hardcoded URLs — base URL always comes from environment config.

import axios from "axios";
import {
  assessments as dummyAssessments,
  getAssessmentApiResponseById,
  getAssessmentResultById,
} from "../types/assessmentDummyData";

// Toggle this to false once the backend endpoints are ready.
// This is the ONLY place that needs to change to switch from dummy data to live API.
const USE_DUMMY_DATA = true;

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "";

const api = axios.create({
  baseURL: BASE_URL,
  headers: { "Content-Type": "application/json" },
});

// Attach auth token automatically if present.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("authToken");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Normalizes axios/network errors into a consistent shape for hooks to consume.
const handleError = (error) => {
  const message =
    error?.response?.data?.message ||
    error?.message ||
    "Something went wrong. Please try again.";
  const status = error?.response?.status || null;
  const normalized = new Error(message);
  normalized.status = status;
  throw normalized;
};

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Fetch the list of available assessments.
 */
export const getAssessments = async () => {
  try {
    if (USE_DUMMY_DATA) {
      await delay(300);
      return { success: true, assessments: dummyAssessments };
    }
    const response = await api.get("/assessments");
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

/**
 * Fetch a single assessment's details, including instructions and questions.
 * Note: correct answers must never be present in this response while the
 * assessment is in progress — backend is responsible for stripping them.
 */
export const getAssessmentById = async (assessmentId) => {
  try {
    if (USE_DUMMY_DATA) {
      await delay(300);
      return getAssessmentApiResponseById(assessmentId);
    }
    const response = await api.get(`/assessments/${assessmentId}`);
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

/**
 * Start an assessment attempt. Returns an attemptId used for subsequent calls.
 */
export const startAssessment = async (assessmentId) => {
  try {
    if (USE_DUMMY_DATA) {
      await delay(300);
      return {
        success: true,
        attemptId: `attempt_${assessmentId}`,
        startedAt: new Date().toISOString(),
      };
    }
    const response = await api.post(`/assessments/${assessmentId}/start`);
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

/**
 * Persist a single answer for a question within an attempt.
 */
export const saveAnswer = async (attemptId, questionId, answer) => {
  try {
    if (USE_DUMMY_DATA) {
      await delay(150);
      return { success: true };
    }
    const response = await api.post(`/attempts/${attemptId}/answers`, {
      questionId,
      answer,
    });
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

/**
 * Submit the assessment attempt for final scoring.
 * Scoring always happens server-side — the frontend never computes the score.
 */
export const submitAssessment = async (attemptId) => {
  try {
    if (USE_DUMMY_DATA) {
      await delay(400);
      return { success: true, resultId: `result_${attemptId}` };
    }
    const response = await api.post(`/attempts/${attemptId}/submit`);
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

/**
 * Fetch the server-generated result for a completed attempt.
 */
export const getAssessmentResult = async (resultId) => {
  try {
    if (USE_DUMMY_DATA) {
      await delay(300);
      return { success: true, result: getAssessmentResultById(resultId) };
    }
    const response = await api.get(`/results/${resultId}`);
    return response.data;
  } catch (error) {
    handleError(error);
  }
};
