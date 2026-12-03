// import React from "react";
// import { NavLink, useNavigate } from "react-router-dom";
// import {
//   FaHome,
//   FaBuilding,
//   FaSchool,
//   FaUsers,
//   FaUserTie,
//   FaRocket,
//   FaBell,
//   FaClipboardList,
//   FaGraduationCap,
//   FaBalanceScale,
//   FaUser,
//   FaCog,
//   FaSignOutAlt,
// } from "react-icons/fa";
// import { RiCloseLine } from "react-icons/ri";
// import { useAuth } from "../../../context/AuthContext";
// import uptoskillsLogo from "../../../assets/uptoskills-logo.jpg";

// const menuSections = [
//   {
//     heading: "MAIN",
//     items: [
//       {
//         title: "Dashboard",
//         icon: <FaHome />,
//         path: "/admin",
//       },
//     ],
//   },
//   {
//     heading: "INSTITUTIONS & PARTNERS",
//     items: [
//       {
//         title: "Colleges",
//         icon: <FaSchool />,
//         path: "/admin/colleges",
//       },
//       {
//         title: "Companies",
//         icon: <FaBuilding />,
//         path: "/admin/companies",
//       },
//       {
//         title: "Students",
//         icon: <FaUsers />,
//         path: "/admin/students",
//       },
//       {
//         title: "Mentors",
//         icon: <FaUserTie />,
//         path: "/admin/mentors",
//       },
//     ],
//   },
//   {
//     heading: "OPERATIONS & DRIVES",
//     items: [
//       {
//         title: "Drives",
//         icon: <FaRocket />,
//         path: "/admin/drives",
//       },
//       {
//         title: "Assessments",
//         icon: <FaClipboardList />,
//         path: "/admin/assessments",
//       },
//       {
//         title: "Training",
//         icon: <FaGraduationCap />,
//         path: "/admin/training",
//       },
//       {
//         title: "Disputes",
//         icon: <FaBalanceScale />,
//         path: "/admin/disputes",
//       },
//       {
//         title: "Notifications",
//         icon: <FaBell />,
//         path: "/admin/notification",
//       },
//     ],
//   },
// ];

// export default function AdminSidebar({
//   openSidebar,
//   setOpenSidebar,
//   darkMode,
//   profile,
// }) {
//   const navigate = useNavigate();
//   const { logout, user } = useAuth();

//   const adminName = profile?.fullName || user?.name || "Administrator";
//   const initials = adminName
//     .split(" ")
//     .map((n) => n[0])
//     .join("")
//     .toUpperCase()
//     .slice(0, 2);

//   const handleLogout = async (e) => {
//     e.preventDefault();
//     try {
//       if (logout) {
//         await logout();
//       }
//       navigate("/login");
//     } catch (err) {
//       console.error("Logout failed:", err);
//       navigate("/login");
//     }
//   };

//   return (
//     <>
//       {openSidebar && (
//         <div
//           className="fixed inset-0 bg-black/50 z-40 md:hidden backdrop-blur-xs"
//           onClick={() => setOpenSidebar(false)}
//         />
//       )}

//       <aside
//         className={`fixed top-0 left-0 z-50 h-screen w-[270px] border-r transition-transform duration-300 flex flex-col ${
//           darkMode ? "bg-[#242424] border-[#333333]" : "bg-white border-gray-200"
//         } ${openSidebar ? "translate-x-0" : "-translate-x-full md:translate-x-0"}`}
//       >
//         <button
//           onClick={() => setOpenSidebar(false)}
//           className={`md:hidden absolute top-4 right-4 text-xl ${
//             darkMode ? "text-gray-400 hover:text-white" : "text-gray-500 hover:text-gray-900"
//           }`}
//         >
//           <RiCloseLine />
//         </button>

//         {/* Brand / Logo */}
//         <div
//           className={`shrink-0 flex items-center gap-3 px-5 py-3 min-h-16 border-b ${
//             darkMode ? "border-[#333333]" : "border-gray-200"
//           }`}
//         >
//           <div className="w-9 h-9 rounded-xl overflow-hidden flex items-center justify-center shrink-0">
//             <img
//               src={uptoskillsLogo}
//               alt="UptoSkills Logo"
//               className="w-full h-full object-contain"
//             />
//           </div>
//           <div className="min-w-0 flex-1 pr-6 md:pr-0">
//             <h1 className="text-lg font-bold tracking-tight leading-tight whitespace-nowrap">
//               <span className="text-orange-500">Uptoskills</span>{" "}
//               <span className={darkMode ? "text-white" : "text-gray-900"}>Admin</span>
//             </h1>
//           </div>
//         </div>

//         {/* Scrollable Navigation Menu Items */}
//         <div className="flex-1 overflow-y-auto px-3 py-2.5 space-y-3">
//           {menuSections.map((section, sIdx) => (
//             <div key={sIdx}>
//               <h2 className="text-[10px] font-bold uppercase tracking-wider mb-1 px-3 text-gray-400">
//                 {section.heading}
//               </h2>

//               <div className="space-y-1.5">
//                 {section.items.map((item, iIdx) => (
//                   <NavLink
//                     key={iIdx}
//                     to={item.path}
//                     end={item.path === "/admin"}
//                     onClick={() => setOpenSidebar(false)}
//                     className={({ isActive }) => `
//                       flex items-center gap-2.5 px-3 py-2 rounded-xl font-medium text-[13px] leading-tight transition-all duration-200
//                       ${
//                         isActive
//                           ? darkMode
//                             ? "bg-orange-500/15 text-orange-400 font-semibold border-l-4 border-orange-500 rounded-l-none"
//                             : "bg-orange-50 text-orange-600 font-semibold border-l-4 border-orange-500 rounded-l-none shadow-xs"
//                           : darkMode
//                           ? "text-gray-300 hover:bg-[#2D2D2D] hover:text-white"
//                           : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
//                       }
//                     `}
//                   >
//                     <span className="w-4 h-4 flex items-center justify-center text-sm text-orange-500 shrink-0">{item.icon}</span>
//                     <span>{item.title}</span>
//                   </NavLink>
//                 ))}
//               </div>
//             </div>
//           ))}
//         </div>

//         {/* Anchored Bottom-Left Account Section */}
//         <div
//           className={`shrink-0 border-t p-2.5 space-y-1.5 ${
//             darkMode
//               ? "border-[#333333] bg-[#212121]"
//               : "border-gray-200 bg-gray-50/70"
//           }`}
//         >
//           {/* Administrator Profile Card */}
//           <div className="flex items-center gap-3 px-2 py-1.5 rounded-xl">
//             <div className="w-9 h-9 rounded-xl bg-orange-500 text-white flex items-center justify-center font-bold text-xs shadow-sm shadow-orange-500/20 shrink-0">
//               {initials}
//             </div>
//             <div className="min-w-0 flex-1">
//               <p
//                 className={`text-xs font-semibold truncate ${
//                   darkMode ? "text-white" : "text-gray-900"
//                 }`}
//                 title={adminName}
//               >
//                 {adminName}
//               </p>
//               <div className="flex items-center gap-1.5 mt-0.5">
//                 <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
//                 <span className="text-[10px] font-medium text-orange-400 uppercase tracking-wider">
//                   Super Admin
//                 </span>
//               </div>
//             </div>
//           </div>

//           {/* Account Action Buttons */}
//           <div className="grid grid-cols-2 gap-1 pt-1 border-t border-[#333333]/50 dark:border-[#333333]/50 border-gray-200/80">
//             <NavLink
//               to="/admin/profile"
//               onClick={() => setOpenSidebar(false)}
//               className={({ isActive }) => `
//                 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-medium transition cursor-pointer
//                 ${
//                   isActive
//                     ? "bg-orange-500/15 text-orange-400 font-semibold"
//                     : darkMode
//                     ? "text-gray-300 hover:bg-[#2D2D2D] hover:text-white"
//                     : "text-gray-600 hover:bg-gray-200/60 hover:text-gray-900"
//                 }
//               `}
//               title="Administrator Profile"
//             >
//               <FaUser className="text-[11px] text-orange-500" />
//               <span>Profile</span>
//             </NavLink>

//             <NavLink
//               to="/admin/profile#settings"
//               onClick={() => {
//                 setOpenSidebar(false);
//                 if (window.location.pathname === "/admin/profile") {
//                   window.location.hash = "#settings";
//                 }
//               }}
//               className={({ isActive }) => `
//                 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-medium transition cursor-pointer
//                 ${
//                   isActive && window.location.hash === "#settings"
//                     ? "bg-orange-500/15 text-orange-400 font-semibold"
//                     : darkMode
//                     ? "text-gray-300 hover:bg-[#2D2D2D] hover:text-white"
//                     : "text-gray-600 hover:bg-gray-200/60 hover:text-gray-900"
//                 }
//               `}
//               title="Security & Settings"
//             >
//               <FaCog className="text-[11px] text-orange-500" />
//               <span>Settings</span>
//             </NavLink>
//           </div>

//           {/* Logout Action */}
//           <button
//             onClick={handleLogout}
//             className={`w-full flex items-center justify-center gap-2 py-1.5 px-3 rounded-lg text-xs font-medium transition cursor-pointer ${
//               darkMode
//                 ? "text-rose-400 hover:bg-rose-500/10 hover:text-rose-300"
//                 : "text-rose-600 hover:bg-rose-50 hover:text-rose-700"
//             }`}
//           >
//             <FaSignOutAlt className="text-[11px]" />
//             <span>Sign Out</span>
//           </button>
//         </div>
//       </aside>
//     </>
//   );
// }



import React from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  FaHome,
  FaBuilding,
  FaSchool,
  FaUsers,
  FaUserTie,
  FaRocket,
  FaBell,
  FaClipboardList,
  FaGraduationCap,
  FaBalanceScale,
  FaUser,
  FaCog,
  FaSignOutAlt,
} from "react-icons/fa";
import { RiCloseLine } from "react-icons/ri";
import { useAuth } from "../../../context/AuthContext";
import uptoskillsLogo from "../../../assets/uptoskills-logo.jpg";

const menuSections = [
  {
    heading: "MAIN",
    items: [
      {
        title: "Dashboard",
        icon: <FaHome />,
        path: "/admin",
      },
    ],
  },
  {
    heading: "INSTITUTIONS & PARTNERS",
    items: [
      {
        title: "Colleges",
        icon: <FaSchool />,
        path: "/admin/colleges",
      },
      {
        title: "Companies",
        icon: <FaBuilding />,
        path: "/admin/companies",
      },
      {
        title: "Students",
        icon: <FaUsers />,
        path: "/admin/students",
      },
      {
        title: "Mentors",
        icon: <FaUserTie />,
        path: "/admin/mentors",
      },
    ],
  },
  {
    heading: "OPERATIONS & DRIVES",
    items: [
      {
        title: "Drives",
        icon: <FaRocket />,
        path: "/admin/drives",
      },
      {
        title: "Assessments",
        icon: <FaClipboardList />,
        path: "/admin/assessments",
      },
      {
        title: "Training",
        icon: <FaGraduationCap />,
        path: "/admin/training",
      },
      {
        title: "Disputes",
        icon: <FaBalanceScale />,
        path: "/admin/disputes",
      },
      {
        title: "Notifications",
        icon: <FaBell />,
        path: "/admin/notification",
      },
    ],
  },
];

export default function AdminSidebar({
  openSidebar,
  setOpenSidebar,
  darkMode,
  profile,
}) {
  const navigate = useNavigate();
  const { logout, user } = useAuth();

  const adminName = profile?.fullName || user?.name || "Administrator";

  const initials = adminName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const handleLogout = async (e) => {
    e.preventDefault();

    try {
      if (logout) {
        await logout();
      }
      navigate("/login");
    } catch (err) {
      console.error("Logout failed:", err);
      navigate("/login");
    }
  };

  return (
    <>
      {openSidebar && (
        <div
          className="fixed inset-0 bg-black/50 z-40 md:hidden backdrop-blur-xs"
          onClick={() => setOpenSidebar(false)}
        />
      )}

      <aside
        className={`fixed top-0 left-0 z-50 h-screen w-[280px] border-r transition-transform duration-300 flex flex-col ${
          darkMode
            ? "bg-[#242424] border-[#333333]"
            : "bg-white border-gray-200"
        } ${
          openSidebar
            ? "translate-x-0"
            : "-translate-x-full md:translate-x-0"
        }`}
      >
        {/* Mobile Close Button */}
        <button
          onClick={() => setOpenSidebar(false)}
          className={`md:hidden absolute top-4 right-4 text-xl ${
            darkMode
              ? "text-gray-400 hover:text-white"
              : "text-gray-500 hover:text-gray-900"
          }`}
        >
          <RiCloseLine />
        </button>

        {/* Brand / Logo */}
        <div
          className={`shrink-0 flex items-center gap-3 px-5 py-3 min-h-16 border-b ${
            darkMode ? "border-[#333333]" : "border-gray-200"
          }`}
        >
          <div className="w-9 h-9 rounded-xl overflow-hidden flex items-center justify-center shrink-0">
            <img
              src={uptoskillsLogo}
              alt="UptoSkills Logo"
              className="w-full h-full object-contain"
            />
          </div>

          <div className="min-w-0 flex-1 pr-6 md:pr-0">
            <h1 className="text-lg font-bold tracking-tight leading-tight whitespace-nowrap">
              <span className="text-orange-500">Uptoskills</span>{" "}
              <span className={darkMode ? "text-white" : "text-gray-900"}>
                Admin
              </span>
            </h1>
          </div>
        </div>

        {/* Scrollable Navigation Menu */}
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
          {menuSections.map((section, sIdx) => (
            <div key={sIdx}>
              <h2 className="text-[10px] font-bold uppercase tracking-wider mb-2 px-3 text-gray-400">
                {section.heading}
              </h2>

              <div className="space-y-2">
                {section.items.map((item, iIdx) => (
                  <NavLink
                    key={iIdx}
                    to={item.path}
                    end={item.path === "/admin"}
                    onClick={() => setOpenSidebar(false)}
                    className={({ isActive }) => `
                      flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-[13px] leading-tight transition-all duration-200
                      ${
                        isActive
                          ? darkMode
                            ? "bg-orange-500/15 text-orange-400 font-semibold border-l-4 border-orange-500 rounded-l-none"
                            : "bg-orange-50 text-orange-600 font-semibold border-l-4 border-orange-500 rounded-l-none shadow-xs"
                          : darkMode
                          ? "text-gray-300 hover:bg-[#2D2D2D] hover:text-white"
                          : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                      }
                    `}
                  >
                    <span className="w-4 h-4 flex items-center justify-center text-sm text-orange-500 shrink-0">
                      {item.icon}
                    </span>

                    <span>{item.title}</span>
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Bottom Account Section */}
        <div
          className={`shrink-0 border-t p-2.5 space-y-1.5 ${
            darkMode
              ? "border-[#333333] bg-[#212121]"
              : "border-gray-200 bg-gray-50/70"
          }`}
        >
          {/* Administrator Profile */}
          <div className="flex items-center gap-3 px-2 py-1.5 rounded-xl">
            <div className="w-9 h-9 rounded-xl bg-orange-500 text-white flex items-center justify-center font-bold text-xs shadow-sm shadow-orange-500/20 shrink-0">
              {initials}
            </div>

            <div className="min-w-0 flex-1">
              <p
                className={`text-xs font-semibold truncate ${
                  darkMode ? "text-white" : "text-gray-900"
                }`}
                title={adminName}
              >
                {adminName}
              </p>

              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span className="text-[10px] font-medium text-orange-400 uppercase tracking-wider">
                  Super Admin
                </span>
              </div>
            </div>
          </div>

          {/* Profile and Settings */}
          <div className="grid grid-cols-2 gap-1 pt-1 border-t border-gray-200/80 dark:border-[#333333]/50">
            <NavLink
              to="/admin/profile"
              onClick={() => setOpenSidebar(false)}
              className={({ isActive }) => `
                flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-medium transition cursor-pointer
                ${
                  isActive
                    ? "bg-orange-500/15 text-orange-400 font-semibold"
                    : darkMode
                    ? "text-gray-300 hover:bg-[#2D2D2D] hover:text-white"
                    : "text-gray-600 hover:bg-gray-200/60 hover:text-gray-900"
                }
              `}
              title="Administrator Profile"
            >
              <FaUser className="text-[11px] text-orange-500" />
              <span>Profile</span>
            </NavLink>

            <NavLink
              to="/admin/profile#settings"
              onClick={() => {
                setOpenSidebar(false);

                if (window.location.pathname === "/admin/profile") {
                  window.location.hash = "#settings";
                }
              }}
              className={({ isActive }) => `
                flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-medium transition cursor-pointer
                ${
                  isActive && window.location.hash === "#settings"
                    ? "bg-orange-500/15 text-orange-400 font-semibold"
                    : darkMode
                    ? "text-gray-300 hover:bg-[#2D2D2D] hover:text-white"
                    : "text-gray-600 hover:bg-gray-200/60 hover:text-gray-900"
                }
              `}
              title="Security & Settings"
            >
              <FaCog className="text-[11px] text-orange-500" />
              <span>Settings</span>
            </NavLink>
          </div>

          {/* Logout */}
          <button
            onClick={handleLogout}
            className={`w-full flex items-center justify-center gap-2 py-1.5 px-3 rounded-lg text-xs font-medium transition cursor-pointer ${
              darkMode
                ? "text-rose-400 hover:bg-rose-500/10 hover:text-rose-300"
                : "text-rose-600 hover:bg-rose-50 hover:text-rose-700"
            }`}
          >
            <FaSignOutAlt className="text-[11px]" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
