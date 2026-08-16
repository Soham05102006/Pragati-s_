import { useNavigate, useParams } from "react-router-dom";
import { useAssessmentAttempt } from "../hooks/useAssessmentAttempt";
import AssessmentHeader from "../components/assessment/AssessmentHeader";
import AssessmentOverview from "../components/assessment/AssessmentOverview";
import AssessmentInstructions from "../components/assessment/AssessmentInstructions";
import LoadingSpinner from "../components/common/LoadingSpinner";
import ErrorState from "../components/common/ErrorState";

export default function AssessmentDetailsPage() {
  const { assessmentId } = useParams();
  const navigate = useNavigate();
  const { assessmentData, loading, starting, error, start } = useAssessmentAttempt(assessmentId);

  const handleStart = async () => {
    const attemptId = await start();
    if (attemptId) {
      navigate(`/assessments/${assessmentId}/attempt`);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8">
        <LoadingSpinner label="Loading assessment details..." />
      </div>
    );
  }

  if (error && !assessmentData) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8">
        <ErrorState message={error} onRetry={() => navigate(0)} />
      </div>
    );
  }

  if (!assessmentData) return null;

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <AssessmentHeader
        title={assessmentData.title}
        status={assessmentData.status}
        onBack={() => navigate("/assessments")}
      />

      {assessmentData.description && (
        <p className="text-sm text-gray-600 mb-6">{assessmentData.description}</p>
      )}

      <div className="mb-6">
        <AssessmentOverview
          durationMinutes={assessmentData.durationMinutes}
          totalQuestions={assessmentData.totalQuestions}
          passingPercentage={assessmentData.passingPercentage}
        />
      </div>

      <div className="mb-6">
        <AssessmentInstructions description={null} />
      </div>

      {error && <p className="text-sm text-red-600 mb-3">{error}</p>}

      <button
        onClick={handleStart}
        disabled={starting}
        className="w-full sm:w-auto px-6 py-3 text-sm font-semibold text-white bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500 rounded-xl hover:from-indigo-600 hover:via-violet-600 hover:to-fuchsia-600 transition disabled:opacity-50 shadow-md"
      >
        {starting ? "Starting..." : "Start Assessment"}
      </button>
    </div>
  );
}
