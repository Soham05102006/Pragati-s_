import { useNavigate, useLocation } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import SubmissionSummaryCards from "../components/submission/SubmissionSummaryCards";
import SubmissionFilters from "../components/submission/SubmissionFilters";
import SubmissionTable from "../components/submission/SubmissionTable";
import NudgeWidget from "../components/submission/NudgeWidget";
import PenaltyConfiguration from "../components/submission/PenaltyConfiguration";
import useSubmissionMonitoring from "../hooks/useSubmissionMonitoring";

export default function SubmissionMonitoringPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const monitoring = useSubmissionMonitoring();
  const projectOptions = [...new Set(monitoring.allSubmissions.map((item) => item.project).filter(Boolean))];

  const openReview = (submission) => navigate("/mentor/review-grading", {
    state: { ...location.state, studentName: submission.student, submissionId: submission.recordId, studentId: submission.studentId, submission },
  });

  return (
    <div className="space-y-6 bg-slate-50">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><h1 className="text-3xl font-bold text-slate-900">Submission Monitoring</h1><p className="mt-2 text-slate-500">Monitor real submissions from your assigned hiring drives and follow up on pending work.</p></div>
        <div className="flex items-center gap-3"><button onClick={monitoring.refresh} disabled={monitoring.loading} className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"><RefreshCw size={16} className={monitoring.loading ? "animate-spin" : ""} />Refresh</button><button onClick={() => navigate("/mentor/review-grading", { state: location.state })} className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700">Review & Grade</button></div>
      </div>

      {location.state?.studentName && <div className="flex items-center justify-between rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900"><span>Viewing submissions for mentee: <strong>{location.state.studentName}</strong></span><button onClick={() => navigate("/mentor/review-grading", { state: location.state })} className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white">Review & Grade</button></div>}

      {monitoring.error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><p className="font-semibold">Unable to load submissions</p><p className="mt-1">{monitoring.error}</p><button onClick={monitoring.refresh} className="mt-2 underline">Try again</button></div>}

      <section><SubmissionSummaryCards summary={monitoring.summary} /></section>
      <section><SubmissionFilters statusFilter={monitoring.statusFilter} setStatusFilter={monitoring.setStatusFilter} projectFilter={monitoring.projectFilter} setProjectFilter={monitoring.setProjectFilter} lateOnly={monitoring.lateOnly} setLateOnly={monitoring.setLateOnly} projects={projectOptions} /></section>
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-12"><div className="xl:col-span-8"><SubmissionTable submissions={monitoring.submissions} loading={monitoring.loading} onReview={openReview} /></div><div className="flex flex-col gap-6 xl:col-span-4"><NudgeWidget students={monitoring.allSubmissions} onNudge={monitoring.nudge} /><PenaltyConfiguration /></div></section>
    </div>
  );
}
