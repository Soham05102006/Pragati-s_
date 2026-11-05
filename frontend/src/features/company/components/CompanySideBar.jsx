
import React from "react";
import { NavLink } from "react-router-dom";
import { sidebarItems } from "../sidebar/components/sidebarData";
import { RiCloseLine } from "react-icons/ri";

export default function CompanySideBar({ openSidebar, setOpenSidebar, darkMode }) {
  return (
    <aside
      className={`
        fixed left-0 z-50
        h-screen w-64
        overflow-y-auto overflow-x-hidden
        border-r transition-transform duration-300 ease-in-out
        ${
          darkMode
            ? "bg-[#111827] border-gray-800 text-white"
            : "bg-white border-gray-200 text-gray-800"
        }
        ${openSidebar ? "translate-x-0" : "-translate-x-full"}
        md:translate-x-0
        top-0 md:top-[70px]
        md:h-[calc(100vh-70px)]
      `}
    >
      {/* Mobile Header */}
      <div className={`md:hidden flex items-center justify-between px-4 py-4 border-b ${darkMode ? "border-gray-700" : "border-gray-200"}`}>
        <span className={`text-base font-semibold ${darkMode ? "text-white" : "text-gray-800"}`}>
          Navigation
        </span>
        <button
          onClick={() => setOpenSidebar && setOpenSidebar(false)}
          className={`p-1.5 rounded-lg transition-colors ${
            darkMode ? "text-gray-400 hover:text-white hover:bg-gray-700" : "text-gray-500 hover:text-gray-700 hover:bg-gray-100"
          }`}
          aria-label="Close sidebar"
        >
          <RiCloseLine size={22} />
        </button>
      </div>

      {/* Navigation Links */}
      <div className="px-3 pt-4 pb-8 space-y-1">
        {sidebarItems.map((item, index) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={index}
              to={item.path}
              onClick={() => setOpenSidebar && setOpenSidebar(false)}
              className={({ isActive }) => `
                flex items-center gap-4
                px-4 py-3
                rounded-xl
                transition-all duration-200
                ${
                  isActive
                    ? darkMode
                      ? "bg-blue-600/20 text-blue-400 shadow-sm font-semibold"
                      : "bg-[#e6f0ff] text-[#2563eb] shadow-sm font-semibold"
                    : darkMode
                    ? "text-gray-400 hover:bg-gray-800/70 hover:text-gray-100 font-medium"
                    : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 font-medium"
                }
              `}
            >
              {({ isActive }) => (
                <>
                  <div
                    className="flex items-center justify-center text-lg transition-transform duration-200 flex-shrink-0"
                    style={{ color: isActive ? "inherit" : item.color }}
                  >
                    <Icon size={18} />
                  </div>
                  <span className="text-[15px] font-medium truncate">{item.name}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </aside>
  );
}
