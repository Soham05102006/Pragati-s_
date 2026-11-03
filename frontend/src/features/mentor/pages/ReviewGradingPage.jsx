import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { ArrowLeft, ExternalLink, FileText } from "lucide-react";
import { saveSubmissionGrade } from "../services/submissionService";

export default function ReviewGradingPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const submission = location.state?.submission;
  const [score, setScore] = useState(Number(submission?.score || 0));
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!submission?.source || !submission?.recordId) {
      toast.error("Open Review & Grade from a submission row to select a real submission.");
      return;
    }
    if (!Number.isFinite(Number(score)) || Number(score) < 0 || Number(score) > 100) {
      toast.error("Enter a score between 0 and 100.");
      return;
    }
    setSaving(true);
    try {
      await saveSubmissionGrade(submission.source, submission.recordId, score);
      toast.success("Grade saved successfully");
      navigate("/mentor/submissions/monitoring");
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to save grade");
    } finally {
      setSaving(false);
    }
  };

  if (!submission) {
    return <div className="rounded-xl border bg-white p-8"><h1 className="text-2xl font-bold">Review & Grade</h1><p className="mt-2 text-gray-600">Select a submission from Submission Monitoring to review and grade it.</p><button onClick={() => navigate("/mentor/submissions/monitoring")} className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-white"><ArrowLeft size={16} /> Back to submissions</button></div>;
  }

  return (
    <div className="space-y-6">
      <button onClick={() => navigate("/mentor/submissions/monitoring")} className="inline-flex items-center gap-2 text-sm font-medium text-blue-700 hover:underline"><ArrowLeft size={16} /> Back to submissions</button>
      <section className="rounded-xl border border-gray-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="text-3xl font-bold text-gray-900">{submission.student}</h1><p className="mt-2 text-gray-500">{submission.project}</p><p className="mt-1 text-xs text-gray-400">Submission type: {submission.source}</p></div><span className="rounded-full bg-blue-100 px-3 py-1 text-sm font-semibold text-blue-700">{submission.status}</span></div>
      </section>
      <section className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="rounded-xl border bg-white p-6"><h2 className="mb-4 text-lg font-semibold">Submitted Work</h2>{submission.content ? <pre className="whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-4 text-sm text-slate-700">{submission.content}</pre> : <p className="text-sm text-gray-500">No written response was attached to this submission.</p>}{submission.fileUrl && <a href={submission.fileUrl} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50"><FileText size={16} />{submission.fileName || "Open submitted file"}<ExternalLink size={14} /></a>}</div>
        <div className="rounded-xl border bg-white p-6"><h2 className="text-lg font-semibold">Grade Submission</h2><p className="mt-1 text-sm text-gray-500">Enter a score out of 100. The grade will be saved to the database.</p><label className="mt-5 block text-sm font-medium text-gray-700" htmlFor="submission-score">Score</label><div className="mt-2 flex items-center gap-2"><input id="submission-score" type="number" min="0" max="100" value={score} onChange={(event) => setScore(event.target.value)} className="w-full rounded-lg border px-3 py-2" /><span className="text-gray-500">/ 100</span></div><button disabled={saving} onClick={handleSave} className="mt-5 w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50">{saving ? "Saving…" : "Save Grade"}</button></div>
      </section>
    </div>
  );
}
