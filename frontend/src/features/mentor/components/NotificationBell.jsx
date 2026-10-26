import React, { useState, useEffect, useRef } from "react";
import NotificationDropdown from "./NotificationDropdown";
import useNotifications from "../hooks/useNotifications";
import { useTheme } from "../../../context/ThemeContext";

const NotificationBell = () => {
  const [isOpen, setIsOpen] = useState(false);
  const bellRef = useRef(null);
  const { isDark } = useTheme();

  const {
    notifications,
    loading: isLoading,
    error,
    markAsRead,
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

  const hasUnread = (unreadCount !== undefined ? unreadCount > 0 : notifications?.some(n => !n.read));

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
        aria-label="Notifications"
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

        {hasUnread && (
          <span
            className={`absolute top-0 right-0 w-3 h-3 bg-red-500 rounded-full border-2 ${
              isDark ? "border-slate-900" : "border-white"
            }`}
          ></span>
        )}
      </button>

      {isOpen && (
        <NotificationDropdown
          notifications={notifications}
          isLoading={isLoading}
          error={error}
          onMarkAsRead={markAsRead}
          setIsOpen={setIsOpen}
        />
      )}
    </div>
  );
};

export default NotificationBell;
