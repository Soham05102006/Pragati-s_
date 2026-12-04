import React from "react";
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  BookOpen,
  Video,
  FileText,
  ClipboardCheck,
  Terminal,
  Rocket,
  TrendingUp,
  Target,
  Briefcase,
  User,
  Bell,
  MessageSquare,
  Award,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

export default function StudentSidebar({ isOpen, onClose, collapsed = false, onToggleCollapse }) {
  const navGroups = [
    {
      title: null,
      links: [{ to: "/student/dashboard", label: "Dashboard", icon: LayoutDashboard }],
    },
    {
      title: "LEARN",
      links: [
        { to: "/student/courses", label: "Courses", icon: BookOpen },
        { to: "/student/sessions", label: "Live Sessions", icon: Video },
        { to: "/student/assignments", label: "Assignments", icon: FileText },
        { to: "/student/assessments", label: "Assessments", icon: ClipboardCheck },
        { to: "/student/coding-challenges", label: "Coding Challenges", icon: Terminal },
        { to: "/student/projects", label: "Projects", icon: Rocket },
      ],
    },
    {
      title: "CAREER",
      links: [
        { to: "/student/performance", label: "Performance", icon: TrendingUp },
        { to: "/student/placement", label: "Placement", icon: Target },
        { to: "/student/interviews", label: "Interviews", icon: Briefcase },
      ],
    },
    {
      title: "ACCOUNT",
      links: [
        { to: "/student/profile", label: "Profile", icon: User },
        { to: "/student/notifications", label: "Notifications", icon: Bell },
        { to: "/student/requests", label: "Request & Communication", icon: MessageSquare },
        { to: "/student/certificates", label: "Certificates", icon: Award },
      ],
    },
  ];

  return (
    <>
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-black/40 backdrop-blur-xs z-40 md:hidden transition-opacity"
        />
      )}

      <aside
        className={`fixed top-0 md:top-16 left-0 bottom-0 z-40 md:z-20 h-screen md:h-[calc(100vh-4rem)] bg-white dark:bg-[#111827] border-r border-slate-200/80 dark:border-slate-800 transition-all duration-300 ease-in-out flex flex-col ${
          isOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        } ${
          collapsed ? "md:w-[76px]" : "md:w-64"
        } w-64 shadow-xs`}
        aria-label="Student navigation"
      >
        <div
          className={`shrink-0 p-3 pb-1 flex items-center transition-colors duration-200 ${
            collapsed ? "justify-center" : "justify-end"
          }`}
        >
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden md:inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-white transition"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <div
          className={`flex-1 overflow-y-auto overflow-x-hidden p-3 ${
            collapsed ? "md:px-2" : "p-4"
          } [scrollbar-width:thin] [scrollbar-color:#cbd5e1_transparent] dark:[scrollbar-color:#334155_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-gray-300 dark:[&::-webkit-scrollbar-thumb]:bg-gray-700`}
        >
          <div className="space-y-6">
            {navGroups.map((group, idx) => (
              <div key={idx} className="space-y-1">
                {group.title && !collapsed && (
                  <p className="px-3 pb-1 text-[11px] font-bold tracking-wider text-slate-400 dark:text-slate-500 uppercase">
                    {group.title}
                  </p>
                )}

                {group.links.map((link) => {
                  const Icon = link.icon;
                  return (
                    <NavLink
                      key={link.to}
                      to={link.to}
                      onClick={onClose}
                      title={collapsed ? link.label : undefined}
                      className={({ isActive }) =>
                        `group relative flex items-center rounded-xl text-sm font-medium transition-all duration-150 ${
                          collapsed
                            ? "md:justify-center md:px-0 md:py-3"
                            : "gap-3 px-3 py-2.5"
                        } ${
                          isActive
                            ? "bg-indigo-50 text-indigo-700 font-semibold dark:bg-indigo-950/60 dark:text-indigo-400 shadow-xs"
                            : "text-slate-600 hover:bg-slate-100/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-200"
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0 transition-transform group-hover:scale-105" />
                      <span className={collapsed ? "hidden" : "truncate"}>{link.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </aside>
    </>
  );
}
