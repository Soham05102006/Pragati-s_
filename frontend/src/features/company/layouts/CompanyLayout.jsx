import React, { useState } from "react";
import { Outlet } from "react-router-dom";
import CompanyFooter from "../components/CompanyFooter";
import CompanySideBar from "../components/CompanySideBar";
import CompanyNavBar from "../navbar/components/Navbar";
import { useCompanyProfile } from "../hooks/useCompanyProfile";
import { useTheme } from "../../../context/ThemeContext";

const CompanyLayout = () => {

  const {
    profile,
    loading,
    error,
    saveProfile
  } = useCompanyProfile();

  // Sidebar Toggle
  const [openSidebar, setOpenSidebar] = useState(false);

  // Global Dark Mode
  const { isDark: darkMode, toggleTheme: setDarkMode } = useTheme();

  return (
    <div
      className={`
        company-shell min-h-screen transition-all duration-300
        ${darkMode ? "bg-[#0b0f19] text-white" : "bg-slate-100 text-slate-900"}
      `}
    >

      {/* Navbar */}
      <CompanyNavBar
        openSidebar={openSidebar}
        setOpenSidebar={setOpenSidebar}
        darkMode={darkMode}
        setDarkMode={setDarkMode}
        profile={profile}
      />

      <div className="flex">

        {/* Sidebar */}
        <CompanySideBar
          openSidebar={openSidebar}
          setOpenSidebar={setOpenSidebar}
          darkMode={darkMode}
        />

        {/* Mobile Sidebar Overlay Backdrop */}
        {openSidebar && (
          <div
            onClick={() => setOpenSidebar(false)}
            className="md:hidden fixed inset-0 bg-black/40 backdrop-blur-sm z-40 transition-opacity duration-300"
          />
        )}

        {/* Main Section */}
        <div className="flex-1 md:ml-64 flex flex-col min-h-screen min-w-0">

          {/* Page Content */}
          <main className="flex-1 pt-[70px] p-4 md:p-6 min-w-0 overflow-x-hidden">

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

          {/* Footer */}
          <CompanyFooter darkMode={darkMode} />

        </div>

      </div>

    </div>
  );
};

export default CompanyLayout;