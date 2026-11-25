import React, { useEffect, useRef, useState } from "react";
import { getNotifications } from "../../communication/services/communicationService";
import {
  Menu,
  Bell,
  Search,
  UserCircle2,
} from "lucide-react";
import ThemeToggle from "../../../../components/common/ThemeToggle";

const Navbar = ({
  openSidebar,
  setOpenSidebar,
}) => {
  const [openNotif, setOpenNotif] = useState(false);
  const [notifItems, setNotifItems] = useState([]);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifError, setNotifError] = useState("");
  const notifRef = useRef(null);

  useEffect(() => {
    if (!openNotif) return;
    const handleClickOutside = (event) => {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setOpenNotif(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [openNotif]);

  useEffect(() => {
    if (!openNotif) return;
    let active = true;
    setNotifLoading(true);
    setNotifError("");
    getNotifications()
      .then((body) => {
        const list = Array.isArray(body?.data) ? body.data : Array.isArray(body) ? body : [];
        if (active) setNotifItems(list);
      })
      .catch((err) => {
        if (active) setNotifError(err.response?.data?.message || err.message || "Failed to load notifications.");
      })
      .finally(() => {
        if (active) setNotifLoading(false);
      });
    return () => { active = false; };
  }, [openNotif]);

  return (
    <header
      className="fixed top-0 right-0 left-0 md:left-64 h-20 z-30 border-b bg-white dark:bg-[#1A1A1A] border-gray-200 dark:border-[#2D2D2D] text-gray-800 dark:text-gray-100 shadow-sm transition-colors duration-300"
    >
      <div className="h-full px-6 flex items-center justify-between">

        {/* Left */}
        <div className="flex items-center gap-4">

          {/* Mobile Menu */}
          <button
            onClick={() => setOpenSidebar(true)}
            className="md:hidden p-2 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition"
          >
            <Menu size={24} />
          </button>

          {/* Branding */}
          <div className="hidden md:hidden items-center gap-3 mr-4 pr-4 border-r border-gray-200 dark:border-gray-700">
            <img
              src="https://uptoskills.com/uslogo.webp"
              alt="Uptoskills"
              className="h-9 w-9"
            />
            <div>
              <h1 className="font-bold text-base leading-tight text-[#ff6d34]">
                Uptoskills LMS
              </h1>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                College Management
              </p>
            </div>
          </div>

          {/* Search */}
          <div
            className="hidden md:flex items-center gap-3 rounded-lg px-4 py-2 w-80 bg-gray-100 dark:bg-[#2D2D2D] text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 transition-colors duration-300"
          >
            <Search size={18} className="text-gray-500 dark:text-gray-400" />

            <input
              type="text"
              placeholder="Search..."
              className="bg-transparent outline-none flex-1 text-gray-800 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 text-sm"
            />
          </div>
        </div>

        {/* Right */}
        <div className="flex items-center gap-4">

          {/* Theme Toggle */}
          <ThemeToggle />

          {/* Notification */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              aria-label="Notifications"
              onClick={() => setOpenNotif((o) => !o)}
              className="relative p-2 rounded-full text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition"
            >
              <Bell size={20} />
            </button>
            {openNotif && (
              <div className="absolute right-0 mt-2 w-80 max-h-96 overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-lg z-50">
                <div className="px-4 py-3 border-b border-gray-200 text-sm font-semibold text-gray-900">Notifications</div>
                {notifLoading ? (
                  <p className="p-4 text-sm text-gray-500">Loading...</p>
                ) : notifError ? (
                  <p className="p-4 text-sm text-red-600">{notifError}</p>
                ) : notifItems.length === 0 ? (
                  <p className="p-4 text-sm text-gray-500">No notifications yet.</p>
                ) : (
                  notifItems.map((n) => (
                    <div key={n.id} className="px-4 py-3 border-b border-gray-100 text-sm">
                      <p className="font-medium text-gray-900">{n.title}</p>
                      <p className="text-gray-600 line-clamp-2">{n.message}</p>
                      <p className="mt-1 text-xs text-gray-400">{n.status} · {n.audience}</p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Profile */}
          <div className="flex items-center gap-3">

            <UserCircle2
              size={40}
              className="text-[#ff6d34]"
            />

            <div className="hidden md:block">
              <h4 className="font-semibold">
                College Admin
              </h4>

              <p className="text-xs text-gray-500">
                Administrator
              </p>
            </div>

          </div>

        </div>

      </div>
    </header>
  );
};

export default Navbar;