import { useState, useEffect, useRef, useCallback } from "react";
import {
  TIMER_WARNING_THRESHOLD_SECONDS,
  AUTO_SUBMIT_ON_EXPIRY,
} from "../constants/assessmentConstants";

/**
 * Countdown timer for an assessment attempt.
 * - Ticks every second
 * - Exposes a warning flag once time is low
 * - Calls onExpire (auto-submit) exactly once when time runs out
 */
export const useAssessmentTimer = (durationSeconds, onExpire) => {
  const [remainingSeconds, setRemainingSeconds] = useState(durationSeconds);
  const [isExpired, setIsExpired] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const intervalRef = useRef(null);
  const hasExpiredFired = useRef(false);

  // Reset when the duration changes (e.g. new attempt started).
  useEffect(() => {
    setRemainingSeconds(durationSeconds);
    hasExpiredFired.current = false;
    setIsExpired(false);
  }, [durationSeconds]);

  const stop = useCallback(() => {
    setIsRunning(false);
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const start = useCallback(() => {
    if (intervalRef.current || durationSeconds <= 0) return;
    setIsRunning(true);
    intervalRef.current = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(intervalRef.current);
          intervalRef.current = null;
          setIsRunning(false);
          setIsExpired(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, [durationSeconds]);

  // Fire the expiry callback exactly once, and auto-submit if configured.
  useEffect(() => {
    if (isExpired && !hasExpiredFired.current) {
      hasExpiredFired.current = true;
      if (AUTO_SUBMIT_ON_EXPIRY && typeof onExpire === "function") {
        onExpire();
      }
    }
  }, [isExpired, onExpire]);

  useEffect(() => stop, [stop]);

  const isWarning = remainingSeconds <= TIMER_WARNING_THRESHOLD_SECONDS && remainingSeconds > 0;
  const progressPercentage =
    durationSeconds > 0 ? Math.max(0, (remainingSeconds / durationSeconds) * 100) : 0;

  return {
    remainingSeconds,
    isExpired,
    isRunning,
    isWarning,
    progressPercentage,
    start,
    stop,
  };
};
