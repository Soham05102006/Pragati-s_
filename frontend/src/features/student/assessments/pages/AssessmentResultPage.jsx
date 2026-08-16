import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useAssessmentResult } from "../hooks/useAssessmentResult";
import AssessmentHeader from "../components/assessment/AssessmentHeader";
import ResultSummary from "../components/result/ResultSummary";
import LoadingSpinner from "../components/common/LoadingSpinner";
import ErrorState from "../components/common/ErrorState";
import EmptyState from "../components/common/EmptyState";

export default function AssessmentResultPage() {
  const { assessmentId } = useParams();
  const [searchParams] = useSearchParams();
  const resultId = searchParams.get("resultId");
  const navigate = useNavigate();

  const { result, loading, error, refetch } = useAssessmentResult(resultId);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <LoadingSpinner label="Loading your result..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <ErrorState message={error} onRetry={refetch} />
      </div>
    );
  }

  if (!result) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <EmptyState
          title="Result not available"
          message="We couldn't find a result for this assessment yet."
        />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <AssessmentHeader
        title="Assessment Result"
        onBack={() => navigate(`/assessments/${assessmentId}`)}
      />
      <ResultSummary result={result} />

      <button
        onClick={() => navigate("/assessments")}
        className="mt-6 px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-indigo-500 to-violet-500 rounded-xl hover:from-indigo-600 hover:to-violet-600 transition shadow-sm"
      >
        Back to Assessments
      </button>
    </div>
  );
}
