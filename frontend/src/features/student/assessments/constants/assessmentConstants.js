// Centralized constants for the Assessments feature.

export const ASSESSMENT_STATUS = {
  AVAILABLE: "Available",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
  EXPIRED: "Expired",
};

export const ATTEMPT_STATUS = {
  NOT_STARTED: "Not Started",
  IN_PROGRESS: "In Progress",
  SUBMITTED: "Submitted",
  COMPLETED: "Completed",
};

export const QUESTION_STATUS = {
  ANSWERED: "answered",
  UNANSWERED: "unanswered",
  CURRENT: "current",
};

export const RESULT_STATUS = {
  PASS: "Pass",
  FAIL: "Fail",
};

// When remaining time falls below this many seconds, show a timer warning.
export const TIMER_WARNING_THRESHOLD_SECONDS = 5 * 60; // 5 minutes

// When remaining time falls below this many seconds, timer turns critical (red).
export const TIMER_CRITICAL_THRESHOLD_SECONDS = 1 * 60; // 1 minute

export const AUTO_SUBMIT_ON_EXPIRY = true;

// Maps an assessment's `theme` field to Tailwind classes for colorful UI accents.
export const THEME_STYLES = {
  amber: {
    bar: "bg-gradient-to-r from-amber-400 to-orange-400",
    badge: "bg-amber-100 text-amber-700",
    ring: "ring-amber-200",
    text: "text-amber-600",
    solid: "bg-amber-500",
    button: "bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600",
  },
  sky: {
    bar: "bg-gradient-to-r from-sky-400 to-blue-400",
    badge: "bg-sky-100 text-sky-700",
    ring: "ring-sky-200",
    text: "text-sky-600",
    solid: "bg-sky-500",
    button: "bg-gradient-to-r from-sky-500 to-blue-500 hover:from-sky-600 hover:to-blue-600",
  },
  rose: {
    bar: "bg-gradient-to-r from-rose-400 to-pink-400",
    badge: "bg-rose-100 text-rose-700",
    ring: "ring-rose-200",
    text: "text-rose-600",
    solid: "bg-rose-500",
    button: "bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-600 hover:to-pink-600",
  },
  emerald: {
    bar: "bg-gradient-to-r from-emerald-400 to-teal-400",
    badge: "bg-emerald-100 text-emerald-700",
    ring: "ring-emerald-200",
    text: "text-emerald-600",
    solid: "bg-emerald-500",
    button: "bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600",
  },
  violet: {
    bar: "bg-gradient-to-r from-violet-400 to-purple-400",
    badge: "bg-violet-100 text-violet-700",
    ring: "ring-violet-200",
    text: "text-violet-600",
    solid: "bg-violet-500",
    button: "bg-gradient-to-r from-violet-500 to-purple-500 hover:from-violet-600 hover:to-purple-600",
  },
  orange: {
    bar: "bg-gradient-to-r from-orange-400 to-red-400",
    badge: "bg-orange-100 text-orange-700",
    ring: "ring-orange-200",
    text: "text-orange-600",
    solid: "bg-orange-500",
    button: "bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600",
  },
  cyan: {
    bar: "bg-gradient-to-r from-cyan-400 to-sky-400",
    badge: "bg-cyan-100 text-cyan-700",
    ring: "ring-cyan-200",
    text: "text-cyan-600",
    solid: "bg-cyan-500",
    button: "bg-gradient-to-r from-cyan-500 to-sky-500 hover:from-cyan-600 hover:to-sky-600",
  },
  fuchsia: {
    bar: "bg-gradient-to-r from-fuchsia-400 to-pink-400",
    badge: "bg-fuchsia-100 text-fuchsia-700",
    ring: "ring-fuchsia-200",
    text: "text-fuchsia-600",
    solid: "bg-fuchsia-500",
    button: "bg-gradient-to-r from-fuchsia-500 to-pink-500 hover:from-fuchsia-600 hover:to-pink-600",
  },
};

export const DEFAULT_THEME = THEME_STYLES.sky;

export const SUBMISSION_STATE = {
  IDLE: "idle",
  SUBMITTING: "submitting",
  SUBMITTED: "submitted",
  ERROR: "error",
};
