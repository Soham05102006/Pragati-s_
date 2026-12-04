import React, { useState } from "react";
import useNotifications from "../hooks/useNotifications";
import NotificationList from "../components/NotificationList";
import SendNotificationModal from "../components/SendNotificationModal";
import { Bell, CheckSquare, Plus, RefreshCw, Send } from "lucide-react";
import toast, { Toaster } from "react-hot-toast";

export default function NotificationsPage() {
  const {
    notifications,
    rawNotifications,
    sentNotifications,
    loading,
    error,
    filter,
    setFilter,
    unreadCount,
    markAsRead,
    markAllAsRead,
    sendNotification,
    refresh
  } = useNotifications();

  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleMarkRead = async (id) => {
    try {
      await markAsRead(id);
      toast.success("Notification marked as read");
    } catch (err) {
      toast.error(err.message || "Failed to mark as read");
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0) {
      toast.error("All notifications are already read");
      return;
    }
    try {
      await markAllAsRead();
      toast.success("All notifications marked as read");
    } catch (err) {
      toast.error(err.message || "Failed to mark all as read");
    }
  };

  const handleSendNotification = async (notificationData) => {
    const result = await sendNotification(notificationData);
    if (result.success) {
      const stats = result?.data?.emailStats || result?.emailStats;
      if (notificationData.sendAsEmail && stats) {
        if (stats.failed > 0 && stats.accepted === 0) {
          toast.error(`In-app notification saved, but ${stats.failed} email(s) failed to dispatch.`);
        } else if (stats.skipped > 0 && stats.accepted === 0) {
          toast.success("Notification saved. Email dispatch skipped (key not configured or opted out).");
        } else {
          toast.success(`Notification sent (${stats.accepted} email(s) accepted by Resend).`);
        }
      } else {
        toast.success("Notification sent and saved successfully!");
      }
    } else {
      toast.error(result.error || "Failed to send notification");
    }
    return result;
  };

  const allCount = rawNotifications.length;
  const readCount = rawNotifications.filter((n) => n.read).length;
  const sentCount = sentNotifications.length;

  return (
    <div className="space-y-6 max-w-5xl mx-auto select-none transition-colors">
      <Toaster position="top-right" reverseOrder={false} />

      {/* Header section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm transition-colors">
        <div className="flex items-start gap-3.5">
          <div className="p-3 bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 rounded-xl shadow-inner shrink-0">
            <Bell className="w-6 h-6 stroke-[2]" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl md:text-2xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
                Notifications
              </h1>
              {unreadCount > 0 && (
                <span className="bg-blue-600 text-white font-extrabold text-xs px-2.5 py-1 rounded-full animate-bounce">
                  {unreadCount} new
                </span>
              )}
            </div>
            <p className="text-xs md:text-sm font-medium text-slate-400 dark:text-slate-400 mt-1">
              Manage alerts, student submissions, questions, and view sent announcements.
            </p>
          </div>
        </div>

        {/* Global actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={refresh}
            className="flex items-center justify-center p-2.5 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-300 hover:text-slate-700 dark:hover:text-slate-100 transition-colors bg-white dark:bg-slate-850 shadow-sm cursor-pointer"
            title="Refresh feed"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          
          {filter !== "Sent" && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              disabled={unreadCount === 0}
              className={`flex items-center gap-2 px-4 py-2.5 border rounded-xl font-bold text-xs shadow-sm transition-all ${
                unreadCount > 0
                  ? "border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-200 hover:text-slate-800 dark:hover:text-white bg-white dark:bg-slate-800 cursor-pointer"
                  : "border-slate-100 dark:border-slate-800 text-slate-300 dark:text-slate-600 bg-slate-50/50 dark:bg-slate-900/50 cursor-not-allowed"
              }`}
            >
              <CheckSquare className="w-4 h-4" />
              <span>Mark All Read</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow-md hover:shadow-lg transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Send Notification</span>
          </button>
        </div>
      </div>

      {/* Tabs Filter Row */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 gap-1 select-none">
        {[
          { key: "All", label: "All Received", count: allCount },
          { key: "Unread", label: "Unread", count: unreadCount, highlight: unreadCount > 0 },
          { key: "Read", label: "Read", count: readCount },
          { key: "Sent", label: "Sent Notifications", count: sentCount, icon: Send }
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              type="button"
              key={tab.key}
              onClick={() => setFilter(tab.key)}
              className={`flex items-center gap-2 px-4 py-3 border-b-2 font-bold text-sm transition-all -mb-[2px] cursor-pointer ${
                filter === tab.key
                  ? "border-blue-600 text-blue-600 dark:text-blue-400"
                  : "border-transparent text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700"
              }`}
            >
              {Icon && <Icon className="w-3.5 h-3.5" />}
              <span>{tab.label}</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold leading-none ${
                filter === tab.key
                  ? "bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300"
                  : tab.highlight
                  ? "bg-blue-600 text-white animate-pulse"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
              }`}>
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Notifications List Container */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-sm transition-colors">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-400 dark:text-slate-500">
            <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-4" />
            <p className="text-sm font-medium">Loading notifications...</p>
          </div>
        ) : error ? (
          <div className="p-4 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-400 rounded-xl text-sm font-semibold flex items-center justify-between">
            <span>{error}</span>
            <button type="button" onClick={refresh} className="underline text-xs hover:text-red-900 dark:hover:text-red-200 ml-2 cursor-pointer">Retry</button>
          </div>
        ) : (
          <NotificationList
            notifications={notifications}
            onMarkRead={filter === "Sent" ? undefined : handleMarkRead}
            isSentView={filter === "Sent"}
          />
        )}
      </div>

      {/* Centered Modal */}
      <SendNotificationModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSend={handleSendNotification}
      />
    </div>
  );
}
