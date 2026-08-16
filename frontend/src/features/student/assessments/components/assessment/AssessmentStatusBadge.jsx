const STATUS_STYLES = {
  Available: "bg-emerald-100 text-emerald-700 ring-1 ring-emerald-200",
  "In Progress": "bg-amber-100 text-amber-700 ring-1 ring-amber-200",
  Completed: "bg-blue-100 text-blue-700 ring-1 ring-blue-200",
  Expired: "bg-gray-200 text-gray-600 ring-1 ring-gray-300",
};

const STATUS_DOT = {
  Available: "bg-emerald-500",
  "In Progress": "bg-amber-500",
  Completed: "bg-blue-500",
  Expired: "bg-gray-400",
};

export default function AssessmentStatusBadge({ status }) {
  const style = STATUS_STYLES[status] || "bg-gray-100 text-gray-600 ring-1 ring-gray-200";
  const dot = STATUS_DOT[status] || "bg-gray-400";
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold px-2.5 py-1 rounded-full ${style}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
      {status}
    </span>
  );
}
