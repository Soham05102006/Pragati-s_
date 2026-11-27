export default function MentorStatusBadge({ isActive, darkMode = false }) {
  const active = Boolean(isActive);
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
        active
          ? darkMode
            ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400"
            : "bg-emerald-50 border-emerald-200 text-emerald-700"
          : darkMode
            ? "bg-red-500/15 border-red-500/30 text-red-400"
            : "bg-red-50 border-red-200 text-red-700"
      }`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          active ? "bg-emerald-500" : "bg-red-500"
        }`}
      />
      {active ? "Active" : "Inactive"}
    </span>
  );
}