import { formatTime } from "../../utils/assessmentHelpers";

export default function TimerWarning({ remainingSeconds }) {
  return (
    <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-300 text-amber-800 text-sm font-medium">
      <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5 shrink-0 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
      </svg>
      Only {formatTime(remainingSeconds)} left — your assessment will auto-submit when time runs out.
    </div>
  );
}
