export const getStatusClass = (status) => {
  switch (status) {
    case "success":
      return "text-green-600";

    case "warning":
      return "text-yellow-600";

    case "info":
      return "text-blue-600";

    default:
      return "text-gray-600";
  }
};

export const formatRelativeTime = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const diffMs = Date.now() - date.getTime();
  const absMs = Math.abs(diffMs);
  const minutes = Math.floor(absMs / 60000);
  const hours = Math.floor(absMs / 3600000);
  const days = Math.floor(absMs / 86400000);

  if (minutes < 1) return diffMs >= 0 ? "Just now" : "Moments from now";
  if (minutes < 60) return diffMs >= 0 ? `${minutes}m ago` : `In ${minutes}m`;
  if (hours < 24) return diffMs >= 0 ? `${hours}h ago` : `In ${hours}h`;
  if (days < 7) return diffMs >= 0 ? `${days}d ago` : `In ${days}d`;

  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export const normalizeActivityStatus = (status) => {
  const value = String(status || "").toLowerCase();
  if (["completed", "selected", "approved", "placed"].includes(value)) return "Completed";
  if (["pending", "nominated", "upcoming", "on hold"].includes(value)) return "Pending";
  if (["open", "active", "shortlisted", "eligible"].includes(value)) return "Active";
  return status || "Info";
};