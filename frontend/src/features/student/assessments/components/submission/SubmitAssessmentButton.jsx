export default function SubmitAssessmentButton({ onClick, disabled, answeredCount, totalQuestions }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="w-full sm:w-auto px-6 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-emerald-500 to-teal-500 rounded-xl hover:from-emerald-600 hover:to-teal-600 transition disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
    >
      Submit Assessment ({answeredCount}/{totalQuestions} answered)
    </button>
  );
}
