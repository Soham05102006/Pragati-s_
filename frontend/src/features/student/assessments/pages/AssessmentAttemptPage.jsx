import { useState, useCallback, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAssessmentAttempt } from "../hooks/useAssessmentAttempt";
import { useAssessmentTimer } from "../hooks/useAssessmentTimer";
import { useAssessmentSubmission } from "../hooks/useAssessmentSubmission";
import { minutesToSeconds, countAnswered, countUnanswered } from "../utils/assessmentHelpers";

import AssessmentHeader from "../components/assessment/AssessmentHeader";
import QuestionCard from "../components/question/QuestionCard";
import QuestionNavigator from "../components/question/QuestionNavigator";
import QuestionPalette from "../components/question/QuestionPalette";
import AssessmentTimer from "../components/timer/AssessmentTimer";
import TimerWarning from "../components/timer/TimerWarning";
import TimeProgressBar from "../components/timer/TimeProgressBar";
import SubmitAssessmentButton from "../components/submission/SubmitAssessmentButton";
import SubmitConfirmation from "../components/submission/SubmitConfirmation";
import SubmissionStatus from "../components/submission/SubmissionStatus";
import LoadingSpinner from "../components/common/LoadingSpinner";
import ErrorState from "../components/common/ErrorState";

export default function AssessmentAttemptPage() {
  const { assessmentId } = useParams();
  const navigate = useNavigate();

  const {
    assessmentData,
    questions,
    attemptId,
    currentIndex,
    answers,
    loading,
    error: attemptError,
    selectAnswer,
    goToQuestion,
    goNext,
    goPrevious,
  } = useAssessmentAttempt(assessmentId);

  const [showConfirm, setShowConfirm] = useState(false);
  const { status, error: submissionError, submit } = useAssessmentSubmission(attemptId);

  const handleAutoSubmit = useCallback(() => {
    submit(answers).then((res) => {
      if (res.success) {
        navigate(`/assessments/${assessmentId}/result?resultId=${res.resultId}`);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answers, assessmentId]);

  const durationSeconds = minutesToSeconds(assessmentData?.durationMinutes);
  const { remainingSeconds, isExpired, isWarning, progressPercentage, start, isRunning } =
    useAssessmentTimer(durationSeconds, handleAutoSubmit);

  // Start the countdown once the assessment data (and duration) is ready.
  useEffect(() => {
    if (!loading && durationSeconds > 0 && !isRunning && !isExpired) {
      start();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, durationSeconds]);

  const isLocked = isExpired || status === "submitting" || status === "submitted";

  const handleManualSubmit = async () => {
    setShowConfirm(false);
    const res = await submit(answers);
    if (res.success) {
      navigate(`/assessments/${assessmentId}/result?resultId=${res.resultId}`);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-8">
        <LoadingSpinner label="Preparing your assessment..." />
      </div>
    );
  }

  if (attemptError && questions.length === 0) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-8">
        <ErrorState message={attemptError} onRetry={() => navigate(0)} />
      </div>
    );
  }

  if (questions.length === 0) return null;

  const currentQuestion = questions[currentIndex];
  const answeredCount = countAnswered(questions, answers);
  const unansweredCount = countUnanswered(questions, answers);

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <AssessmentHeader title={assessmentData.title} />

      <div className="flex items-center justify-between gap-4 mb-4">
        <TimeProgressBar progressPercentage={progressPercentage} isWarning={isWarning} />
        <AssessmentTimer remainingSeconds={remainingSeconds} isWarning={isWarning} />
      </div>

      {isWarning && !isExpired && (
        <div className="mb-4">
          <TimerWarning remainingSeconds={remainingSeconds} />
        </div>
      )}

      {isExpired && (
        <div className="mb-4 px-4 py-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
          Time's up. Your assessment is being submitted automatically.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2">
          <QuestionCard
            question={currentQuestion}
            index={currentIndex}
            total={questions.length}
            selectedAnswer={answers[currentQuestion.id]}
            onSelect={selectAnswer}
            disabled={isLocked}
          />
          <QuestionNavigator
            currentIndex={currentIndex}
            total={questions.length}
            onPrevious={goPrevious}
            onNext={goNext}
            disabled={isLocked}
          />

          {submissionError && (
            <p className="text-sm text-red-600 mt-4">{submissionError}</p>
          )}
          <SubmissionStatus status={status} error={submissionError} />

          <div className="mt-6">
            <SubmitAssessmentButton
              onClick={() => setShowConfirm(true)}
              disabled={isLocked}
              answeredCount={answeredCount}
              totalQuestions={questions.length}
            />
          </div>
        </div>

        <div className="lg:col-span-1">
          <QuestionPalette
            questions={questions}
            answers={answers}
            currentIndex={currentIndex}
            onJump={goToQuestion}
            disabled={isLocked}
          />
        </div>
      </div>

      <SubmitConfirmation
        isOpen={showConfirm}
        unansweredCount={unansweredCount}
        onConfirm={handleManualSubmit}
        onCancel={() => setShowConfirm(false)}
        isProcessing={status === "submitting"}
      />
    </div>
  );
}
