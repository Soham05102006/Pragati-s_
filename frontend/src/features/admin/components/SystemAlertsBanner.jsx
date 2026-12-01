import React, { useEffect, useState } from "react";
import { AlertTriangle, X } from "lucide-react";
import { fetchDashboardStats } from "../services/adminService";

const isSystemAlertsEnabled = () => {
  try {
    const user = JSON.parse(localStorage.getItem("user") || "null");
    const value =
      user?.preferences?.systemAlerts ?? user?.settings?.systemAlerts;
    return value !== false && value !== "false";
  } catch {
    return true;
  }
};

export default function SystemAlertsBanner({ darkMode = false }) {
  const [unhealthy, setUnhealthy] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!isSystemAlertsEnabled()) return;

    let cancelled = false;
    const check = async () => {
      try {
        const res = await fetchDashboardStats();
        if (!cancelled) setUnhealthy(!res || res.success === false);
      } catch {
        if (!cancelled) setUnhealthy(true);
      }
    };

    check();
    const interval = setInterval(check, 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  if (!unhealthy || dismissed || !isSystemAlertsEnabled()) return null;

  return (
    <div
      className={`mx-4 sm:mx-6 mt-4 flex items-center gap-3 px-4 py-3 rounded-xl border text-xs font-medium ${
        darkMode
          ? "bg-amber-500/10 border-amber-500/30 text-amber-300"
          : "bg-amber-50 border-amber-200 text-amber-700"
      }`}
    >
      <AlertTriangle className="w-4 h-4 shrink-0" />
      <span className="flex-1">
        Backend sync issue detected — displayed data may be stale. Retrying automatically.
      </span>
      <button
        onClick={() => setDismissed(true)}
        className="p-1 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 transition cursor-pointer"
        aria-label="Dismiss alert"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
