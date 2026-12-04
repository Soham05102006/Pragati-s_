import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useTheme } from "../../../context/ThemeContext";

const formatDateTime = (value) => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const NotificationDropdown = ({
  notifications,
  unreadCount = 0,
  isLoading,
  error,
  onMarkAsRead,
  onMarkAllAsRead,
  setIsOpen,
}) => {
  const navigate = useNavigate();
  const { isDark } = useTheme();
  const [markingAll, setMarkingAll] = useState(false);

  const handleMarkAllClick = async (e) => {
    e.stopPropagation();
    if (markingAll || unreadCount === 0 || !onMarkAllAsRead) return;
    try {
      setMarkingAll(true);
      await onMarkAllAsRead();
      window.dispatchEvent(new CustomEvent("pragati:notifications-updated"));
      toast.success("All notifications marked as read");
    } catch (err) {
      toast.error(err?.response?.data?.error || err?.message || "Failed to mark all as read");
    } finally {
      setMarkingAll(false);
    }
  };

  const renderIcon = (type) => {
    switch (type) {
      case "request":
        return (
          <div
            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
              isDark ? "bg-sky-950/60 text-sky-400" : "bg-sky-100 text-[#0284c7]"
            }`}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
              <circle cx="8.5" cy="7" r="4"></circle>
              <line x1="20" y1="8" x2="20" y2="14"></line>
              <line x1="23" y1="11" x2="17" y2="11"></line>
            </svg>
          </div>
        );
      case "success":
        return (
          <div
            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
              isDark ? "bg-emerald-950/60 text-emerald-400" : "bg-emerald-100 text-emerald-600"
            }`}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
              <polyline points="14 2 14 8 20 8"></polyline>
              <polyline points="9 15 11 17 15 13"></polyline>
            </svg>
          </div>
        );
      case "alert":
        return (
          <div
            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
              isDark ? "bg-red-950/60 text-red-400" : "bg-red-100 text-red-600"
            }`}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
              <line x1="12" y1="9" x2="12" y2="13"></line>
              <line x1="12" y1="17" x2="12.01" y2="17"></line>
            </svg>
          </div>
        );
      default:
        return (
          <div
            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
              isDark ? "bg-slate-800 text-slate-300" : "bg-slate-100 text-slate-600"
            }`}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="12" y1="16" x2="12" y2="12"></line>
              <line x1="12" y1="8" x2="12.01" y2="8"></line>
            </svg>
          </div>
        );
    }
  };

  const displayedNotifications = (notifications || []).slice(0, 10);

  return (
    <div className="absolute top-[calc(100%+14px)] -right-2.5 w-[90vw] max-w-[400px] z-[1000] drop-shadow-xl">
      <div
        className={`absolute -top-1.5 right-6 w-3.5 h-3.5 rotate-45 border-l border-t z-[1] ${
          isDark
          ? "bg-slate-900 border-slate-700"
          : "bg-white border-slate-200"
        }`}
      ></div>

      <div
        className={`rounded-xl border flex flex-col relative z-[2] overflow-hidden shadow-2xl transition-colors ${
          isDark
          ? "bg-slate-900 border-slate-700/80 text-slate-100"
          : "bg-white border-slate-200 text-slate-900"
        }`}
      >
        <div
          className={`px-5 py-3.5 flex items-center justify-between border-b relative z-[3] ${isDark
            ? "bg-slate-900 border-slate-800 text-slate-100"
            : "bg-white border-slate-100 text-slate-900"
          }`}
        >
          <div>
            <div className="font-bold text-sm">Notifications</div>
            <div className="text-[11px] text-slate-400">
              {unreadCount > 0 ? `${unreadCount} unread` : "All caught up"}
            </div>
          </div>
          {unreadCount > 0 && onMarkAllAsRead && (
            <button
              type="button"
              disabled={markingAll}
              onClick={handleMarkAllClick}
              className="text-xs font-semibold text-blue-500 hover:underline disabled:opacity-50 cursor-pointer"
            >
              {markingAll ? "Marking..." : "Mark all as read"}
            </button>
          )}
        </div>

        <div className="max-h-[360px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
          {isLoading && (
            <div className="p-5 space-y-3">
              <div className="h-10 bg-slate-100 dark:bg-slate-800 rounded-md animate-pulse"></div>
              <div className="h-10 bg-slate-100 dark:bg-slate-800 rounded-md animate-pulse"></div>
              <div className="h-10 bg-slate-100 dark:bg-slate-800 rounded-md animate-pulse"></div>
            </div>
          )}

          {error && !isLoading && (
            <div className="p-4 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 text-xs text-center font-medium">
              {error}
            </div>
          )}

          {!isLoading && !error && displayedNotifications.length === 0 && (
            <div className="py-8 px-5 text-center text-slate-400 dark:text-slate-500 text-xs font-medium">
              No new notifications
            </div>
          )}

          {!isLoading &&
            displayedNotifications.map((notif) => {
              const isUnread = !notif.read;
              const targetLink = notif.actionLink || notif.linkUrl || notif.link_url;
              return (
                <div
                  key={notif.id}
                  className={`flex justify-between items-start p-4 transition-colors cursor-pointer select-none ${
                    isDark
                    ? isUnread
                      ? "bg-slate-800/70 hover:bg-slate-800"
                      : "bg-slate-900 opacity-75 hover:opacity-100 hover:bg-slate-800/50"
                    : isUnread
                      ? "bg-sky-50/70 hover:bg-sky-50"
                      : "bg-white opacity-75 hover:opacity-100 hover:bg-slate-50"
                    }`}
                  onClick={async () => {
                    try {
                      if (isUnread) {
                        await onMarkAsRead(notif.id);
                        window.dispatchEvent(new CustomEvent("pragati:notifications-updated"));
                      }
                    } finally {
                      if (targetLink) {
                        setIsOpen?.(false);
                        navigate(targetLink);
                      }
                    }
                  }}
                >
                  <div className="flex gap-3 items-start flex-1 pr-3 min-w-0">
                    {renderIcon(notif.type)}
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-xs font-bold leading-snug truncate ${isDark ? "text-white" : "text-slate-900"
                          }`}
                      >
                        {notif.title}
                      </p>
                      {(notif.senderName || notif.senderRole) && (
                        <p className="text-[11px] font-medium text-blue-500 mt-0.5">
                          From: {notif.senderName || "User"}
                          {notif.senderRole ? ` (${notif.senderRole})` : ""}
                        </p>
                      )}
                      <p
                        className={`text-xs mt-1 line-clamp-2 leading-relaxed ${isDark ? "text-slate-300" : "text-slate-600"
                          }`}
                      >
                        {notif.message}
                      </p>
                      <span className="text-[11px] text-slate-400 dark:text-slate-500 mt-1 block font-medium">
                        {formatDateTime(notif.createdAt) || notif.timeAgo}
                      </span>
                    </div>
                  </div>
                  {isUnread && (
                    <span className="w-2 h-2 rounded-full bg-blue-600 dark:bg-blue-400 mt-1.5 shrink-0"></span>
                  )}
                </div>
              );
            })}
        </div>

        <div
          className={`p-3 border-t sticky bottom-0 z-[3] flex gap-2 ${isDark
            ? "bg-slate-900 border-slate-800"
            : "bg-white border-slate-100"
            }`}
        >
          <button
            type="button"
            className="flex-1 py-2 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold text-xs transition-colors cursor-pointer text-center"
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(false);
              navigate("/mentor/notifications");
            }}
          >
            View all notifications
          </button>
          <button
            type="button"
            className={`py-2 px-3 rounded-lg font-semibold text-xs border transition-colors cursor-pointer ${isDark
              ? "border-slate-700 text-slate-300 hover:bg-slate-800"
              : "border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(false);
              navigate("/mentor/requests");
            }}
          >
            Requests
          </button>
        </div>
      </div>
    </div>
  );
};

export default NotificationDropdown;
