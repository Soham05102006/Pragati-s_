import {
  RiDashboardFill,
  RiBuilding2Fill,
  RiGraduationCapFill,
  RiTeamFill,
  RiUserStarFill,
  RiFileList3Fill,
  RiBook2Fill,
  RiRocket2Fill,
  RiNotification3Fill,
  RiAuctionFill,
  RiCloseLine,
} from "react-icons/ri";

import { NavLink } from "react-router-dom";
import logo from "../../../assets/logo.png";

function AdminSidebar({
  openSidebar,
  setOpenSidebar,
  darkMode,
}) {
  const menuSections = [
    {
      heading: "Overview",
      items: [
        {
          title: "Dashboard",
          path: "/admin",
          icon: <RiDashboardFill />,
          color: "bg-[#19c79a]",
        },
      ],
    },

    {
      heading: "Management",
      items: [
        {
          title: "Companies",
          path: "/admin/companies",
          icon: <RiBuilding2Fill />,
          color: "bg-[#ff6b35]",
        },
        {
          title: "Colleges",
          path: "/admin/colleges",
          icon: <RiGraduationCapFill />,
          color: "bg-[#f4a300]",
        },
        {
          title: "Students",
          path: "/admin/students",
          icon: <RiTeamFill />,
          color: "bg-[#8b5cf6]",
        },
        {
          title: "Mentors",
          path: "/admin/mentors",
          icon: <RiUserStarFill />,
          color: "bg-[#0284c7]",
        },
      ],
    },

    {
      heading: "Academics",
      items: [
        {
          title: "Assessments",
          path: "/admin/assessments",
          icon: <RiFileList3Fill />,
          color: "bg-[#0f2857]",
        },
        {
          title: "Training (LMS)",
          path: "/admin/training",
          icon: <RiBook2Fill />,
          color: "bg-[#06b6d4]",
        },
      ],
    },

    {
      heading: "Recruitment",
      items: [
        {
          title: "Drives",
          path: "/admin/drives",
          icon: <RiRocket2Fill />,
          color: "bg-[#ff4d4f]",
        },
      ],
    },

    {
      heading: "Communications",
      items: [
        {
          title: "Notifications",
          path: "/admin/notification",
          icon: <RiNotification3Fill />,
          color: "bg-[#ec4899]",
        },
        {
          title: "Disputes",
          path: "/admin/disputes",
          icon: <RiAuctionFill />,
          color: "bg-[#6366f1]",
        },
      ],
    },
  ];

  return (
    <aside
      className={`
        fixed top-0 left-0 z-50
        h-screen w-[270px]
        overflow-y-auto
        border-r transition-all duration-300
        ${
          darkMode
            ? "bg-[#111827] border-gray-800 text-white"
            : "bg-white border-gray-200 text-gray-800"
        }
        ${openSidebar ? "translate-x-0" : "-translate-x-full"}
        md:translate-x-0
      `}
    >
      {/* Mobile Close */}
      <button
        onClick={() => setOpenSidebar(false)}
        className={`
          md:hidden absolute top-5 right-5 text-2xl transition-colors
          ${darkMode ? "text-gray-400 hover:text-white" : "text-gray-500 hover:text-gray-800"}
        `}
      >
        <RiCloseLine />
      </button>

      {/* Logo */}
      <div className={`flex items-center gap-3 px-6 pt-5 pb-6 border-b ${
        darkMode ? "border-gray-800" : "border-gray-100"
      }`}>
        <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center font-extrabold text-white text-lg shadow-sm">
          P
        </div>
        <div>
          <h1 className={`font-bold text-base leading-tight ${darkMode ? "text-white" : "text-slate-900"}`}>
            Pragati Admin
          </h1>
          <p className={`text-xs ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
            Management Console
          </p>
        </div>
      </div>

      {/* Menu */}
      <div className="px-3 pt-5 pb-10">
        {menuSections.map((section, sectionIndex) => (
          <div key={sectionIndex} className="mb-6">
            {/* Heading */}
            <h2
              className={`
                text-[12px]
                uppercase
                font-bold
                tracking-wider
                mb-2
                px-3
                ${darkMode ? "text-gray-400" : "text-gray-500"}
              `}
            >
              {section.heading}
            </h2>

            {/* Items */}
            <div className="flex flex-col gap-1">
              {section.items.map((item, index) => (
                <NavLink
                  key={index}
                  to={item.path}
                  end={item.title === "Dashboard"}
                  onClick={() => setOpenSidebar(false)}
                  className={({ isActive }) => `
                    flex items-center justify-between
                    px-4 py-2.5
                    rounded-xl
                    transition-all duration-200
                    ${
                      isActive
                        ? darkMode
                          ? "bg-emerald-500/20 text-emerald-400 font-semibold shadow-sm"
                          : "bg-emerald-50 text-emerald-700 font-semibold shadow-sm"
                        : darkMode
                        ? "text-gray-300 hover:bg-gray-800/70 hover:text-white font-medium"
                        : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 font-medium"
                    }
                  `}
                >
                  {({ isActive }) => (
                    <>
                      <div className="flex items-center gap-3.5">
                        {/* Icon */}
                        <div
                          className={`
                            h-8 w-8
                            rounded-lg
                            flex items-center justify-center
                            text-white text-[16px]
                            shadow-sm
                            ${item.color}
                          `}
                        >
                          {item.icon}
                        </div>

                        {/* Title */}
                        <span className="text-[14px]">
                          {item.title}
                        </span>
                      </div>

                      {/* Badge */}
                      {item.badge && (
                        <div
                          className="
                            min-w-[22px]
                            h-5
                            px-1.5
                            rounded-full
                            bg-[#ff6b35]
                            text-white
                            text-[11px]
                            font-semibold
                            flex items-center justify-center
                          "
                        >
                          {item.badge}
                        </div>
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
}

export default AdminSidebar;
