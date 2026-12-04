import React from "react";

const STYLES = {
  "Account Active": "bg-emerald-500/10 text-emerald-500 border-emerald-500/25",
  Registered: "bg-sky-500/10 text-sky-500 border-sky-500/25",
  "Registration Pending": "bg-amber-500/10 text-amber-500 border-amber-500/25",
  "Not Registered": "bg-slate-500/10 text-slate-400 border-slate-500/25",
  Disabled: "bg-rose-500/10 text-rose-500 border-rose-500/25",
};

export default function RegistrationStatusBadge({ status = "Not Registered" }) {
  const label = status || "Not Registered";
  const cls = STYLES[label] || STYLES["Not Registered"];
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${cls}`}>
      {label}
    </span>
  );
}

