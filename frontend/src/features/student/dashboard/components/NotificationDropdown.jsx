import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, Bell, CheckCheck, CheckCircle2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  getNotifications,
  markNotificationRead,
  markNotificationsRead,
} from "../../../../services/notification.service";
import { useTheme } from "../../../../context/ThemeContext";

const formatRelativeTime = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const diff = Math.max(0, Date.now() - date.getTime());
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return days < 7
    ? `${days}d ago`
    : date.toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
};

const NotificationDropdown = ({ onUnreadCountChange, onClose }) => {
  const navigate = useNavigate();
  const panelRef = useRef(null);
  const { isDark } = useTheme();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await getNotifications({ read: "all", page: 1, limit: 10 });
        if (!active) return;
        const items = Array.isArray(data?.notifications) ? data.notifications : [];
        setNotifications(items);
        onUnreadCountChange?.(Number(data?.unreadCount || 0));
      } catch {
        if (active) setNotifications([]);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [onUnreadCountChange]);

  useEffect(() => {
    const handlePointerDown = (event) => {
      if (!panelRef.current?.contains(event.target)) onClose?.();
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [onClose]);

  const unreadItemsCount = notifications.filter((n) => !Boolean(n.isRead ?? n.read)).length;

  const handleMarkAllRead = async (e) => {
    e.stopPropagation();
    if (markingAll || unreadItemsCount === 0) return;
    try {
      setMarkingAll(true);
      await markNotificationsRead("all");
      setNotifications((current) =>
        current.map((item) => ({ ...item, isRead: true, read: true }))
      );
      onUnreadCountChange?.(0);
      window.dispatchEvent(new CustomEvent("pragati:notifications-updated"));
      toast.success("All notifications marked as read");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to mark all as read");
    } finally {
      setMarkingAll(false);
    }
  };

  const openNotification = async (notification) => {
    const wasUnread = !Boolean(notification.isRead ?? notification.read);
    try {
      if (wasUnread) {
        await markNotificationRead(notification.id);
        setNotifications((current) =>
          current.map((item) =>
            item.id === notification.id ? { ...item, isRead: true, read: true } : item
          )
        );
        onUnreadCountChange?.((current) => Math.max(0, Number(current || 0) - 1));
        window.dispatchEvent(new CustomEvent("pragati:notifications-updated"));
      }
    } finally {
      onClose?.();
      navigate(notification.linkUrl || notification.link_url || "/student/notifications");
    }
  };

  return (
    <div
      ref={panelRef}
      className={`absolute right-0 top-12 z-50 w-[min(390px,calc(100vw-2rem))] overflow-hidden rounded-2xl border shadow-xl transition-colors duration-200 ${
        isDark
          ? "border-gray-700 bg-[#1e293b] text-white"
          : "border-slate-200 bg-white text-slate-900"
      }`}
    >
      <div
        className={`flex items-center justify-between border-b px-4 py-3 ${
          isDark ? "border-gray-700" : "border-slate-100"
        }`}
      >
        <div>
          <h3
            className={`text-sm font-semibold ${
              isDark ? "text-white" : "text-slate-900"
            }`}
          >
            Notifications
          </h3>
          <p className={`text-xs ${isDark ? "text-gray-400" : "text-slate-500"}`}>
            {unreadItemsCount > 0 ? `${unreadItemsCount} unread` : "All caught up"}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {unreadItemsCount > 0 && (
            <button
              type="button"
              disabled={markingAll}
              onClick={handleMarkAllRead}
              className={`inline-flex items-center gap-1 text-xs font-semibold disabled:opacity-50 cursor-pointer ${
                isDark ? "text-emerald-400 hover:text-emerald-300" : "text-emerald-600 hover:text-emerald-700"
              }`}
            >
              <CheckCheck size={13} />
              {markingAll ? "Marking..." : "Mark all read"}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onClose?.();
              navigate("/student/notifications");
            }}
            className={`inline-flex items-center gap-1 text-xs font-semibold cursor-pointer ${
              isDark ? "text-indigo-400 hover:text-indigo-300" : "text-blue-600 hover:text-blue-700"
            }`}
          >
            View all <ArrowRight size={13} />
          </button>
        </div>
      </div>

      <div className="max-h-[420px] overflow-y-auto">
        {loading ? (
          <div className="space-y-2 p-3">
            {Array.from({ length: 4 }, (_, index) => (
              <div
                key={index}
                className={`h-16 animate-pulse rounded-xl ${
                  isDark ? "bg-gray-800" : "bg-slate-100"
                }`}
              />
            ))}
          </div>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <div
              className={`mb-3 rounded-full p-3 ${
                isDark ? "bg-indigo-900/30 text-indigo-400" : "bg-blue-50 text-blue-600"
              }`}
            >
              <Bell size={20} />
            </div>
            <p
              className={`text-sm font-semibold ${
                isDark ? "text-white" : "text-slate-900"
              }`}
            >
              You're all caught up
            </p>
            <p
              className={`mt-1 text-xs ${
                isDark ? "text-gray-400" : "text-slate-500"
              }`}
            >
              New platform updates will appear here.
            </p>
          </div>
        ) : (
          notifications.map((notification) => {
            const isRead = Boolean(notification.isRead ?? notification.read);
            return (
              <button
                key={notification.id}
                type="button"
                onClick={() => openNotification(notification)}
                className={`flex w-full items-start gap-3 border-b px-4 py-3 text-left transition cursor-pointer ${
                  !isRead
                    ? isDark
                      ? "bg-indigo-950/25 border-gray-700/60 hover:bg-gray-800/70"
                      : "bg-blue-50/50 border-slate-100 hover:bg-blue-50"
                    : isDark
                      ? "border-gray-700/60 opacity-75 hover:opacity-100 hover:bg-gray-800/60"
                      : "border-slate-100 opacity-80 hover:opacity-100 hover:bg-slate-50"
                }`}
              >
                <div
                  className={`mt-0.5 rounded-lg p-2 ${
                    isRead
                      ? isDark
                        ? "bg-gray-800 text-gray-400"
                        : "bg-slate-100 text-slate-500"
                      : isDark
                        ? "bg-indigo-900/40 text-indigo-300"
                        : "bg-blue-50 text-blue-600"
                  }`}
                >
                  {isRead ? <CheckCircle2 size={15} /> : <Bell size={15} />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p
                      className={`truncate text-sm font-semibold ${
                        isDark ? "text-white" : "text-slate-900"
                      }`}
                    >
                      {notification.title}
                    </p>
                    {!isRead && (
                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-blue-600" />
                    )}
                  </div>
                  {(notification.senderName || notification.senderRole) && (
                    <p className={`text-[11px] font-medium mt-0.5 ${isDark ? "text-indigo-300" : "text-blue-600"}`}>
                      From: {notification.senderName || "User"}
                      {notification.senderRole ? ` (${notification.senderRole})` : ""}
                    </p>
                  )}
                  <p
                    className={`mt-1 line-clamp-2 text-xs leading-5 ${
                      isDark ? "text-gray-300" : "text-slate-600"
                    }`}
                  >
                    {notification.message || notification.body}
                  </p>
                  <p
                    className={`mt-1 text-[11px] ${
                      isDark ? "text-gray-400" : "text-slate-400"
                    }`}
                  >
                    {formatRelativeTime(notification.createdAt)}
                  </p>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};

export default NotificationDropdown;
