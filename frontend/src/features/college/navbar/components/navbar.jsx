
import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  fetchUserBellNotifications,
  markAllUserBellNotificationsRead,
  markUserBellNotificationRead,
} from "../../../../services/bellNotifications.service";

import {
  Menu,
  Bell,
  Search,
  ChevronDown,
  X,
  Settings,
  GraduationCap,
  LayoutDashboard,
  Users,
  Building2,
  BriefcaseBusiness,
  FileBarChart,
  ClipboardList,
  Command,
  CheckCheck,
} from "lucide-react";

import ThemeToggle from "../../../../components/common/ThemeToggle";

// College Module navigation pages
const searchItems = [
  {
    name: "Dashboard",
    description: "College dashboard and overview",
    path: "/college/dashboard",
    icon: LayoutDashboard,
    keywords: "home overview statistics",
  },
  {
    name: "College Profile",
    description: "Manage college profile information",
    path: "/college/profile",
    icon: Building2,
    keywords: "profile institution details",
  },
  {
    name: "Departments",
    description: "Manage college departments",
    path: "/college/departments",
    icon: Building2,
    keywords: "department branch",
  },
  {
    name: "Student Database",
    description: "View and manage student records",
    path: "/college/student",
    icon: Users,
    keywords: "students student database records",
  },
  {
    name: "Student Performance",
    description: "Track student performance",
    path: "/college/student-performance",
    icon: FileBarChart,
    keywords: "marks results grades performance",
  },
  {
    name: "Companies",
    description: "Manage recruiting companies",
    path: "/college/companies",
    icon: BriefcaseBusiness,
    keywords: "company recruiters employers",
  },
  {
    name: "Placement Drives",
    description: "Manage placement drives",
    path: "/college/drives",
    icon: BriefcaseBusiness,
    keywords: "drives recruitment jobs placement",
  },
  {
    name: "Student Nomination",
    description: "Manage student nominations",
    path: "/college/student-nomination",
    icon: ClipboardList,
    keywords: "nomination eligible students",
  },
  {
    name: "Analytics",
    description: "College analytics and insights",
    path: "/college/analytics",
    icon: FileBarChart,
    keywords: "analytics charts graphs insights",
  },
  {
    name: "Reports",
    description: "View and manage reports",
    path: "/college/reports",
    icon: FileBarChart,
    keywords: "reports export download",
  },
  {
    name: "Announcements",
    description: "Manage college announcements",
    path: "/college/announcements",
    icon: Bell,
    keywords: "announcements notifications updates",
  },
  {
    name: "Settings",
    description: "Manage account and college settings",
    path: "/college/settings",
    icon: Settings,
    keywords: "setting account preferences configuration",
  },
];

// College branding logo
const CollegeAdminLogo = () => {
  return (
    <div
      className="
        h-11 w-11 rounded-xl
        shrink-0 flex items-center justify-center
        bg-linear-to-br from-blue-500 via-blue-600 to-indigo-700
        text-white
        border border-blue-400/30
        shadow-lg shadow-blue-500/20
        relative overflow-hidden
      "
    >
      <div className="absolute inset-0 bg-linear-to-tr from-white/15 to-transparent" />

      <GraduationCap
        size={27}
        strokeWidth={2.2}
        className="relative z-10"
      />
    </div>
  );
};

// Circular Administrator Profile Avatar
const AdminProfileLogo = () => {
  return (
    <div
      className="
        h-10 w-10 shrink-0
        rounded-full
        flex items-center justify-center
        bg-linear-to-br from-blue-600 to-indigo-700
        text-white
        border-2 border-white dark:border-slate-800
        shadow-md shadow-blue-500/20
        ring-2 ring-blue-100 dark:ring-blue-500/20
      "
    >
      <Users
        size={19}
        strokeWidth={2.2}
      />
    </div>
  );
};

const Navbar = ({ openSidebar, setOpenSidebar }) => {
  const navigate = useNavigate();

  const [openNotif, setOpenNotif] = useState(false);
  const [openProfile, setOpenProfile] = useState(false);

  const [notifItems, setNotifItems] = useState([]);
  const [notifUnreadCount, setNotifUnreadCount] = useState(0);
  const [markingAllNotifs, setMarkingAllNotifs] = useState(false);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifError, setNotifError] = useState("");

  const [search, setSearch] = useState("");
  const [openSearch, setOpenSearch] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const notifRef = useRef(null);
  const profileRef = useRef(null);
  const searchRef = useRef(null);
  const searchInputRef = useRef(null);

  // Filter search results
  const filteredPages = search.trim()
    ? searchItems.filter((item) => {
        const searchText = search.trim().toLowerCase();

        return (
          item.name.toLowerCase().includes(searchText) ||
          item.description.toLowerCase().includes(searchText) ||
          item.keywords.toLowerCase().includes(searchText)
        );
      })
    : [];

  // Navigate to selected module
  const handleNavigate = (path) => {
    navigate(path);
    setSearch("");
    setOpenSearch(false);
    setActiveIndex(0);
  };

  // Focus search input
  const handleOpenSearch = () => {
    setOpenNotif(false);
    setOpenProfile(false);
    setOpenSearch(true);
    searchInputRef.current?.focus();
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyboard = (e) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "k"
      ) {
        e.preventDefault();
        setOpenNotif(false);
        setOpenProfile(false);
        setOpenSearch(true);
        searchInputRef.current?.focus();
      }

      if (e.key === "Escape") {
        setOpenSearch(false);
        setOpenNotif(false);
        setOpenProfile(false);
        searchInputRef.current?.blur();
      }
    };

    document.addEventListener("keydown", handleKeyboard);

    return () => {
      document.removeEventListener("keydown", handleKeyboard);
    };
  }, []);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setOpenNotif(false);
      }

      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setOpenProfile(false);
      }

      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setOpenSearch(false);
      }
    };

    document.addEventListener("mousedown", handleOutside);

    return () => {
      document.removeEventListener("mousedown", handleOutside);
    };
  }, []);

  const loadBellNotifications = async ({ silent = false } = {}) => {
    if (!silent) {
      setNotifLoading(true);
      setNotifError("");
    }
    try {
      const data = await fetchUserBellNotifications({ page: 1, limit: 15 });
      setNotifItems(data.notifications);
      setNotifUnreadCount(data.unreadCount);
    } catch (err) {
      if (!silent) {
        setNotifError(
          err.response?.data?.message ||
            err.message ||
            "Failed to load notifications."
        );
      }
    } finally {
      if (!silent) setNotifLoading(false);
    }
  };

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
  }, []);

  useEffect(() => {
    if (!openNotif) return;
    loadBellNotifications();
  }, [openNotif]);

  const handleNotifClick = async (n) => {
    if (!n.isRead && n.id) {
      setNotifItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
      setNotifUnreadCount((c) => Math.max(0, c - 1));
      try {
        await markUserBellNotificationRead(n.id);
      } catch {}
    }
    setOpenNotif(false);
    navigate(n.linkUrl || "/college/requests");
  };

  const handleMarkAllNotifRead = async (e) => {
    e?.stopPropagation?.();
    if (markingAllNotifs || notifUnreadCount === 0) return;
    try {
      setMarkingAllNotifs(true);
      await markAllUserBellNotificationsRead();
      setNotifItems((prev) => prev.map((x) => ({ ...x, isRead: true })));
      setNotifUnreadCount(0);
      window.dispatchEvent(new CustomEvent("pragati:notifications-updated"));
      toast.success("All notifications marked as read");
    } catch (err) {
      toast.error(err?.response?.data?.error || err?.message || "Failed to mark all as read");
    } finally {
      setMarkingAllNotifs(false);
    }
  };

  // Reset selected search result
  useEffect(() => {
    setActiveIndex(0);
  }, [search]);

  // Search keyboard navigation
  const handleSearchKeyDown = (e) => {
    if (!filteredPages.length) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();

      setActiveIndex((prev) =>
        prev < filteredPages.length - 1 ? prev + 1 : 0
      );
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();

      setActiveIndex((prev) =>
        prev > 0 ? prev - 1 : filteredPages.length - 1
      );
    }

    if (e.key === "Enter") {
      e.preventDefault();

      const selectedPage = filteredPages[activeIndex];

      if (selectedPage) {
        handleNavigate(selectedPage.path);
      }
    }
  };

  return (
    <header
      className="
        fixed top-0 right-0 left-0
        md:left-67.5
        h-20 z-40
        bg-white/85 dark:bg-[#090F1E]/90
        backdrop-blur-2xl
        border-b border-slate-200/70
        dark:border-white/8
        shadow-[0_4px_20px_rgba(15,23,42,0.04)]
        transition-all duration-300
      "
    >
      {/* Bottom glass highlight */}
      <div
        className="
          absolute bottom-0 left-0 right-0 h-px
          bg-linear-to-r from-transparent
          via-blue-500/50 to-transparent
        "
      />

      <div
        className="
          relative h-full px-4 sm:px-6 lg:px-8
          flex items-center justify-between
        "
      >
        {/* LEFT SECTION */}
        <div className="flex items-center gap-4">

          {/* Mobile Menu */}
          <button
            type="button"
            onClick={() => setOpenSidebar(true)}
            aria-label="Open sidebar"
            className="
              md:hidden p-2.5 rounded-xl
              text-slate-600 dark:text-slate-300
              hover:bg-blue-50 dark:hover:bg-blue-500/10
              transition
            "
          >
            <Menu size={22} />
          </button>

          {/* COLLEGE BRANDING */}
          <div className="flex items-center gap-3 min-w-0">
            <CollegeAdminLogo />

            <div className="min-w-0">
              <h1
                className="
                  text-[16px] sm:text-[17px]
                  font-bold tracking-tight
                  text-slate-900 dark:text-white
                  whitespace-nowrap
                "
              >
                College Management
              </h1>

              <p
                className="
                  text-[10px] font-medium
                  uppercase tracking-[1.2px]
                  text-slate-500 dark:text-slate-400
                  mt-0.5
                "
              >
                Admin Portal
              </p>
            </div>
          </div>
        </div>

        {/* SEARCH SECTION */}
        <div
          ref={searchRef}
          className="
            hidden lg:flex flex-1
            max-w-105 mx-6 xl:mx-10 relative
          "
        >
          <div
            className={`
              group flex items-center gap-3 w-full
              px-4 py-2.5 rounded-xl
              bg-slate-100/70 dark:bg-white/4
              border transition-all duration-300
              ${
                openSearch
                  ? "border-blue-500 ring-2 ring-blue-500/10"
                  : "border-slate-200 dark:border-white/10 hover:border-blue-400/50"
              }
            `}
          >
            <button
              type="button"
              aria-label="Focus search"
              onClick={handleOpenSearch}
              className="
                text-slate-400
                group-focus-within:text-blue-500
              "
            >
              <Search size={19} />
            </button>

            <input
              ref={searchInputRef}
              type="text"
              value={search}
              onFocus={() => {
                setOpenSearch(true);
                setOpenNotif(false);
                setOpenProfile(false);
              }}
              onChange={(e) => {
                setSearch(e.target.value);
                setOpenSearch(true);
              }}
              onKeyDown={handleSearchKeyDown}
              placeholder="Search college modules..."
              autoComplete="off"
              className="
                flex-1 min-w-0 bg-transparent outline-none
                text-sm text-slate-800 dark:text-slate-200
                placeholder:text-slate-400
              "
            />

            {search ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setSearch("");
                  setOpenSearch(false);
                  searchInputRef.current?.focus();
                }}
                className="
                  text-slate-400 hover:text-slate-700
                  dark:hover:text-white
                "
              >
                <X size={16} />
              </button>
            ) : (
              <span
                className="
                  flex items-center gap-1 text-[10px]
                  px-2 py-1 rounded-md
                  border border-slate-200 dark:border-white/10
                  text-slate-400 dark:text-slate-500
                "
              >
                <Command size={11} /> K
              </span>
            )}
          </div>

          {/* SEARCH RESULTS */}
          {openSearch && search.trim().length > 0 && (
            <div
              className="
                absolute top-13.75 left-0 right-0 z-60
                rounded-2xl overflow-hidden
                bg-white/95 dark:bg-[#111827]/95
                backdrop-blur-2xl
                border border-slate-200 dark:border-blue-400/20
                shadow-[0_15px_50px_rgba(0,0,0,0.15)]
                dark:shadow-[0_15px_50px_rgba(0,0,0,0.5)]
              "
            >
              <div
                className="
                  px-4 py-3 border-b
                  border-slate-100 dark:border-white/10
                  flex items-center justify-between
                "
              >
                <p
                  className="
                    text-xs font-semibold uppercase tracking-wider
                    text-slate-500 dark:text-slate-400
                  "
                >
                  Search Results
                </p>

                <span className="text-[11px] text-slate-400">
                  {filteredPages.length} results
                </span>
              </div>

              <div className="max-h-80 overflow-y-auto p-2">
                {filteredPages.length > 0 ? (
                  filteredPages.map((item, index) => {
                    const Icon = item.icon;

                    return (
                      <button
                        key={item.path}
                        type="button"
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => handleNavigate(item.path)}
                        className={`
                          flex items-center gap-3 w-full
                          text-left p-3 rounded-xl transition
                          ${
                            activeIndex === index
                              ? "bg-blue-50 dark:bg-blue-500/15"
                              : "hover:bg-slate-50 dark:hover:bg-white/5"
                          }
                        `}
                      >
                        <div
                          className="
                            h-10 w-10 shrink-0 rounded-xl
                            flex items-center justify-center
                            bg-blue-50 dark:bg-blue-500/15
                            text-blue-600 dark:text-blue-400
                          "
                        >
                          <Icon size={19} />
                        </div>

                        <div className="min-w-0 flex-1">
                          <p
                            className="
                              text-sm font-semibold
                              text-slate-800 dark:text-white
                            "
                          >
                            {item.name}
                          </p>

                          <p
                            className="
                              text-xs mt-0.5
                              text-slate-500 dark:text-slate-400
                            "
                          >
                            {item.description}
                          </p>
                        </div>
                      </button>
                    );
                  })
                ) : (
                  <div className="py-8 text-center">
                    <Search
                      size={25}
                      className="
                        mx-auto mb-2
                        text-slate-300 dark:text-slate-600
                      "
                    />

                    <p
                      className="
                        text-sm font-semibold
                        text-slate-700 dark:text-slate-200
                      "
                    >
                      No results found
                    </p>

                    <p className="text-xs mt-1 text-slate-400">
                      Try searching for another module.
                    </p>
                  </div>
                )}
              </div>

              <div
                className="
                  px-4 py-2.5
                  border-t border-slate-100 dark:border-white/10
                  flex justify-between text-[10px]
                  text-slate-400
                "
              >
                <span>↑↓ Navigate</span>
                <span>Enter to open · Esc to close</span>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT SECTION */}
        <div className="flex items-center gap-2 sm:gap-4">

          {/* THEME TOGGLE */}
          <div
            className="
              rounded-xl hover:bg-blue-50
              dark:hover:bg-blue-500/10 transition
            "
          >
            <ThemeToggle />
          </div>

          {/* NOTIFICATIONS */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              aria-label="Notifications"
              aria-expanded={openNotif}
              onClick={() => {
                setOpenNotif((prev) => !prev);
                setOpenProfile(false);
                setOpenSearch(false);
              }}
              className={`
                relative p-2.5 rounded-xl transition-all
                ${
                  openNotif
                    ? "bg-blue-100 text-blue-600 dark:bg-blue-500/20 dark:text-blue-300"
                    : "text-slate-500 hover:bg-blue-50 dark:text-slate-300 dark:hover:bg-white/5"
                }
              `}
            >
              <Bell size={21} />

              {notifUnreadCount > 0 && (
                <span
                  className="
                    absolute -top-0.5 -right-0.5
                    min-w-[18px] h-[18px] px-1 flex items-center justify-center
                    rounded-full bg-blue-600 text-white text-[10px] font-bold
                    ring-2 ring-white dark:ring-[#080D18]
                  "
                >
                  {notifUnreadCount > 99 ? "99+" : notifUnreadCount}
                </span>
              )}
            </button>

            {/* NOTIFICATION DROPDOWN */}
            {openNotif && (
              <div
                className="
                  absolute right-0 top-14
                  w-[320px] sm:w-92.5
                  rounded-2xl overflow-hidden z-50
                  bg-white/95 dark:bg-[#111827]/95
                  backdrop-blur-2xl
                  border border-slate-200 dark:border-blue-400/20
                  shadow-xl dark:shadow-black/40
                "
              >
                <div
                  className="
                    px-5 py-4 flex items-center justify-between
                    border-b border-slate-100 dark:border-white/10
                  "
                >
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-white">
                      Notifications
                    </h3>

                    <p className="text-xs text-slate-500 mt-0.5">
                      {notifUnreadCount > 0 ? `${notifUnreadCount} unread` : "Your latest updates"}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {notifUnreadCount > 0 && (
                      <button
                        type="button"
                        disabled={markingAllNotifs}
                        onClick={handleMarkAllNotifRead}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline disabled:opacity-50 cursor-pointer"
                      >
                        <CheckCheck size={14} />
                        {markingAllNotifs ? "Marking..." : "Mark all read"}
                      </button>
                    )}
                  <button
                    type="button"
                    aria-label="Close notifications"
                    onClick={() => setOpenNotif(false)}
                    className="
                      p-2 rounded-lg text-slate-400
                      hover:bg-slate-100 dark:hover:bg-white/10
                    "
                  >
                    <X size={17} />
                  </button>
                  </div>
                </div>

                <div className="max-h-87.5 overflow-y-auto">
                  {notifLoading ? (
                    <p className="p-7 text-center text-sm text-slate-500">
                      Loading notifications...
                    </p>
                  ) : notifError ? (
                    <p className="p-6 text-center text-sm text-red-500">
                      {notifError}
                    </p>
                  ) : notifItems.length === 0 ? (
                    <div className="py-10 text-center">
                      <Bell
                        size={28}
                        className="
                          mx-auto mb-3
                          text-slate-300 dark:text-slate-600
                        "
                      />

                      <p
                        className="
                          text-sm font-semibold
                          text-slate-700 dark:text-slate-200
                        "
                      >
                        You're all caught up!
                      </p>

                      <p className="text-xs text-slate-400 mt-1">
                        No new notifications available.
                      </p>
                    </div>
                  ) : (
                    notifItems.map((n, index) => (
                      <button
                        type="button"
                        key={n.id || index}
                        onClick={() => handleNotifClick(n)}
                        className={`w-full text-left flex gap-3 px-5 py-3.5 border-b border-slate-100 dark:border-white/5 transition cursor-pointer ${
                          !n.isRead
                            ? "bg-blue-50/70 dark:bg-blue-500/10 hover:bg-blue-50 dark:hover:bg-blue-500/15"
                            : "opacity-75 hover:opacity-100 hover:bg-slate-50 dark:hover:bg-white/5"
                        }`}
                      >
                        <div
                          className="
                            h-9 w-9 shrink-0 rounded-xl
                            flex items-center justify-center
                            bg-blue-50 dark:bg-blue-500/15
                          "
                        >
                          <Bell
                            size={17}
                            className="text-blue-600 dark:text-blue-400"
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-semibold text-slate-800 dark:text-white truncate">
                              {n.title}
                            </p>
                            {!n.isRead && <span className="mt-1.5 h-2 w-2 rounded-full bg-blue-600 shrink-0" />}
                          </div>
                          {(n.senderName || n.senderRole) && (
                            <p className="text-[11px] font-medium text-blue-600 dark:text-blue-400 mt-0.5">
                              From: {n.senderName || "User"}{n.senderRole ? ` (${n.senderRole})` : ""}
                            </p>
                          )}
                          <p className="text-xs mt-1 text-slate-500 dark:text-slate-400 line-clamp-2">
                            {n.message}
                          </p>
                          <p className="text-[11px] mt-1.5 text-slate-400">
                            {n.createdAt ? new Date(n.createdAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : ""}
                          </p>
                        </div>
                      </button>
                    ))
                  )}
                </div>

                <div
                  className="
                    px-5 py-3 text-center
                    bg-slate-50 dark:bg-white/3
                  "
                >
                  <button
                    type="button"
                    onClick={() => {
                      setOpenNotif(false);
                      navigate("/college/requests");
                    }}
                    className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    View all in Request & Communication
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* PROFILE */}
          <div
            className="
              relative pl-3 sm:pl-4
              border-l border-slate-200 dark:border-white/10
            "
            ref={profileRef}
          >
            <button
              type="button"
              aria-expanded={openProfile}
              onClick={() => {
                setOpenProfile((prev) => !prev);
                setOpenNotif(false);
                setOpenSearch(false);
              }}
              className="
                flex items-center gap-2 sm:gap-3
                px-2.5 py-2 rounded-xl
                hover:bg-blue-50 dark:hover:bg-blue-500/10
                transition
              "
            >
              {/* ADMIN PROFILE AVATAR */}
              <AdminProfileLogo />

              {/* ADMIN DETAILS */}
              <div className="hidden sm:block text-left">
                <p className="text-sm font-semibold text-slate-800 dark:text-white">
                  College Admin
                </p>

                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Administrator
                </p>
              </div>

              <ChevronDown
                size={16}
                className={`
                  text-slate-400 transition-transform
                  ${openProfile ? "rotate-180" : ""}
                `}
              />
            </button>

            {/* PROFILE DROPDOWN */}
            {openProfile && (
              <div
                className="
                  absolute right-0 top-14 w-60
                  rounded-xl overflow-hidden z-50
                  bg-white/95 dark:bg-[#111827]/95
                  backdrop-blur-2xl
                  border border-slate-200 dark:border-blue-400/20
                  shadow-xl
                "
              >
                <div
                  className="
                    px-4 py-4 border-b
                    border-slate-100 dark:border-white/10
                  "
                >
                  <div className="flex items-center gap-3">
                    <AdminProfileLogo />

                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        College Admin
                      </p>

                      <p className="text-xs text-slate-500 mt-1">
                        College Administrator
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-2">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenProfile(false);
                      navigate("/college/settings");
                    }}
                    className="
                      flex items-center gap-3 w-full
                      px-3 py-2.5 rounded-lg text-sm
                      text-slate-600 dark:text-slate-300
                      hover:bg-blue-50 dark:hover:bg-blue-500/10
                      transition
                    "
                  >
                    <Settings size={17} />
                    Settings
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
