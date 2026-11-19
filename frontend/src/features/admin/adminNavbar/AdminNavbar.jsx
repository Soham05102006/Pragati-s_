import React from "react";
import { FaBell, FaBars } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import ThemeToggle from "../../../components/common/ThemeToggle";
import AdminGlobalSearch from "../components/AdminGlobalSearch";

export default function AdminNavbar({
  openSidebar,
  setOpenSidebar,
  darkMode,
  profile,
}) {
  const navigate = useNavigate();
  const initials = profile?.fullName
    ? profile.fullName
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "AD";

  return (
    <header
      className={`fixed top-0 left-0 md:left-[270px] right-0 h-16 border-b flex items-center justify-between px-3 sm:px-6 z-40 transition-colors ${
        darkMode
          ? "bg-[#242424] border-[#333333] text-white"
          : "bg-white border-gray-200 text-gray-900"
      }`}
    >
      {/* Left / Mobile toggle + Global Search */}
      <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0 mr-2 sm:mr-4">
        <button
          onClick={() => setOpenSidebar(!openSidebar)}
          className={`md:hidden p-2 rounded-xl text-lg transition shrink-0 ${
            darkMode ? "text-gray-300 hover:bg-[#2A2A2A]" : "text-gray-700 hover:bg-gray-100"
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

        {/* Notifications Button */}
        <button
          onClick={() => navigate("/admin/notification")}
          className={`relative p-2 rounded-xl transition cursor-pointer ${
            darkMode
              ? "text-gray-300 hover:text-orange-400 hover:bg-[#2A2A2A]"
              : "text-gray-600 hover:text-orange-500 hover:bg-orange-50"
          }`}
          title="Notification Center"
        >
          <FaBell className="text-base" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-orange-500 rounded-full animate-pulse"></span>
        </button>

        {/* Enterprise Badge */}
        <span className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-orange-500/10 text-orange-400 border border-orange-500/20">
          <span className="w-1.5 h-1.5 rounded-full bg-orange-500"></span>
          Enterprise Admin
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
