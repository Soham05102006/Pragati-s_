import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw, Search, X } from "lucide-react";
import toast from "react-hot-toast";
import {
  getLearningSubmissions,
  saveLearningSubmissionReview,
} from "../services/learningSubmissionService";

const formatDate = (value) => (
  value ? new Date(value).toLocaleString() : "—"
);

export default function LearningSubmissionsPage() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [reviewing, setReviewing] = useState(null);
  const [score, setScore] = useState("");
  const [feedback, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setRecords(await getLearningSubmissions());
    } catch (loadError) {
      setRecords([]);
      setError(loadError.response?.data?.message || loadError.message || "Unable to load learning submissions.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const loadSubmissions = async () => {
      try {
        const submissions = await getLearningSubmissions();
        if (active) {
          setRecords(submissions);
          setError("");
        }
      } catch (loadError) {
        if (active) {
          setRecords([]);
          setError(loadError.response?.data?.message || loadError.message || "Unable to load learning submissions.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadSubmissions();
    return () => {
      active = false;
    };
  }, []);

  const filteredRecords = useMemo(() => records.filter((record) => {
    const matchesStatus = statusFilter === "all" || record.status?.toLowerCase() === statusFilter;
    const matchesSource = sourceFilter === "all" || record.source === sourceFilter;
    const needle = search.trim().toLowerCase();
    const matchesSearch = !needle
      || record.student?.toLowerCase().includes(needle)
      || record.project?.toLowerCase().includes(needle);
    return matchesStatus && matchesSource && matchesSearch;
  }), [records, statusFilter, sourceFilter, search]);

  const openReview = (record) => {
    setReviewing(record);
    setScore(record.score == null ? "" : String(record.score));
    setFeedback(record.feedback || "");
  };

  const saveReview = async (event) => {
    event.preventDefault();
    if (!reviewing) return;
    setSaving(true);
    try {
      await saveLearningSubmissionReview(reviewing.source, reviewing.id, {
        score: Number(score),
        feedback,
      });
      toast.success("Review saved to the database");
      setReviewing(null);
      await refresh();
    } catch (saveError) {
      toast.error(saveError.response?.data?.message || saveError.message || "Unable to save review");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 bg-slate-50">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Learning Submissions</h1>
          <p className="mt-2 text-slate-500">Review assignment, quiz, assessment, and project work from your mentees.</p>
        </div>
        <button type="button" onClick={refresh} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </header>

      <section className="grid gap-3 sm:grid-cols-3">
        <SummaryCard label="Submissions" value={records.length} />
        <SummaryCard label="Awaiting review" value={records.filter((record) => record.score == null).length} />
        <SummaryCard label="Late" value={records.filter((record) => record.status === "Late").length} />
      </section>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <p className="font-semibold">Unable to load submissions</p>
          <p className="mt-1">{error}</p>
          <button type="button" onClick={refresh} className="mt-2 underline">Try again</button>
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap gap-3 border-b border-slate-100 p-4">
          <label className="relative min-w-56 flex-1">
            <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search mentee or submission" className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm" />
          </label>
          <select value={sourceFilter} onChange={(event) => setSourceFilter(event.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm">
            <option value="all">All types</option>
            <option value="assignment">Assignments</option>
            <option value="quiz">Quizzes</option>
            <option value="assessment">Assessments</option>
            <option value="project">Projects</option>
          </select>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm">
            <option value="all">All statuses</option>
            <option value="submitted">Submitted</option>
            <option value="in progress">In progress</option>
            <option value="late">Late</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Mentee</th>
                <th className="px-4 py-3">Submission</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Submitted</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Score</th>
                <th className="px-4 py-3">Review</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="7" className="px-4 py-12 text-center text-slate-500">Loading submissions…</td></tr>
              ) : filteredRecords.length === 0 ? (
                <tr><td colSpan="7" className="px-4 py-12 text-center text-slate-500">No database submissions match these filters.</td></tr>
              ) : filteredRecords.map((record) => (
                <tr key={`${record.source}-${record.id}`} className="border-t border-slate-100">
                  <td className="px-4 py-3 font-medium text-slate-800">{record.student || "Student record unavailable"}</td>
                  <td className="px-4 py-3 text-slate-700">{record.project}</td>
                  <td className="px-4 py-3 capitalize text-slate-600">{record.source}</td>
                  <td className="px-4 py-3 text-slate-600">{formatDate(record.submittedAt)}</td>
                  <td className="px-4 py-3">{record.status}</td>
                  <td className="px-4 py-3">{record.score == null ? "Not graded" : `${record.score} / ${record.maxScore}`}</td>
                  <td className="px-4 py-3">
                    <span className="mr-2 text-xs text-slate-500">
                      {record.score == null ? "Awaiting review" : "Reviewed"}
                    </span>
                    <button
                      type="button"
                      onClick={() => openReview(record)}
                      disabled={record.status === "In Progress"}
                      className="rounded-lg border border-blue-200 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {record.score == null ? "Review" : "Update"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {reviewing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <form onSubmit={saveReview} className="w-full max-w-xl space-y-4 rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Review submission</h2>
                <p className="mt-1 text-sm text-slate-500">{reviewing.student} · {reviewing.project}</p>
              </div>
              <button type="button" aria-label="Close review" onClick={() => setReviewing(null)}><X size={18} /></button>
            </div>
            <p className="max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
              {reviewing.content || reviewing.description || (reviewing.answers ? JSON.stringify(reviewing.answers, null, 2) : "No written submission content is stored for this record.")}
            </p>
            <label className="block text-sm font-medium text-slate-700">
              Score (0–{reviewing.maxScore})
              <input required type="number" min="0" max={reviewing.maxScore} step="0.01" value={score} onChange={(event) => setScore(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Feedback
              <textarea rows={3} value={feedback} onChange={(event) => setFeedback(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReviewing(null)} className="rounded-lg border px-4 py-2 text-sm text-slate-600">Cancel</button>
              <button type="submit" disabled={saving} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                {saving ? "Saving…" : "Save review"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function SummaryCard({ label, value }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-xs font-semibold uppercase text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
    </div>
  );
}
