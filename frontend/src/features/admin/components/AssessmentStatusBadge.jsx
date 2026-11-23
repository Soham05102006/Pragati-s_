const AssessmentStatusBadge = ({ status }) => {
  const normalized = status?.toLowerCase() || "";
  let badgeStyle = "bg-gray-500/10 text-gray-400 border-gray-500/20";

  if (normalized === "active" || normalized === "published") {
    badgeStyle = "bg-emerald-500/10 text-emerald-400 border-emerald-500/20";
  } else if (normalized === "draft" || normalized === "pending") {
    badgeStyle = "bg-amber-500/10 text-amber-400 border-amber-500/20";
  } else if (normalized === "archived") {
    badgeStyle = "bg-rose-500/10 text-rose-400 border-rose-500/20";
  }

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${badgeStyle}`}
    >
      {status}
    </span>
  );
};

export default AssessmentStatusBadge;
