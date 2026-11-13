import React from "react";

const STATUS_LABELS = {
  open: "Open",
  in_review: "In Review",
  "in review": "In Review",
  resolved: "Resolved",
  escalated: "Escalated",
};

const STYLES = {
  open: "bg-rose-500/10 text-rose-500 border border-rose-500/20",
  in_review: "bg-amber-500/10 text-amber-500 border border-amber-500/20",
  "in review": "bg-amber-500/10 text-amber-500 border border-amber-500/20",
  resolved: "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20",
  escalated: "bg-orange-500/10 text-orange-500 border border-orange-500/20",
};

const DisputeStatusBadge = ({ status }) => {
  const rawKey = String(status || "open").toLowerCase().trim();
  const normalizedKey = rawKey.replace(/\s+/g, "_");

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider ${
        STYLES[normalizedKey] || STYLES[rawKey] || "bg-gray-500/10 text-gray-400 border border-gray-500/20"
      }`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current"></span>
      {STATUS_LABELS[normalizedKey] || STATUS_LABELS[rawKey] || status}
    </span>
  );
};

export default DisputeStatusBadge;
