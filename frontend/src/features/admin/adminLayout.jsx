import React, { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";

import AdminNavbar from "./adminNavbar/AdminNavbar";
import AdminSidebar from "./adminSidebar/AdminSidebar";
import AdminFooter from "./adminFooter/AdminFooter";
import SystemAlertsBanner from "./components/SystemAlertsBanner";
import { useAdminProfile } from "./hooks/useAdminProfile";
import { useTheme } from "../../context/ThemeContext";
import "./admin-theme.css";

const AdminLayout = () => {
  const { profile, loading, error, saveProfile } = useAdminProfile();
  const [openSidebar, setOpenSidebar] = useState(false);
  const { isDark: darkMode, toggleTheme: setDarkMode } = useTheme();

  useEffect(() => {
    const previousTitle = document.title;
    document.title = "Uptoskills Admin";
    return () => {
      document.title = previousTitle;
    };
  }, []);

  return (
    <div
      className={`admin-shell admin-theme min-h-screen transition-colors duration-300 ${
        darkMode ? "bg-[#1E1E1E] text-white" : "bg-slate-50 text-slate-900"
      }`}
    >
      <AdminNavbar
        openSidebar={openSidebar}
        setOpenSidebar={setOpenSidebar}
        darkMode={darkMode}
        setDarkMode={setDarkMode}
        profile={profile}
      />

      <div className="flex">
        <AdminSidebar
          openSidebar={openSidebar}
          setOpenSidebar={setOpenSidebar}
          darkMode={darkMode}
          profile={profile}
        />

        <div className="flex-1 min-w-0 md:ml-[270px] flex flex-col min-h-screen overflow-x-hidden pt-16">
          <SystemAlertsBanner darkMode={darkMode} />
          <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
            <Outlet
              context={{
                profile,
                loading,
                error,
                saveProfile,
                darkMode,
              }}
            />
          </main>

          <AdminFooter darkMode={darkMode} />
        </div>
      </div>
    </div>
  );
};

export default AdminLayout;
