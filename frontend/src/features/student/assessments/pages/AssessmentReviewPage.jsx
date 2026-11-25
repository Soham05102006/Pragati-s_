import { useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, XCircle } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import LoadingSpinner from "../components/common/LoadingSpinner";
import ErrorState from "../components/common/ErrorState";
import { getAssessmentReview } from "../services/assessmentService";

const optionIdAt = (options, index) => {
  const option = options[index];
  return option && typeof option === "object" && option.id != null ? String(option.id) : `option_${index}`;
};

const optionTextAt = (options, index) => {
  const option = options[index];
  if (option && typeof option === "object") return String(option.text ?? option.label ?? option.value ?? "");
  return String(option ?? "");
};

const describeAnswer = (question) => {
  const answer = question.answer;
  if (answer === undefined || answer === null || answer === "") return "Not answered";
  if (question.type === "CODING" || (typeof answer === "object" && answer?.code !== undefined)) {
    return answer.code ? `[Code Submission: ${answer.language || "javascript"}]` : "Not answered";
  }
  const options = Array.isArray(question.options) ? question.options : [];
  if (typeof answer === "object" && answer.optionId !== undefined) {
    const index = options.findIndex((_, i) => optionIdAt(options, i) === String(answer.optionId));
    return index >= 0 ? optionTextAt(options, index) : "Not answered";
  }
  if (typeof answer === "object") return Object.values(answer).join(", ");
  return String(answer);
};

const describeCorrect = (question) => {
  const options = Array.isArray(question.options) ? question.options : [];

  const rawIndex = question.correctOption;

  if (
    rawIndex !== null &&
    rawIndex !== undefined &&
    String(rawIndex).trim() !== ""
  ) {
    const index = Number(rawIndex);

    if (
      Number.isInteger(index) &&
      index >= 0 &&
      index < options.length
    ) {
      return optionTextAt(options, index);
    }
  }

  return question.correctAnswer != null
    ? String(question.correctAnswer)
    : "Not configured";
};

export default function AssessmentReviewPage() {
  const { assessmentId } = useParams();
  const [review, setReview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getAssessmentReview(assessmentId)
      .then((data) => active && setReview(data))
      .catch((err) => active && setError(err?.response?.data?.message || err?.message || "Unable to load assessment review."))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [assessmentId]);

  if (loading) return <LoadingSpinner message="Loading answer review..." />;
  if (error || !review) return <ErrorState message={error || "Answer review unavailable."} />;

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <Link to={`/student/assessments/${assessmentId}/result?attemptId=${encodeURIComponent(review.attemptId)}`} className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-blue-600">
        <ArrowLeft size={16} /> Back to result
      </Link>
      <div>
        <h1 className="text-2xl font-black text-slate-900">Answer Review</h1>
        <p className="mt-1 text-sm text-slate-500">{review.title}</p>
      </div>
      <div className="space-y-4">
        {(review.questions || []).map((question, index) => (
          <article key={question.questionId} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wide text-blue-600">Question {index + 1} • {question.type}</div>
                <h2 className="mt-2 text-base font-bold leading-7 text-slate-900">{question.questionText}</h2>
              </div>
              <div className={question.isCorrect ? "text-emerald-600" : "text-rose-600"}>{question.isCorrect ? <CheckCircle2 size={20} /> : <XCircle size={20} />}</div>
            </div>
            {question.type === "CODING" ? (
              <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong>Evaluation Verdict:</strong>
                    {question.answer?.verdict ? (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${question.answer.verdict === "Accepted"
                          ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                          : "bg-rose-100 text-rose-800 border border-rose-300"
                          }`}
                      >
                        {question.answer.verdict === "Accepted" ? (
                          <CheckCircle2 size={12} />
                        ) : (
                          <XCircle size={12} />
                        )}
                        {question.answer.verdict}
                      </span>
                    ) : (
                      <span className="text-slate-500 font-medium text-xs">
                        {question.answer?.code ? "Submitted" : "Not answered"}
                      </span>
                    )}

                    {question.answer?.totalTestCases != null && (
                      <span className="text-xs font-semibold text-slate-600">
                        • {question.answer.passedTestCases ?? 0}/{question.answer.totalTestCases} test cases passed
                      </span>
                    )}

                    {question.answer?.runtime != null && (
                      <span className="text-xs text-slate-500">
                        • {Math.round(question.answer.runtime)} ms
                      </span>
                    )}
                  </div>
                </div>

                {question.answer?.code ? (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-semibold text-slate-600">Submitted Code:</span>
                      <span className="inline-block rounded-md bg-slate-200 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-700">
                        {question.answer.language || "javascript"}
                      </span>
                    </div>
                    <pre className="max-h-72 overflow-x-auto rounded-lg bg-slate-900 p-3 font-mono text-xs text-slate-100">
                      {question.answer.code}
                    </pre>

                    {question.answer?.compileOutput && (
                      <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 font-mono text-xs text-rose-800 whitespace-pre-wrap">
                        <div className="font-bold text-rose-900 mb-1">Compiler Output:</div>
                        {question.answer.compileOutput}
                      </div>
                    )}

                    {question.answer?.stderr && !question.answer?.compileOutput && (
                      <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 font-mono text-xs text-rose-800 whitespace-pre-wrap">
                        <div className="font-bold text-rose-900 mb-1">Standard Error:</div>
                        {question.answer.stderr}
                      </div>
                    )}
                  </div>
                ) : (
                  <span className="text-slate-400">Not answered</span>
                )}
              </div>
            ) : (
              <>
                <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
                  <strong>Your answer:</strong> {describeAnswer(question)}
                </div>
                <div className="mt-3 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">
                  <strong>Correct answer:</strong> {describeCorrect(question)}
                </div>
              </>
            )}
            {question.explanation && <p className="mt-3 text-sm leading-6 text-slate-600"><strong>Explanation:</strong> {question.explanation}</p>}
            <div className="mt-3 text-xs font-semibold text-slate-500">Marks awarded: {question.marksAwarded}/{question.marks}</div>
          </article>
        ))}
      </div>
    </div>
  );
}
