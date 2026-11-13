const ProgramStatusBadge = ({ status }) => {
  const norm = status?.toLowerCase() || "";
  let style = "bg-gray-500/10 text-gray-400 border-gray-500/20";

  if (norm === "active" || norm === "published") {
    style = "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20";
  } else if (norm === "draft" || norm === "pending") {
    style = "bg-amber-500/10 text-amber-400 border border-amber-500/20";
  } else if (norm === "archived") {
    style = "bg-rose-500/10 text-rose-400 border border-rose-500/20";
  }

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${style}`}>
      {status || "Active"}
    </span>
  );
};

export default ProgramStatusBadge;
