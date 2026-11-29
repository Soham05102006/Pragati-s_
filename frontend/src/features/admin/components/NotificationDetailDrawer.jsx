import React, { useEffect } from "react";
import { formatNotificationDateTime } from "../utils/notificationDate";

export default function NotificationDetailDrawer({
  isOpen,
  notification,
  onClose,
  darkMode = false,
}) {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !notification) return null;

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="notification-title"
        className={`fixed top-0 right-0 h-screen w-full md:w-[650px] shadow-2xl z-[60] overflow-y-auto animate-slide-in transition ${
          darkMode ? "bg-[#242424] text-white border-l border-[#383838]" : "bg-white text-gray-900 border-l border-gray-200"
        }`}
      >
        {/* Header */}
        <div
          className={`sticky top-0 px-6 py-5 flex justify-between items-center z-10 border-b backdrop-blur-md ${
            darkMode
              ? "bg-[#1E1E1E]/95 border-[#383838] text-white"
              : "bg-white/95 border-gray-200 text-gray-900 shadow-xs"
          }`}
        >
          <div>
            <h2 id="notification-title" className="text-xl font-bold">
              Notification Details
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">
              Complete notification broadcast parameters and delivery logs.
            </p>
          </div>

          <button
            onClick={onClose}
            aria-label="Close notification drawer"
            className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
              darkMode
                ? "border-[#383838] text-gray-300 hover:bg-[#2A2A2A] hover:text-white"
                : "border-gray-200 text-gray-700 hover:bg-gray-100"
            }`}
          >
            Close
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6">
          {/* Subject */}
          <section
            className={`border rounded-2xl p-5 ${
              darkMode ? "bg-[#1E1E1E] border-[#383838]" : "bg-gray-50 border-gray-200"
            }`}
          >
            <p className="text-xs uppercase font-bold tracking-wider text-orange-500">
              Subject
            </p>
            <h3 className={`text-xl font-bold mt-1.5 ${darkMode ? "text-white" : "text-gray-900"}`}>
              {notification.subject || "No Subject"}
            </h3>
          </section>

          {/* Recipient Information */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div
              className={`border rounded-2xl p-4 shadow-xs ${
                darkMode ? "bg-[#1E1E1E] border-[#383838]" : "bg-white border-gray-200"
              }`}
            >
              <p className="text-xs font-semibold text-gray-400">Recipient Group</p>
              <p className={`font-bold text-base mt-1 ${darkMode ? "text-gray-100" : "text-gray-800"}`}>
                {notification.recipientGroup || "All Users"}
              </p>
            </div>

            <div
              className={`border rounded-2xl p-4 shadow-xs ${
                darkMode ? "bg-[#1E1E1E] border-[#383838]" : "bg-white border-gray-200"
              }`}
            >
              <p className="text-xs font-semibold text-gray-400">Total Recipients</p>
              <p className="font-bold text-base mt-1 text-orange-500">
                {notification.recipientCount ? Number(notification.recipientCount).toLocaleString() : 0}
              </p>
            </div>
          </section>

          {/* Delivery Channels */}
          <section>
            <p className="text-xs font-semibold text-gray-400 mb-2">Delivery Channels</p>
            <div className="flex flex-wrap gap-2">
              {(notification.channels || []).map((channel) => (
                <span
                  key={channel}
                  className="px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 font-semibold text-xs"
                >
                  {channel}
                </span>
              ))}
            </div>
          </section>

          {/* Status */}
          <section>
            <p className="text-xs font-semibold text-gray-400 mb-2">Delivery Status</p>
            <span
              className={`inline-flex px-3 py-1 rounded-full text-xs font-bold border ${
                (notification.status || "").toLowerCase() === "sent"
                  ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                  : (notification.status || "").toLowerCase() === "scheduled"
                  ? "bg-amber-500/10 border-amber-500/20 text-amber-400"
                  : "bg-gray-500/10 border-gray-500/20 text-gray-400"
              }`}
            >
              {notification.status || "Unknown"}
            </span>
          </section>

          {/* Message Body */}
          <section>
            <p className="text-xs font-semibold text-gray-400 mb-2">Message Body</p>
            <div
              className={`border rounded-2xl p-5 leading-relaxed whitespace-pre-wrap text-sm ${
                darkMode ? "bg-[#1E1E1E] border-[#383838] text-gray-200" : "bg-gray-50 border-gray-200 text-gray-800"
              }`}
            >
              {notification.message || "No message body provided."}
            </div>
          </section>

          {/* Delivery Statistics */}
          <section>
            <p className="text-xs font-semibold text-gray-400 mb-3">Delivery Telemetry</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <StatCard
                title="Email Delivered"
                value={notification.deliveryStats?.emailDelivered ?? 0}
                color="green"
                darkMode={darkMode}
              />
              <StatCard
                title="Email Failed"
                value={notification.deliveryStats?.emailFailed ?? 0}
                color="red"
                darkMode={darkMode}
              />
              <StatCard
                title="In-App Delivered"
                value={notification.deliveryStats?.inAppDelivered ?? 0}
                color="blue"
                darkMode={darkMode}
              />
            </div>
          </section>

          {/* Dispatch Timestamp */}
          <section
            className={`border rounded-2xl p-4 ${
              darkMode ? "bg-[#1E1E1E] border-[#383838]" : "bg-white border-gray-200"
            }`}
          >
            <p className="text-xs font-semibold text-gray-400">Dispatched At</p>
            <p className={`font-mono text-sm mt-1 font-semibold ${darkMode ? "text-gray-300" : "text-gray-700"}`}>
              {formatNotificationDateTime(notification.sentAt)}
            </p>
          </section>
        </div>
      </aside>
    </>
  );
}

function StatCard({ title, value, color, darkMode }) {
  const colors = {
    green: darkMode
      ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
      : "bg-emerald-50 border-emerald-200 text-emerald-700",
    red: darkMode
      ? "bg-rose-500/10 border-rose-500/20 text-rose-400"
      : "bg-rose-50 border-rose-200 text-rose-700",
    blue: darkMode
      ? "bg-blue-500/10 border-blue-500/20 text-blue-400"
      : "bg-blue-50 border-blue-200 text-blue-700",
  };

  return (
    <div className={`rounded-2xl border p-4 text-center ${colors[color]}`}>
      <p className="text-xs font-medium uppercase tracking-wider">{title}</p>
      <h3 className="text-2xl font-black mt-1">{value}</h3>
    </div>
  );
}
