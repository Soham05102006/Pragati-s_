export default function CorrectAnswerSummary({ assessmentTitle, submittedAt }) {
  const formattedDate = submittedAt
    ? new Date(submittedAt).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : null;

  return (
    <div className="border border-gray-200 rounded-xl p-5 bg-white">
      <h3 className="text-base font-semibold text-gray-900 mb-2">Assessment</h3>
      <p className="text-sm text-gray-600">{assessmentTitle}</p>
      {formattedDate && (
        <p className="text-xs text-gray-400 mt-1">Submitted on {formattedDate}</p>
      )}
      <p className="text-xs text-gray-400 mt-3">
        Detailed answer review is not available for this assessment.
      </p>
    </div>
  );
}
