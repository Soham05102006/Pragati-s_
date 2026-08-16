import AssessmentStatusBadge from "./AssessmentStatusBadge";
import { THEME_STYLES, DEFAULT_THEME } from "../../constants/assessmentConstants";

export default function AssessmentCard({ assessment, onView }) {
  const { title, category, durationMinutes, totalQuestions, status, attemptStatus, theme } =
    assessment;
  const colors = THEME_STYLES[theme] || DEFAULT_THEME;

  return (
    <div className="group relative flex flex-col justify-between border border-gray-200 rounded-2xl bg-white shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all overflow-hidden">
      <div className={`h-1.5 w-full ${colors.bar}`} />

      <div className="p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            {category && (
              <span className={`inline-block text-[11px] font-semibold uppercase tracking-wide mb-1.5 ${colors.text}`}>
                {category}
              </span>
            )}
            <h3 className="text-base font-semibold text-gray-900 leading-snug">{title}</h3>
          </div>
          <AssessmentStatusBadge status={status} />
        </div>

        <div className="flex items-center gap-4 mt-3 text-sm text-gray-500">
          <span className="flex items-center gap-1.5">
            <svg xmlns="http://www.w3.org/2000/svg" className={`w-4 h-4 ${colors.text}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6v6l4 2m6-2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {durationMinutes} mins
          </span>
          <span className="flex items-center gap-1.5">
            <svg xmlns="http://www.w3.org/2000/svg" className={`w-4 h-4 ${colors.text}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6M9 8h6M5 4h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1z" />
            </svg>
            {totalQuestions} questions
          </span>
        </div>

        {attemptStatus && (
          <p className="text-xs text-gray-400 mt-2.5">Attempt: {attemptStatus}</p>
        )}
      </div>

      <div className="px-5 pb-5">
        <button
          onClick={() => onView(assessment.id)}
          className={`w-full text-white text-sm font-semibold py-2.5 rounded-xl transition shadow-sm ${colors.button}`}
        >
          View Details
        </button>
      </div>
    </div>
  );
}
