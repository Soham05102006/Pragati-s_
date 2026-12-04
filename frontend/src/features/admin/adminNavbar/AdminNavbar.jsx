import React, { useCallback, useEffect, useRef, useState } from "react";
import { FaBell, FaBars, FaCheckDouble } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import ThemeToggle from "../../../components/common/ThemeToggle";
import AdminGlobalSearch from "../components/AdminGlobalSearch";
import {
  fetchUserBellNotifications,
  markAllUserBellNotificationsRead,
  markUserBellNotificationRead,
} from "../../../services/bellNotifications.service";

const formatBellTime = (value) => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export default function AdminNavbar({
  openSidebar,
  setOpenSidebar,
  darkMode,
  profile,
}) {
  const navigate = useNavigate();
  const [bellOpen, setBellOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loadingNotifs, setLoadingNotifs] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const bellRef = useRef(null);

  const initials = profile?.fullName
    ? profile.fullName
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2)
    : "AD";

  const loadBellNotifications = useCallback(async ({ silent = false } = {}) => {
    try {
      if (!silent) setLoadingNotifs(true);
      const data = await fetchUserBellNotifications({ page: 1, limit: 15 });
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch {
      // keep existing state cleanly
    } finally {
      if (!silent) setLoadingNotifs(false);
    }
  }, []);

  useEffect(() => {
    loadBellNotifications({ silent: true });
    const onRefresh = () => loadBellNotifications({ silent: true });
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") loadBellNotifications({ silent: true });
    }, 30000);
    window.addEventListener("focus", onRefresh);
    window.addEventListener("pragati:notifications-updated", onRefresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onRefresh);
      window.removeEventListener("pragati:notifications-updated", onRefresh);
    };
  }, [loadBellNotifications]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) {
        setBellOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const handleToggleBell = () => {
    const next = !bellOpen;
    setBellOpen(next);
    if (next) {
      loadBellNotifications();
    }
  };

  const handleItemClick = async (item) => {
    if (!item.isRead) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      try {
        await markUserBellNotificationRead(item.id);
        window.dispatchEvent(new CustomEvent("pragati:notifications-updated"));
      } catch {
        loadBellNotifications({ silent: true });
      }
    }
    setBellOpen(false);
    navigate(item.linkUrl || "/admin/notification");
  };

  const handleMarkAllRead = async (e) => {
    e?.stopPropagation?.();
    if (markingAll || unreadCount === 0) return;
    try {
      setMarkingAll(true);
      await markAllUserBellNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      window.dispatchEvent(new CustomEvent("pragati:notifications-updated"));
      toast.success("All notifications marked as read");
    } catch (err) {
      toast.error(err?.response?.data?.error || err?.response?.data?.message || "Failed to mark all as read");
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <header
      className={`fixed top-0 left-0 md:left-[270px] right-0 h-16 border-b flex items-center justify-between px-3 sm:px-6 z-40 transition-colors ${darkMode
        ? "bg-[#242424] border-[#333333] text-white"
        : "bg-white border-gray-200 text-gray-900"
        }`}
    >
      {/* Left / Mobile toggle + Global Search */}
      <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0 mr-2 sm:mr-4">
        <button
          onClick={() => setOpenSidebar(!openSidebar)}
          className={`md:hidden p-2 rounded-xl text-lg transition shrink-0 ${darkMode ? "text-gray-300 hover:bg-[#2A2A2A]" : "text-gray-700 hover:bg-gray-100"
            }`}
          title="Toggle Navigation Menu"
        >
          <FaBars />
        </button>

        {/* Global Directory Search */}
        <AdminGlobalSearch darkMode={darkMode} />
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <ThemeToggle />

        {/* Notifications Bell + Dropdown */}
        <div className="relative" ref={bellRef}>
          <button
            type="button"
            onClick={handleToggleBell}
            aria-expanded={bellOpen}
            aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
            className={`relative p-2 rounded-xl transition cursor-pointer ${bellOpen
              ? darkMode
                ? "text-orange-400 bg-[#2A2A2A]"
                : "text-orange-600 bg-orange-50"
              : darkMode
                ? "text-gray-300 hover:text-orange-400 hover:bg-[#2A2A2A]"
                : "text-gray-600 hover:text-orange-500 hover:bg-orange-50"
              }`}
            title="Notifications"
          >
            <FaBell className="text-base" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-orange-500 text-white text-[10px] font-bold">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </button>

          {bellOpen && (
            <div
              className={`absolute right-0 top-12 w-[340px] sm:w-[390px] rounded-2xl border shadow-2xl overflow-hidden z-50 ${darkMode
                ? "bg-[#242424] border-[#383838] text-white"
                : "bg-white border-gray-200 text-gray-900"
                }`}
            >
              <div
                className={`px-4 py-3.5 flex items-center justify-between border-b ${darkMode ? "border-[#383838]" : "border-gray-100"
                  }`}
              >
                <div>
                  <h3 className="text-sm font-bold">Notifications</h3>
                  <p className="text-[11px] text-gray-400">
                    {unreadCount > 0 ? `${unreadCount} unread` : "All caught up"}
                  </p>
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    disabled={markingAll}
                    onClick={handleMarkAllRead}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-orange-500 hover:text-orange-400 disabled:opacity-50 cursor-pointer"
                  >
                    <FaCheckDouble className="text-[11px]" />
                    {markingAll ? "Marking..." : "Mark all as read"}
                  </button>
                )}
              </div>

              <div className="max-h-[340px] overflow-y-auto divide-y divide-gray-100 dark:divide-[#333333]">
                {loadingNotifs ? (
                  <div className="p-6 text-center text-xs text-gray-400">
                    Loading notifications...
                  </div>
                ) : notifications.length === 0 ? (
                  <div className="p-8 text-center text-xs text-gray-400">
                    No notifications yet.
                  </div>
                ) : (
                  notifications.map((item) => (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => handleItemClick(item)}
                      className={`w-full text-left px-4 py-3 flex items-start gap-3 transition cursor-pointer ${!item.isRead
                        ? darkMode
                          ? "bg-orange-500/10 hover:bg-orange-500/15"
                          : "bg-orange-50/70 hover:bg-orange-50"
                        : darkMode
                          ? "opacity-75 hover:opacity-100 hover:bg-[#2A2A2A]"
                          : "opacity-75 hover:opacity-100 hover:bg-gray-50"
                        }`}
                    >
                      <span
                        className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${!item.isRead
                          ? "bg-orange-500"
                          : darkMode
                            ? "bg-gray-600"
                            : "bg-gray-300"
                          }`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold truncate">{item.title}</p>
                        {(item.senderName || item.senderRole) && (
                          <p className="text-[11px] font-medium text-orange-400 mt-0.5">
                            From: {item.senderName || "User"}
                            {item.senderRole ? ` (${item.senderRole})` : ""}
                          </p>
                        )}
                        <p className={`text-xs mt-1 line-clamp-2 ${darkMode ? "text-gray-300" : "text-gray-600"}`}>
                          {item.message}
                        </p>
                        <p className="text-[10px] text-gray-400 mt-1">
                          {formatBellTime(item.createdAt)}
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>

              <div
                className={`px-4 py-2.5 border-t flex items-center justify-between gap-2 ${darkMode ? "bg-[#1E1E1E] border-[#383838]" : "bg-gray-50 border-gray-100"
                  }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setBellOpen(false);
                    navigate("/admin/notification");
                  }}
                  className="text-xs font-semibold text-orange-500 hover:underline cursor-pointer"
                >
                  View all notifications
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBellOpen(false);
                    navigate("/admin/requests");
                  }}
                  className={`text-xs font-semibold cursor-pointer ${darkMode ? "text-gray-300 hover:text-white" : "text-gray-600 hover:text-gray-900"
                    }`}
                >
                  Open Requests
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Admin Role Badge */}
        <span className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-orange-500/10 text-orange-400 border border-orange-500/20">
          <span className="w-1.5 h-1.5 rounded-full bg-orange-500"></span>
          Admin
        </span>

        {/* User Profile avatar */}
        <div
          onClick={() => navigate("/admin/profile")}
          className="w-9 h-9 rounded-xl bg-orange-500 hover:bg-orange-600 text-white flex items-center justify-center font-bold text-xs cursor-pointer shadow-sm shadow-orange-500/20 transition active:scale-95"
          title={profile?.fullName || "Admin Profile & Security"}
        >
          {initials}
        </div>
      </div>
    </header>
  );
}
