
const StatusBadge = ({ status, darkMode }) => {
  const statusStyles = {
    Placed: darkMode
      ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
      : "bg-emerald-50 text-emerald-700 border-emerald-200",

    Eligible: darkMode
      ? "bg-blue-500/10 text-blue-400 border-blue-500/20"
      : "bg-blue-50 text-blue-700 border-blue-200",

    "Not Eligible": darkMode
      ? "bg-red-500/10 text-red-400 border-red-500/20"
      : "bg-red-50 text-red-700 border-red-200",
  }

  const fallbackStyle = darkMode
    ? "bg-gray-500/10 text-gray-400 border-gray-500/20"
    : "bg-gray-100 text-gray-600 border-gray-200"

  return (
    <span
      className={`
        inline-flex items-center justify-center
        px-2 py-0.5
        rounded-md border
        text-[11px] font-medium
        whitespace-nowrap
        ${statusStyles[status] || fallbackStyle}
      `}
    >
      {status || "Unknown"}
    </span>
  )
}

export default StatusBadge
