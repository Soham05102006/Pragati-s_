import { Eye } from "lucide-react";
import ProgressBar from "./ProgressBar";

export default function SubmissionRow({ student, project, progress, status, penalty, onReview }) {
  const styles = { Submitted: "bg-green-100 text-green-700", "In Progress": "bg-yellow-100 text-yellow-700", Late: "bg-red-100 text-red-700", "Not Started": "bg-gray-100 text-gray-600" };
  const colors = { Submitted: "bg-blue-500", "In Progress": "bg-blue-400", Late: "bg-red-500", "Not Started": "bg-gray-400" };
  return <tr className="border-t"><td className="px-4 py-4 text-sm text-gray-700">{student}</td><td className="px-4 py-4 text-sm text-gray-700">{project}</td><td className="px-4 py-4"><ProgressBar value={Number(progress || 0)} color={colors[status] || "bg-blue-500"} /></td><td className="px-4 py-4"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${styles[status] || styles["In Progress"]}`}>{status}</span></td><td className="px-4 py-4 text-sm font-medium text-red-500">{penalty || "-"}</td><td className="px-4 py-4 text-center"><button onClick={onReview} className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-xs font-medium text-blue-700 hover:bg-blue-50"><Eye size={14} /> Review</button></td></tr>;
}
