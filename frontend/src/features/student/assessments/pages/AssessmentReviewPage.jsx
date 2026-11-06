import { useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, XCircle } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import LoadingSpinner from "../components/common/LoadingSpinner";
import ErrorState from "../components/common/ErrorState";
import { getAssessmentReview } from "../services/assessmentService";

const normalizeOptions = (options) => {
  if (!Array.isArray(options)) return [];
  return options.map((opt, idx) => {
    if (opt && typeof opt === "object") {
      return {
        id: String(opt.id ?? `option_${idx}`),
        text: String(opt.text ?? opt.label ?? opt.value ?? ""),
      };
    }
    return { id: `option_${idx}`, text: String(opt ?? "") };
  });
};

const formatStudentAnswer = (question) => {
  if (question?.answer === null || question?.answer === undefined) {
    return "Not answered";
  }

  const type = String(question.type || "MCQ").toUpperCase();

  if (type === "MCQ") {
    const opts = normalizeOptions(question.options);
    if (typeof question.answer === "object" && question.answer !== null) {
      if (question.answer.optionId != null) {
        const match = opts.find((o) => o.id === String(question.answer.optionId));
        if (match?.text) return match.text;
      }
      if (Number.isInteger(Number(question.answer.optionIndex))) {
        const idx = Number(question.answer.optionIndex);
        if (idx >= 0 && idx < opts.length && opts[idx]?.text) {
          return opts[idx].text;
        }
      }
      if (question.answer.text || question.answer.value) {
        return String(question.answer.text || question.answer.value);
      }
    } else if (Number.isInteger(Number(question.answer)) && opts.length > 0) {
      const idx = Number(question.answer);
      if (idx >= 0 && idx < opts.length && opts[idx]?.text) {
        return opts[idx].text;
      }
    } else if (typeof question.answer === "string") {
      const match = opts.find((o) => o.id === question.answer || o.text === question.answer);
      if (match?.text) return match.text;
      return question.answer;
    }
    return "Not answered";
  }

  if (type === "TRUE_FALSE") {
    const raw = typeof question.answer === "object" && question.answer !== null
      ? (question.answer.value ?? question.answer.answer)
      : question.answer;
    if (raw === true || String(raw).toLowerCase() === "true") return "True";
    if (raw === false || String(raw).toLowerCase() === "false") return "False";
    return "Not answered";
  }

  if (type === "FILL_BLANK") {
    const text = typeof question.answer === "object" && question.answer !== null
      ? (question.answer.text ?? question.answer.value ?? "")
      : String(question.answer ?? "");
    return String(text).trim() || "Not answered";
  }

  if (type === "MATCH") {
    const matches = question.answer?.matches && typeof question.answer.matches === "object"
      ? question.answer.matches
      : (typeof question.answer === "object" && question.answer !== null ? question.answer : null);
    if (!matches || Object.keys(matches).length === 0) return "Not answered";
    return Object.entries(matches)
      .map(([k, v]) => `${k} → ${v}`)
      .join(", ");
  }

  if (typeof question.answer === "object") {
    return JSON.stringify(question.answer);
  }
  return String(question.answer);
};

const formatCorrectAnswer = (question) => {
  const type = String(question?.type || "MCQ").toUpperCase();

  if (type === "MCQ") {
    const opts = normalizeOptions(question.options);
    const correctIndex = question.correctOption ?? question.correct_option;
    if (correctIndex !== undefined && correctIndex !== null && Number.isInteger(Number(correctIndex))) {
      const idx = Number(correctIndex);
      if (idx >= 0 && idx < opts.length && opts[idx]?.text) {
        return opts[idx].text;
      }
    }
    const correctAns = question.correctAnswer ?? question.correct_answer;
    if (correctAns !== undefined && correctAns !== null) {
      if (typeof correctAns === "object") {
        const id = correctAns.id ?? correctAns.optionId;
        if (id != null) {
          const match = opts.find((o) => o.id === String(id));
          if (match?.text) return match.text;
        }
        if (correctAns.text || correctAns.value) {
          return String(correctAns.text || correctAns.value);
        }
      } else {
        const match = opts.find((o) => o.id === String(correctAns) || o.text === String(correctAns));
        if (match?.text) return match.text;
        return String(correctAns);
      }
    }
    return "Not configured";
  }

  if (type === "TRUE_FALSE") {
    const expected = question.correctAnswer ?? question.correct_answer ?? (
      question.correctOption === 1 || question.correct_option === 1
        ? true
        : question.correctOption === 0 || question.correct_option === 0
          ? false
          : null
    );
    if (expected === true || String(expected).toLowerCase() === "true") return "True";
    if (expected === false || String(expected).toLowerCase() === "false") return "False";
    return "Not configured";
  }

  if (type === "FILL_BLANK") {
    const ans = question.correctAnswer ?? question.correct_answer ?? question.correctOption ?? question.correct_option;
    if (Array.isArray(ans)) return ans.join(", ");
    if (ans && typeof ans === "object") return ans.text || ans.value || JSON.stringify(ans);
    return ans ? String(ans) : "Not configured";
  }

  if (type === "MATCH") {
    const ans = question.correctAnswer ?? question.correct_answer;
    if (Array.isArray(ans)) {
      return ans.map((pair) => `${pair.left ?? pair.key ?? ""} → ${pair.right ?? pair.value ?? ""}`).join(", ");
    }
    if (ans && typeof ans === "object") {
      const map = ans.matches && typeof ans.matches === "object" ? ans.matches : ans;
      return Object.entries(map).map(([k, v]) => `${k} → ${v}`).join(", ");
    }
    return ans ? String(ans) : "Not configured";
  }

  const fallback = question.correctAnswer ?? question.correct_answer ?? question.correctOption ?? question.correct_option;
  if (fallback === undefined || fallback === null) return "Not configured";
  if (typeof fallback === "object") return JSON.stringify(fallback);
  return String(fallback);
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
            <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
              <strong>Your answer:</strong>{" "}
              <span>{formatStudentAnswer(question)}</span>
            </div>
            <div className="mt-3 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">
              <strong>Correct answer:</strong>{" "}
              <span>{formatCorrectAnswer(question)}</span>
            </div>
            {question.explanation && <p className="mt-3 text-sm leading-6 text-slate-600"><strong>Explanation:</strong> {question.explanation}</p>}
            <div className="mt-3 text-xs font-semibold text-slate-500">Marks awarded: {question.marksAwarded}/{question.marks}</div>
          </article>
        ))}
      </div>
    </div>
  );
}
