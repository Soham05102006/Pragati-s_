import ScoreCard from "./ScoreCard";
import PerformanceBreakdown from "./PerformanceBreakdown";
import CorrectAnswerSummary from "./CorrectAnswerSummary";

export default function ResultSummary({ result }) {
  const {
    assessmentTitle,
    totalQuestions,
    correctCount,
    incorrectCount,
    unansweredCount,
    score,
    percentage,
    status,
    submittedAt,
  } = result;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      <div className="lg:col-span-1">
        <ScoreCard
          score={score}
          totalQuestions={totalQuestions}
          percentage={percentage}
          status={status}
        />
      </div>
      <div className="lg:col-span-2 space-y-5">
        <PerformanceBreakdown
          correctCount={correctCount}
          incorrectCount={incorrectCount}
          unansweredCount={unansweredCount}
        />
        <CorrectAnswerSummary assessmentTitle={assessmentTitle} submittedAt={submittedAt} />
      </div>
    </div>
  );
}
