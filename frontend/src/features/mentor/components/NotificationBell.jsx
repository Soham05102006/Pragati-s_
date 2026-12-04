import React, { useState, useEffect, useRef } from "react";
import NotificationDropdown from "./NotificationDropdown";
import useNotifications from "../hooks/useNotifications";
import { useTheme } from "../../../context/ThemeContext";

const NotificationBell = () => {
  const [isOpen, setIsOpen] = useState(false);
  const bellRef = useRef(null);
  const { isDark } = useTheme();

  const {
    rawNotifications,
    loading: isLoading,
    error,
    markAsRead,
    markAllAsRead,
    refresh: fetchNotifications,
    unreadCount,
  } = useNotifications();

  const toggleDropdown = (e) => {
    e.preventDefault();
    e.stopPropagation();

    const newState = !isOpen;
    setIsOpen(newState);

    if (newState && fetchNotifications) {
      fetchNotifications();
    }
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (bellRef.current && !bellRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const onRefresh = () => fetchNotifications?.();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") fetchNotifications?.();
    }, 30000);
    window.addEventListener("focus", onRefresh);
    window.addEventListener("pragati:notifications-updated", onRefresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onRefresh);
      window.removeEventListener("pragati:notifications-updated", onRefresh);
    };
  }, [fetchNotifications]);

  const count = Number(unreadCount || 0);

  return (
    <div className="relative inline-block font-sans" ref={bellRef}>
      <button
        type="button"
        onClick={toggleDropdown}
        className={`relative w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer border-none ${
          isDark
            ? "bg-slate-800 hover:bg-slate-700 text-sky-400"
            : "bg-sky-100 hover:bg-sky-200 text-[#0284c7]"
        }`}
        aria-label={count > 0 ? `Notifications, ${count} unread` : "Notifications"}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
          <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
        </svg>

        {count > 0 && (
          <span
            className={`absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 flex items-center justify-center bg-red-600 text-white text-[10px] font-bold rounded-full border-2 ${
              isDark ? "border-slate-900" : "border-white"
            }`}
          >
            {count > 99 ? "99+" : count}
          </span>
        )}
      </button>

      {isOpen && (
        <NotificationDropdown
          notifications={rawNotifications}
          unreadCount={count}
          isLoading={isLoading}
          error={error}
          onMarkAsRead={markAsRead}
          onMarkAllAsRead={markAllAsRead}
          setIsOpen={setIsOpen}
        />
      )}
    </div>
  );
};

export default NotificationBell;
