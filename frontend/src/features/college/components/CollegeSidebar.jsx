
import React from "react";
import { NavLink, useNavigate } from "react-router-dom";
import sidebarMenu from "./sidebarMenu";
import {
  X,
  LogOut,
  ChevronRight,
} from "lucide-react";
import { useAuth } from "../../../context/AuthContext";
import toast from "react-hot-toast";

export const SIDEBAR_WIDTH = "270px";

const CollegeSidebar = ({
  openSidebar,
  setOpenSidebar,
  darkMode,
}) => {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    setOpenSidebar(false);
    toast.success("Logged out successfully");
    navigate("/login", { replace: true });
  };

  const theme = darkMode
    ? {
        background: "bg-[#090F1E]/95 border-white/[0.08] text-white",
        header: "border-white/[0.08]",
        muted: "text-slate-500",
        inactive:
          "text-slate-400 hover:text-white hover:bg-white/[0.06]",
        portal: "bg-[#142342]/60 border-blue-400/20",
        footer: "border-white/[0.08]",
        profile: "bg-white/[0.035] border-white/[0.06]",
        portalTitle: "text-blue-400",
        sectionLine: "bg-white/[0.07]",
        logout:
          "text-slate-400 hover:text-red-400 hover:bg-red-500/[0.07]",
      }
    : {
        background: "bg-white/95 border-slate-200 text-slate-800",
        header: "border-slate-200",
        muted: "text-slate-400",
        inactive:
          "text-slate-600 hover:text-[#245BDB] hover:bg-blue-50",
        portal: "bg-[#EFF5FF]/80 border-blue-200",
        footer: "border-slate-200",
        profile: "bg-slate-50/80 border-slate-200",
        portalTitle: "text-blue-600",
        sectionLine: "bg-slate-200",
        logout:
          "text-slate-500 hover:text-red-500 hover:bg-red-500/[0.07]",
      };

  return (
    <>
      {/* Mobile Overlay */}
      <div
        onClick={() => setOpenSidebar(false)}
        className={`
          fixed inset-0 z-40 md:hidden
          bg-[#050B18]/60 backdrop-blur-sm
          transition-opacity duration-300
          ${
            openSidebar
              ? "visible opacity-100"
              : "invisible opacity-0 pointer-events-none"
          }
        `}
      />

      {/* Sidebar */}
      <aside
        style={{ width: SIDEBAR_WIDTH }}
        className={`
          fixed inset-y-0 left-0 z-50
          flex flex-col overflow-hidden
          border-r backdrop-blur-2xl
          shadow-[8px_0_35px_rgba(15,23,42,0.08)]
          transition-transform duration-300 ease-in-out
          ${theme.background}
          ${
            openSidebar
              ? "translate-x-0"
              : "-translate-x-full md:translate-x-0"
          }
        `}
      >
        {/* Background Decoration */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute -top-32 -left-24 h-72 w-72 rounded-full bg-blue-600/[0.07] blur-[100px]" />
          <div className="absolute bottom-20 -right-32 h-64 w-64 rounded-full bg-blue-500/5 blur-[100px]" />
        </div>

        {/* UptoSkills Original Horizontal Logo */}
        <div
          className={`
            relative z-10 h-20 shrink-0
            flex items-center justify-between
            px-4 border-b ${theme.header}
          `}
        >
          <div className="flex items-center min-w-0">
            <img
              src="https://uptoskills.com/logo.png"
              alt="UptoSkills - Let's Make Freshers Employable"
              className="
                w-51.25 h-13.75
                object-contain object-left
                shrink-0
              "
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />
          </div>

          {/* Mobile Close Button */}
          <button
            type="button"
            onClick={() => setOpenSidebar(false)}
            className={`
              md:hidden p-2 rounded-lg transition-colors
              ${
                darkMode
                  ? "text-slate-300 hover:bg-blue-500/10"
                  : "text-slate-600 hover:bg-blue-50"
              }
            `}
            aria-label="Close sidebar"
          >
            <X size={20} />
          </button>
        </div>

        {/* Navigation */}
        <nav
          className="
            relative z-10 flex-1 min-h-0
            overflow-y-auto overflow-x-hidden
            px-3 py-4
          "
          style={{
            scrollbarWidth: "thin",
            scrollbarColor: darkMode
              ? "#334155 transparent"
              : "#CBD5E1 transparent",
          }}
        >
          {sidebarMenu.map((section) => {
            const items = section.items.filter(
              (item) => item.name !== "Logout"
            );

            if (!items.length) return null;

            return (
              <div key={section.title} className="mb-6">
                {/* Section Heading */}
                <div className="flex items-center gap-3 px-3 mb-3">
                  <span
                    className={`
                      text-[10px] font-bold uppercase
                      tracking-[1.6px] ${theme.muted}
                    `}
                  >
                    {section.title}
                  </span>

                  <div className={`h-px flex-1 ${theme.sectionLine}`} />
                </div>

                {/* Navigation Items */}
                <div className="space-y-1">
                  {items.map((item) => {
                    const Icon = item.icon;

                    return (
                      <NavLink
                        key={item.name}
                        to={item.path}
                        onClick={() => setOpenSidebar(false)}
                        className={({ isActive }) => `
                          group relative flex items-center gap-3
                          w-full min-w-0
                          px-3 py-2.5 rounded-xl
                          text-[13px] font-medium
                          transition-all duration-200
                          ${
                            isActive
                              ? "bg-linear-to-r from-[#245BDB] to-[#3678F6] text-white shadow-[0_5px_16px_rgba(37,99,235,0.22)]"
                              : theme.inactive
                          }
                        `}
                      >
                        {({ isActive }) => (
                          <>
                            <div
                              className={`
                                h-8 w-8 shrink-0 rounded-lg
                                flex items-center justify-center
                                transition-colors
                                ${
                                  isActive
                                    ? "bg-white/15"
                                    : darkMode
                                      ? "bg-white/4 group-hover:bg-blue-500/10"
                                      : "bg-slate-100 group-hover:bg-blue-100"
                                }
                              `}
                            >
                              <Icon
                                size={18}
                                strokeWidth={isActive ? 2.2 : 1.8}
                              />
                            </div>

                            <span className="flex-1 truncate">
                              {item.name}
                            </span>

                            <ChevronRight
                              size={15}
                              className={`
                                shrink-0 transition-all
                                ${
                                  isActive
                                    ? "opacity-100 text-white/80"
                                    : "opacity-0 group-hover:opacity-60"
                                }
                              `}
                            />
                          </>
                        )}
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* Bottom Section */}
        <div
          className={`
            relative z-10 shrink-0 p-3
            border-t ${theme.footer}
          `}
        >
          {/* Workspace */}
          <div
            className={`
              flex items-center gap-3
              p-3 mb-2 rounded-xl border
              ${theme.profile}
            `}
          >
            <div
              className="
                h-9 w-9 shrink-0 rounded-full
                flex items-center justify-center
                bg-linear-to-br from-blue-500 to-blue-700
                text-white font-bold text-sm
              "
            >
              C
            </div>

            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold truncate">
                College Portal
              </p>

              <p className={`text-[10px] mt-1 ${theme.muted}`}>
                Management Workspace
              </p>
            </div>

            <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
          </div>

          {/* Logout */}
          <button
            type="button"
            onClick={handleLogout}
            className={`
              group flex items-center gap-3
              w-full px-3 py-2.5
              rounded-xl text-[13px] font-medium
              transition-all duration-200
              ${theme.logout}
            `}
          >
            <div
              className="
                h-8 w-8 rounded-lg
                flex items-center justify-center
                bg-red-500/[0.07]
                group-hover:bg-red-500/15
              "
            >
              <LogOut size={18} />
            </div>

            <span>Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
};

export default CollegeSidebar;
