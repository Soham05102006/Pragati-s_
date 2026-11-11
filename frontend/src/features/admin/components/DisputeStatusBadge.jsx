const STATUS_COLORS = {
  open: "bg-red-100 text-red-700",
  in_review: "bg-yellow-100 text-yellow-700",
  "in review": "bg-yellow-100 text-yellow-700",
  resolved: "bg-green-100 text-green-700",
  escalated: "bg-purple-100 text-purple-700",
};

const STATUS_LABELS = {
  open: "Open",
  in_review: "In Review",
  "in review": "In Review",
  resolved: "Resolved",
  escalated: "Escalated",
};

const DisputeStatusBadge = ({ status }) => {
  const rawKey = status?.toLowerCase()?.trim() || "";
  const normalizedKey = rawKey.replace(/\s+/g, "_");

  return (
    <span
      className={`px-3 py-1 rounded-full text-xs font-semibold ${
        STATUS_COLORS[normalizedKey] ||
        STATUS_COLORS[rawKey] ||
        "bg-gray-100 text-gray-700"
      }`}
    >
      {STATUS_LABELS[normalizedKey] || STATUS_LABELS[rawKey] || status}
    </span>
  );
};

export default DisputeStatusBadge;
