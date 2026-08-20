import { formatTime } from "../../utils/assessmentHelpers";
import { TIMER_CRITICAL_THRESHOLD_SECONDS } from "../../constants/assessmentConstants";

export default function AssessmentTimer({ remainingSeconds, isWarning }) {
  const isCritical = remainingSeconds <= TIMER_CRITICAL_THRESHOLD_SECONDS;

  const colorClass = isCritical
    ? "bg-gradient-to-r from-red-500 to-rose-500 text-white animate-pulse"
    : isWarning
    ? "bg-gradient-to-r from-amber-400 to-orange-500 text-white"
    : "bg-gradient-to-r from-indigo-500 to-violet-500 text-white";

  return (
    <div className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl font-mono text-sm font-bold shadow-sm ${colorClass}`}>
      <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6v6l4 2m6-2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
      {formatTime(remainingSeconds)}
    </div>
  );
}
