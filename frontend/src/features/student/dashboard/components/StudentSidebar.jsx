import React from "react";
import { NavLink } from "react-router-dom";

export default function StudentSidebar({ isOpen, onClose, collapsed = false, onToggleCollapse }) {
  const navGroups = [
    {
      title: null,
      links: [{ to: "/student/dashboard", label: "Dashboard", icon: "📊" }],
    },
    {
      title: "LEARN",
      links: [
        { to: "/student/courses", label: "Courses", icon: "📚" },
        { to: "/student/sessions", label: "Live Sessions", icon: "🎥" },
        { to: "/student/assignments", label: "Assignments", icon: "📝" },
        { to: "/student/assessments", label: "Assessments", icon: "✍️" },
        { to: "/student/coding-challenges", label: "Coding Challenges", icon: "💻" },
        { to: "/student/projects", label: "Projects", icon: "🚀" },
      ],
    },
    {
      title: "CAREER",
      links: [
        { to: "/student/performance", label: "Performance", icon: "📈" },
        { to: "/student/placement", label: "Placement", icon: "🎯" },
        { to: "/student/interviews", label: "Interviews", icon: "💼" },
      ],
    },
    {
      title: "ACCOUNT",
      links: [
        { to: "/student/profile", label: "Profile", icon: "👤" },
        { to: "/student/notifications", label: "Notifications", icon: "🔔" },
        { to: "/student/certificates", label: "Certificates", icon: "📜" },
      ],
    },
  ];

  return (
    <>
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-black/40 z-40 md:hidden"
        />
      )}

      <aside
        className={`fixed top-0 md:top-16 left-0 bottom-0 z-40 md:z-20 h-screen md:h-[calc(100vh-4rem)] bg-white border-r border-gray-200 transition-all duration-300 ease-in-out flex flex-col ${
          isOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        } ${
          collapsed ? "md:w-[76px]" : "md:w-64"
        } w-64`}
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
            className="hidden md:inline-flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-800 hover:text-gray-900 dark:hover:text-white transition"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <span className="text-base leading-none">{collapsed ? "→" : "←"}</span>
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
                  <p className="px-3 pb-1 text-[11px] font-bold tracking-wider text-gray-400 uppercase">
                    {group.title}
                  </p>
                )}

                {group.links.map((link) => (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    onClick={onClose}
                    title={collapsed ? link.label : undefined}
                    className={({ isActive }) =>
                      `group relative flex items-center rounded-lg text-sm font-medium transition ${
                        collapsed
                          ? "md:justify-center md:px-0 md:py-3"
                          : "gap-3 px-3 py-2"
                      } ${
                        isActive
                          ? "bg-blue-50 text-blue-700 font-semibold dark:bg-indigo-950/60 dark:text-indigo-300"
                          : "text-gray-600 hover:bg-gray-50 hover:text-gray-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-200"
                      }`
                    }
                  >
                    <span className="shrink-0 text-base">{link.icon}</span>
                    <span className={collapsed ? "hidden" : ""}>{link.label}</span>
                  </NavLink>
                ))}
              </div>
            ))}
          </div>
        </div>
      </aside>
    </>
  );
}
