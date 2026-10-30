import { UserRoundCheck } from "lucide-react";

export default function StudentReadinessTab({ data = [], onShortlist, saving = false }) {
  return (
    <div className="overflow-hidden rounded-xl border bg-white">
      <div className="border-b p-5"><h2 className="text-xl font-semibold">Student Readiness</h2><p className="mt-1 text-sm text-gray-500">Students and their saved readiness scores for this drive.</p></div>
      <div className="overflow-x-auto"><table className="w-full min-w-[650px]"><thead className="bg-gray-50"><tr className="text-left text-sm text-gray-600"><th className="px-6 py-4">Student</th><th className="px-6 py-4">Score</th><th className="px-6 py-4 text-center">Eligibility</th><th className="px-6 py-4 text-right">Action</th></tr></thead><tbody>
        {data.map((student) => <tr key={student.id} className="border-t hover:bg-gray-50"><td className="px-6 py-4"><div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 font-semibold text-blue-700">{String(student.name || "S").split(" ").map((word) => word[0]).join("").slice(0, 2)}</div><div><p className="font-semibold text-gray-900">{student.name}</p><p className="text-sm text-gray-500">{student.track || "Mentee"}</p></div></div></td><td className="px-6 py-4"><div className="flex items-center gap-3"><span className="w-10 font-semibold">{Number(student.score || 0)}%</span><div className="h-2 w-24 overflow-hidden rounded-full bg-gray-200"><div className="h-full rounded-full bg-blue-600" style={{ width: `${Math.max(0, Math.min(100, Number(student.score || 0)))}%` }} /></div></div></td><td className="px-6 py-4 text-center"><span className={`rounded-full px-3 py-1 text-sm font-medium ${student.status === "Eligible" ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"}`}>{student.status}</span></td><td className="px-6 py-4 text-right"><button disabled={saving} onClick={() => onShortlist(student.id, !student.shortlisted)} className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium hover:bg-gray-50 disabled:opacity-50"><UserRoundCheck size={16} />{student.shortlisted ? "Remove shortlist" : "Shortlist"}</button></td></tr>)}
        {!data.length && <tr><td colSpan="4" className="px-6 py-10 text-center text-sm text-gray-500">No students are enrolled in this hiring drive yet.</td></tr>}
      </tbody></table></div>
    </div>
  );
}
