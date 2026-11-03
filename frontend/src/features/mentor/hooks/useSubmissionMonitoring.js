import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { getMentorSubmissions, sendStudentNudge } from "../services/submissionService";

export default function useSubmissionMonitoring() {
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("All Status");
  const [projectFilter, setProjectFilter] = useState("All Projects");
  const [lateOnly, setLateOnly] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setSubmissions(await getMentorSubmissions());
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load submissions. Check your login and backend server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const filteredSubmissions = useMemo(() => submissions.filter((item) => {
    const statusMatch = statusFilter === "All Status" || item.status === statusFilter;
    const projectMatch = projectFilter === "All Projects" || String(item.project || "").toLowerCase().includes(projectFilter.toLowerCase());
    return statusMatch && projectMatch && (!lateOnly || item.status === "Late");
  }), [submissions, statusFilter, projectFilter, lateOnly]);

  const summary = useMemo(() => {
    const total = submissions.length;
    const submitted = submissions.filter((item) => item.status === "Submitted").length;
    const inProgress = submissions.filter((item) => item.status === "In Progress").length;
    const late = submissions.filter((item) => item.status === "Late").length;
    const notStarted = 0;
    const avgCompletion = total ? Math.round(submissions.reduce((sum, item) => sum + Number(item.progress || 0), 0) / total) : 0;
    return { total, submitted, inProgress, notStarted, late, avgCompletion };
  }, [submissions]);

  const nudge = async (studentId) => {
    try {
      await sendStudentNudge(studentId);
      toast.success("Reminder sent to student");
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not send reminder");
    }
  };

  return { submissions: filteredSubmissions, allSubmissions: submissions, summary, loading, error, refresh, nudge, statusFilter, setStatusFilter, projectFilter, setProjectFilter, lateOnly, setLateOnly };
}
