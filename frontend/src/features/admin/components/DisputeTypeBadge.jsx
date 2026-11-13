const TYPE_COLORS = {
  mentor: "bg-indigo-100 text-indigo-700",
  "mentor issue": "bg-indigo-100 text-indigo-700",
  fraud: "bg-red-100 text-red-700",
  drive: "bg-purple-100 text-purple-700",
  system: "bg-gray-100 text-gray-700",
  payment: "bg-emerald-100 text-emerald-700",
  attendance: "bg-pink-100 text-pink-700",
  assessment: "bg-amber-100 text-amber-700",
};

const TYPE_LABELS = {
  mentor: "Mentor",
  "mentor issue": "Mentor Issue",
  fraud: "Fraud",
  drive: "Drive",
  system: "System",
  payment: "Payment",
  attendance: "Attendance",
  assessment: "Assessment",
};

const DisputeTypeBadge = ({ type }) => {
  const key = type?.toLowerCase()?.trim() || "";

  return (
    <span
      className={`px-3 py-1 rounded-full text-xs font-medium capitalize ${
        TYPE_COLORS[key] || "bg-slate-100 text-slate-700"
      }`}
    >
      {TYPE_LABELS[key] || type || "General"}
    </span>
  );
};

export default DisputeTypeBadge;
