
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
    saveProfile,
  } = useCompanyProfile();

  const [openSidebar, setOpenSidebar] = useState(false);

  const {
    isDark: darkMode,
    toggleTheme: setDarkMode,
  } = useTheme();

  return (
    <div
      className={`company-shell min-h-screen w-full min-w-0 overflow-x-clip transition-colors duration-300 ${darkMode
        ? "bg-[#0b0f19] text-white"
        : "bg-slate-100 text-slate-900"
        }`}
    >
      {/* NAVBAR */}
      <CompanyNavBar
        openSidebar={openSidebar}
        setOpenSidebar={setOpenSidebar}
        darkMode={darkMode}
        setDarkMode={setDarkMode}
        profile={profile}
      />

      {/* SIDEBAR + MAIN CONTENT */}
      <div className="company-body flex w-full min-w-0 min-h-screen">

        {/* SIDEBAR */}
        <CompanySideBar
          openSidebar={openSidebar}
          setOpenSidebar={setOpenSidebar}
          darkMode={darkMode}
        />

        {/* MOBILE SIDEBAR OVERLAY */}
        {openSidebar && (
          <div
            onClick={() => setOpenSidebar(false)}
            className="
              fixed
              inset-0
              z-40
              bg-black/40
              backdrop-blur-sm
              md:hidden
            "
          />
        )}

        {/* MAIN CONTENT */}
        <div
          className="
            company-main
            flex-1
            min-w-0
            min-h-screen
            ml-0
            md:ml-[88px]
            lg:ml-[280px]
            flex
            flex-col
            transition-[margin]
            duration-300
            ease-in-out
          "
        >
          {/* PAGE CONTENT */}
          <main
            className="
    company-content
    flex-1
    min-w-0
    w-full
    box-border
    px-0
    pt-[80px]
    pb-5
    md:pt-[90px]
    md:pb-6
    overflow-x-clip
  "
          >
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

          {/* FOOTER */}
          <div className="w-full min-w-0">
            <CompanyFooter darkMode={darkMode} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default CompanyLayout;
