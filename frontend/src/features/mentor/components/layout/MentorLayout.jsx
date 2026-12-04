import { useState, useEffect, useRef, useMemo } from "react";
import { Outlet, useNavigate, useLocation, Link } from "react-router-dom";
import NotificationBell from "../../components/NotificationBell";
import MentorGlobalSearch from "../../components/MentorGlobalSearch";
import { jwtDecode } from "jwt-decode";
import {
  LayoutDashboard,
  LineChart,
  MonitorCheck,
  Settings,
  Search,
  Bell,
  Briefcase,
  GitBranch,
  MessageSquare,
  BookOpen,
  Activity,
  Database,
  FlaskConical,
  Users,
  LogOut,
  CalendarDays,
  FileText,
  PieChart,
  Menu,
  X,
} from "lucide-react";
import { useAuth } from "../../../../context/AuthContext";
import ThemeToggle from "../../../../components/common/ThemeToggle";
import { useTheme } from "../../../../context/ThemeContext";
import ToastContainer from "../ToastContainer";
import uptoskillsLogo from "../../../../assets/uptoskills-logo.jpg";
export default function MentorLayout() {
  const { logout, user, token } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const dropdownRef = useRef(null);
  const { isDark: darkMode } = useTheme();

  const [isOpen, setIsOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Close sidebar on route change for mobile
  useEffect(() => {
    setIsSidebarOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  // Updated to match the nested routes in your mentorRoute.jsx
  const menuItems = [
    {
      name: "Dashboard",
      path: "/mentor/dashboard",
      icon: <LayoutDashboard className="w-5 h-5" />,
    },
    {
      name: "Mentees",
      path: "/mentor/mentees", // Note: Add this route to your router if it doesn't exist yet
      icon: <Users className="w-5 h-5" />,
    },
    {
      name: "Courses",
      path: "/mentor/courses",
      icon: <BookOpen className="w-5 h-5" />,
    },
    {
      name: "Projects",
      path: "/mentor/projects-dashboard",
      icon: <Briefcase className="w-5 h-5" />,
    },
    {
      name: "Activities",
      path: "/mentor/activities",
      icon: <Activity className="w-5 h-5" />,
    },
    {
      name: "Sessions",
      path: "/mentor/slots",
      icon: <CalendarDays className="w-5 h-5" />,
    },
    {
      name: "Discussion Forum",
      path: "/mentor/discussion-forum",
      icon: <MessageSquare className="w-5 h-5" />,
    },
    {
      name: "Question Bank",
      path: "/mentor/question-bank",
      icon: <Database className="w-5 h-5" />,
    },
    {
      name: "Challenge Creator",
      path: "/mentor/challenge-creator",
      icon: <FlaskConical className="w-5 h-5" />,
    },
    {
      name: "Submissions",
      path: "/mentor/submissions/monitoring",
      icon: <MonitorCheck className="w-5 h-5" />,
    },
    {
      name: "Learning Submissions",
      path: "/mentor/learning-submissions",
      icon: <MonitorCheck className="w-5 h-5" />,
    },
    {
      name: "Analytics",
      path: "/mentor/analytics",
      icon: <PieChart className="w-5 h-5" />,
    },
    {
      name: "Reports",
      path: "/mentor/export-report",
      icon: <FileText className="w-5 h-5" />,
    },
    {
      name: "Notifications",
      path: "/mentor/notifications",
      icon: <Bell className="w-5 h-5" />,
    },
    {
      name: "Request & Communication",
      path: "/mentor/requests",
      icon: <MessageSquare className="w-5 h-5" />,
    },
    {
      name: "Hiring Pipeline",
      path: "/mentor/hiring-pipeline",
      icon: <GitBranch className="w-5 h-5" />,
    },
    {
      name: "Settings",
      path: "/mentor/settings",
      icon: <Settings className="w-5 h-5" />,
    },
  ];

  // Updated to dynamically handle nested route highlighting
  const isItemActive = (item) => {
    const path = location.pathname;

    if (item.path === "#") return false;

    if (item.path === "/mentor/dashboard") {
      return path === "/mentor/dashboard" || path === "/mentor";
    }

    // Specially handle grouping for Submissions (monitoring & review)
    if (item.path === "/mentor/submissions/monitoring") {
      return path.startsWith("/mentor/submissions");
    }

    // Keep parent active if we navigate to a child route (e.g. /mentor/courses/create)
    const nestedRoutes = [
      "/mentor/courses",
      "/mentor/activities",
      "/mentor/question-bank",
      "/mentor/projects",
      "/mentor/challenge-creator",
    ];

    if (nestedRoutes.some((route) => item.path.startsWith(route))) {
      // Split the path to check the base feature route to prevent matching overlapping strings
      const basePath = item.path.split("/").slice(0, 3).join("/");
      return path.startsWith(basePath);
    }

    return path === item.path;
  };

  const { mentorName, initials } = useMemo(() => {
    try {
      const activeToken = token || localStorage.getItem("token");
      if (activeToken) {
        const decoded = jwtDecode(activeToken);

        if (decoded?.name) {
          const trimmed = decoded.name.trim();
          return {
            mentorName: trimmed,
            initials: trimmed
              .split(" ")
              .map((n) => n[0])
              .join("")
              .substring(0, 2)
              .toUpperCase(),
          };
        }

        if (decoded?.fullName) {
          const trimmed = decoded.fullName.trim();
          return {
            mentorName: trimmed,
            initials: trimmed
              .split(" ")
              .map((n) => n[0])
              .join("")
              .substring(0, 2)
              .toUpperCase(),
          };
        }

        if (decoded?.email) {
          const emailName = decoded.email.split("@")[0];
          const formattedName =
            emailName.charAt(0).toUpperCase() +
            emailName.slice(1).replace(/[^a-zA-Z0-9]/g, " ");

          return {
            mentorName: formattedName,
            initials: formattedName.substring(0, 2).toUpperCase(),
          };
        }
      }
    } catch (e) {
      console.error("Failed to decode token", e);
    }

    if (user?.name && user.name !== "Student") {
      const trimmed = user.name.trim();
      return {
        mentorName: trimmed,
        initials: trimmed
          .split(" ")
          .map((n) => n[0])
          .join("")
          .substring(0, 2)
          .toUpperCase(),
      };
    }

    if (user?.email) {
      const emailName = user.email.split("@")[0];
      const formattedName =
        emailName.charAt(0).toUpperCase() +
        emailName.slice(1).replace(/[^a-zA-Z0-9]/g, " ");

      return {
        mentorName: formattedName,
        initials: formattedName.substring(0, 2).toUpperCase(),
      };
    }

    return { mentorName: "Mentor User", initials: "MU" };
  }, [user, token]);

  return (
    <div
      className={`mentor-shell flex h-screen overflow-hidden font-sans m-0 p-0 box-border transition-colors duration-300 ${
        darkMode ? "bg-[#0b0f19] text-white" : "bg-slate-50 text-slate-900"
      }`}
    >
      {/* Mobile Sidebar Overlay */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden transition-opacity"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* 1. FIXED LEFT SIDEBAR */}
      <aside
        className={`fixed left-0 top-0 z-40 flex h-screen w-[260px] flex-col border-r transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          darkMode
            ? "bg-[#111827] border-gray-800 text-white"
            : "bg-white border-slate-200 text-slate-800"
        } ${isSidebarOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        {/* Logo - Sticky at the top */}
        <div className="shrink-0 p-6 pb-4 flex justify-between items-center">
          <Link
            to="/mentor/dashboard"
            className="flex items-center gap-2.5 pl-1 no-underline"
          >
            <img
  src={uptoskillsLogo}
  alt="UptoSkills Logo"
  className="h-10 w-auto max-w-[140px] object-contain"
/>            <span
              className={`text-lg font-extrabold tracking-tight ${
                darkMode ? "text-white" : "text-slate-900"
              }`}
            >
              UPTOSKILLS
            </span>
          </Link>
          <button
            type="button"
            className={`lg:hidden transition-colors ${
              darkMode ? "text-slate-400 hover:text-white" : "text-slate-500 hover:text-slate-700"
            }`}
            onClick={() => setIsSidebarOpen(false)}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Menu Items - Scrollable Middle Section */}
        {/* Hide scrollbar for cleaner UI, but allow scrolling */}
        <nav className="flex-1 overflow-y-auto px-4 pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="flex flex-col gap-1">
            {menuItems.map((item, idx) => {
              const active = isItemActive(item);
              return (
                <Link
                  key={idx}
                  to={item.path}
                  className={`flex items-center gap-3 rounded-lg px-3.5 py-3 text-sm transition-colors duration-200 ${
                    active
                      ? darkMode
                        ? "bg-sky-500/20 text-sky-400 font-semibold shadow-sm"
                        : "bg-sky-50 text-sky-600 font-semibold"
                      : darkMode
                      ? "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200 font-medium"
                      : "text-slate-500 hover:bg-slate-50 hover:text-slate-700 font-medium"
                  }`}
                >
                  {item.icon}
                  {item.name}
                </Link>
              );
            })}
          </div>
        </nav>

      </aside>

      {/* 2. RIGHT SIDE CONTENT CANVAS */}
      <div className="flex min-w-0 flex-1 flex-col overflow-y-auto w-full lg:ml-[260px]">
        {/* Top Header Navigation Bar */}
        <header
          className={`sticky top-0 z-20 flex h-16 items-center justify-between border-b p-3 lg:px-6 transition-colors duration-300 ${
            darkMode
              ? "bg-[#111827] border-gray-800 text-white"
              : "bg-white border-slate-200 text-slate-800"
          }`}
        >
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              className={`lg:hidden p-2 focus:outline-none transition-colors ${
                darkMode
                  ? "text-slate-400 hover:text-slate-200"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              <Menu className="w-6 h-6" />
            </button>
            {/* Mentor Global Search */}
            <MentorGlobalSearch />
          </div>

          {/* User Profile & Actions */}
          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <ThemeToggle />
            {/* Added the notification bell option */}
            <NotificationBell />

            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className="flex items-center gap-3 focus:outline-none"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-sky-500 text-sm font-bold text-white">
                  {initials}
                </div>
                <div className="text-left hidden sm:block">
                  <div
                    className={`text-sm font-bold leading-tight ${
                      darkMode ? "text-white" : "text-slate-800"
                    }`}
                  >
                    {mentorName}
                  </div>
                  <div
                    className={`mt-0.5 text-xs ${
                      darkMode ? "text-slate-400" : "text-slate-500"
                    }`}
                  >
                    Mentor Console
                  </div>
                </div>
              </button>

              {/* Dropdown Menu */}
              {isOpen && (
                <div
                  className={`absolute right-0 mt-3 w-48 rounded-lg border-t-2 border-t-sky-500 shadow-lg ring-1 ${
                    darkMode
                      ? "bg-[#1f293d] border-slate-700 ring-slate-700 text-white"
                      : "bg-white ring-black ring-opacity-5"
                  }`}
                >
                  <div className="p-2">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className={`flex w-full items-center gap-2 rounded-md px-4 py-2.5 text-sm font-semibold transition-colors ${
                        darkMode
                          ? "bg-red-500/10 text-red-400 hover:bg-red-600 hover:text-white"
                          : "bg-red-50 text-red-600 hover:bg-red-500 hover:text-white"
                      }`}
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Log out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Inner Content Injection Frame */}
        <main className="w-full p-4 sm:p-6 flex-1">
          <ToastContainer />
          <Outlet context={{ darkMode }} />
        </main>
      </div>
    </div>
  );
}
