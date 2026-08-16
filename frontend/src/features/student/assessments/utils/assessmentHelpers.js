// Pure helper/formatting functions for the Assessments feature.

/**
 * Formats a total-seconds value into mm:ss (or hh:mm:ss if >= 1 hour).
 */
export const formatTime = (totalSeconds) => {
  const safeSeconds = Math.max(0, totalSeconds || 0);
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = Math.floor(safeSeconds % 60);

  const pad = (n) => String(n).padStart(2, "0");

  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
};

export const minutesToSeconds = (minutes) => Math.round((minutes || 0) * 60);

/**
 * Builds a lookup map of questionId -> status (answered/unanswered) for the palette.
 */
export const buildQuestionStatusMap = (questions, answers) => {
  const map = {};
  questions.forEach((q) => {
    map[q.id] = answers[q.id] !== undefined ? "answered" : "unanswered";
  });
  return map;
};

export const countAnswered = (questions, answers) =>
  questions.filter((q) => answers[q.id] !== undefined).length;

export const countUnanswered = (questions, answers) =>
  questions.length - countAnswered(questions, answers);

/**
 * Derives a pass/fail label purely from server-provided percentage and
 * passing criteria — never used to calculate the score itself.
 */
export const getPassFailLabel = (percentage, passingPercentage) =>
  percentage >= passingPercentage ? "Pass" : "Fail";

export const clampIndex = (index, length) => {
  if (index < 0) return 0;
  if (index > length - 1) return length - 1;
  return index;
};
