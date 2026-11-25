import React from "react";

export default function CompanyStatusBadge({ status, darkMode = false }) {
  const normalized = String(status || "pending").toLowerCase();
  const styles = {
    approved: "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20",
    active: "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20",
    pending: "bg-amber-500/10 text-amber-500 border border-amber-500/20",
    rejected: "bg-rose-500/10 text-rose-500 border border-rose-500/20",
    suspended: "bg-orange-500/10 text-orange-500 border border-orange-500/20",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider ${
        styles[normalized] || "bg-gray-500/10 text-gray-400 border border-gray-500/20"
      }`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current"></span>
      {status}
    </span>
  );
}
