import React from "react";
import { NavLink } from "react-router-dom";
import { sidebarItems } from "../sidebar/components/sidebarData";
import { RiCloseLine, RiBuilding2Line } from "react-icons/ri";

export default function CompanySideBar({ openSidebar, setOpenSidebar, darkMode }) {
  const closeSidebar = () => setOpenSidebar && setOpenSidebar(false);

  return (
    <aside
      className={`
        company-sidebar
        fixed left-0 top-0
        z-[1100] md:z-50
        h-[100dvh] md:h-[calc(100dvh-70px)]
        w-[280px] max-w-[85vw]
        md:top-[70px] md:w-[88px] md:max-w-none
        lg:w-[280px]
        overflow-y-auto overflow-x-hidden
        transition-transform duration-300 ease-in-out
        ${
          darkMode
            ? "bg-[#0b1220] border-indigo-500/15 text-white"
            : "bg-gradient-to-b from-white via-white to-indigo-50/60 border-indigo-100 text-slate-800"
        }
        ${openSidebar ? "translate-x-0" : "-translate-x-full"}
        md:translate-x-0
      `}
      style={{
        borderRight: darkMode
          ? "1px solid rgba(99,102,241,0.18)"
          : "1px solid rgba(99,102,241,0.15)",
        boxShadow: "none",
        outline: "none",
      }}
    >
      {/* Thin, subtle scrollbar */}
      <style>{`
        .company-sidebar {
          scrollbar-width: thin;
          scrollbar-color: rgba(99, 102, 241, 0.35) transparent;
        }
        .company-sidebar::-webkit-scrollbar {
          width: 4px;
          background: transparent;
        }
        .company-sidebar::-webkit-scrollbar-track {
          background: transparent;
        }
        .company-sidebar::-webkit-scrollbar-thumb {
          background: rgba(99, 102, 241, 0.3);
          border-radius: 999px;
        }
        .company-sidebar::-webkit-scrollbar-thumb:hover {
          background: rgba(99, 102, 241, 0.6);
        }
        .company-sidebar::-webkit-scrollbar-button {
          display: none;
          width: 0;
          height: 0;
        }
      `}</style>

      {/* Mobile header (drawer only) */}
      <div
        className={`md:hidden flex items-center justify-between px-4 py-4 border-b ${
          darkMode ? "border-indigo-500/15" : "border-indigo-100"
        }`}
      >
        <span className={`text-base font-bold ${darkMode ? "text-white" : "text-slate-800"}`}>
          Navigation
        </span>
        <button
          type="button"
          onClick={closeSidebar}
          className={`p-1.5 rounded-lg transition-colors ${
            darkMode
              ? "text-slate-400 hover:text-white hover:bg-slate-800"
              : "text-slate-500 hover:text-slate-800 hover:bg-slate-100"
          }`}
          aria-label="Close sidebar"
        >
          <RiCloseLine size={22} />
        </button>
      </div>

      {/* Brand card */}
      <div className="px-3 pt-4">
        <div
          className="relative overflow-hidden rounded-2xl px-4 py-4 shadow-lg shadow-indigo-600/20 md:max-lg:px-0"
          style={{
            background: darkMode
              ? "linear-gradient(to right, #1e1b4b, #2e2a7a, #3b1d6e)"
              : "linear-gradient(to right, #4f46e5, #6d5df0, #7c3aed)",
            border: darkMode ? "1px solid #312e81" : "none",
          }}
        >
          {/* dotted pattern */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                "radial-gradient(rgba(255,255,255,0.16) 1.5px, transparent 1.5px)",
              backgroundSize: "22px 22px",
              opacity: darkMode ? 0.6 : 1,
            }}
          />

          <div className="relative flex items-center gap-3 md:max-lg:justify-center md:max-lg:gap-0">
            <div
              className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl border border-white/30"
              style={{ background: "rgba(255,255,255,0.15)" }}
            >
              <RiBuilding2Line size={20} style={{ color: "#ffffff" }} />
            </div>

            {/* Text hidden in the tablet icon rail */}
            <div className="min-w-0 md:max-lg:hidden">
              <p className="truncate text-sm font-extrabold" style={{ color: "#ffffff" }}>
                Company Portal
              </p>
              <p className="truncate text-xs" style={{ color: "rgba(255,255,255,0.85)" }}>
                Hiring workspace
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation links */}
      <nav className="px-3 pt-5 pb-8 space-y-1.5">
        {sidebarItems.map((item, index) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={index}
              to={item.path}
              title={item.name}
              onClick={closeSidebar}
              className={({ isActive }) => `
                group relative flex items-center gap-3
                px-3 py-2.5
                rounded-2xl
                transition-all duration-200
                md:max-lg:justify-center md:max-lg:gap-0 md:max-lg:px-0
                ${
                  isActive
                    ? "text-white font-bold shadow-none"
                    : darkMode
                      ? "text-slate-400 hover:text-white hover:bg-slate-800/70 hover:translate-x-1 md:max-lg:hover:translate-x-0 font-medium"
                      : "text-slate-600 hover:text-slate-900 hover:bg-indigo-50 hover:translate-x-1 md:max-lg:hover:translate-x-0 font-medium"
                }
              `}
              style={({ isActive }) =>
                isActive
                  ? {
                      background: darkMode
                        ? "linear-gradient(90deg, #2b2a8a, #3f2a8c)"
                        : "linear-gradient(90deg, #3730a3, #4c2a9e)",
                    }
                  : undefined
              }
            >
              {({ isActive }) => (
                <>
                  {/* icon tile */}
                  <div
                    className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-110"
                    style={
                      isActive
                        ? { background: "rgba(255,255,255,0.14)", color: "#ffffff" }
                        : {
                            background: `color-mix(in srgb, ${item.color || "#6366f1"} 14%, transparent)`,
                            color: item.color || "#6366f1",
                          }
                    }
                  >
                    <Icon size={18} />
                  </div>

                  {/* label (hidden in tablet icon rail) */}
                  <span className="flex-1 truncate text-[15px] md:max-lg:hidden">
                    {item.name}
                  </span>

                  {/* active dot (hidden in tablet icon rail) */}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 flex-shrink-0 rounded-full bg-white/90 md:max-lg:hidden"
                    />
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>
    </aside>
  );
}