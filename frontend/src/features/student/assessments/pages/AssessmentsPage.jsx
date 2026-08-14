import { useNavigate } from "react-router-dom";
import { useAssessments } from "../hooks/useAssessments";
import AssessmentCard from "../components/assessment/AssessmentCard";
import LoadingSpinner from "../components/common/LoadingSpinner";
import ErrorState from "../components/common/ErrorState";
import EmptyState from "../components/common/EmptyState";

export default function AssessmentsPage() {
  const { assessments, loading, error, refetch } = useAssessments();
  const navigate = useNavigate();

  const handleView = (id) => navigate(`/assessments/${id}`);

  return (
    <div>
      <div className="bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600">
        <div className="max-w-6xl mx-auto px-4 py-10">
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Assessments</h1>
          <p className="text-sm sm:text-base text-indigo-100 mt-1">
            Browse and attempt the assessments available to you.
          </p>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-8">
        {loading && <LoadingSpinner label="Loading assessments..." />}

        {!loading && error && <ErrorState message={error} onRetry={refetch} />}

        {!loading && !error && assessments.length === 0 && (
          <EmptyState
            title="No assessments available"
            message="Check back later — new assessments will appear here."
          />
        )}

        {!loading && !error && assessments.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {assessments.map((assessment) => (
              <AssessmentCard key={assessment.id} assessment={assessment} onView={handleView} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
