import { SUBMISSION_STATE } from "../../constants/assessmentConstants";

export default function SubmissionStatus({ status, error }) {
  if (status === SUBMISSION_STATE.SUBMITTING) {
    return (
      <div className="flex items-center gap-2 text-sm text-gray-500 mt-3">
        <div className="w-4 h-4 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        Submitting your assessment...
      </div>
    );
  }

  if (status === SUBMISSION_STATE.ERROR) {
    return (
      <p className="text-sm text-red-600 mt-3">
        {error || "Failed to submit. Please try again."}
      </p>
    );
  }

  if (status === SUBMISSION_STATE.SUBMITTED) {
    return <p className="text-sm text-emerald-600 mt-3">Assessment submitted successfully.</p>;
  }

  return null;
}
