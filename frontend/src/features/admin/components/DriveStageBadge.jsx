export default function DriveStageBadge({ stage }) {
  const normalized = String(stage || "unknown").toLowerCase();
  const colors = {
    application: "bg-slate-100 text-slate-700",
    screening: "bg-yellow-100 text-yellow-700",
    training: "bg-purple-100 text-purple-700",
    shortlist: "bg-indigo-100 text-indigo-700",
    interviews: "bg-blue-100 text-blue-700",
    selection: "bg-emerald-100 text-emerald-700",
  };

  return (
    <span className={`px-3 py-1 rounded-full text-xs font-medium ${colors[normalized] || "bg-gray-100 text-gray-700"}`}>
      {stage || "unknown"}
    </span>
  );
}