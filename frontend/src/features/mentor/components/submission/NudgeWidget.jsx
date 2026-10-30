import { Megaphone } from "lucide-react";

export default function NudgeWidget({ students = [], onNudge, sendingId = null }) {
  const uniqueStudents = new Map();
  students.filter((item) => item.studentId && ["In Progress", "Late"].includes(item.status)).forEach((item) => {
    if (!uniqueStudents.has(item.studentId)) uniqueStudents.set(item.studentId, item);
  });
  const candidates = [...uniqueStudents.values()].slice(0, 4);
  return <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm"><div className="mb-4 flex items-center gap-2"><Megaphone className="h-5 w-5 text-violet-600" /><h3 className="text-sm font-semibold text-gray-800">Nudge Actions</h3></div><p className="mb-5 text-xs text-gray-500">Send a reminder to students with pending or late activities.</p><div className="space-y-3">{candidates.map((student) => <div key={`${student.id}-${student.studentId}`} className="flex items-center justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-medium text-gray-800">{student.student}</p><p className={`text-xs font-medium ${student.status === "Late" ? "text-red-500" : "text-amber-600"}`}>{student.status}</p></div><button disabled={sendingId === student.studentId} onClick={() => onNudge(student.studentId)} className="rounded-lg border px-3 py-1.5 text-xs hover:bg-gray-50 disabled:opacity-50">{sendingId === student.studentId ? "Sending…" : "Nudge"}</button></div>)}{!candidates.length && <p className="text-sm text-gray-500">No pending students to remind.</p>}</div></div>;
}
