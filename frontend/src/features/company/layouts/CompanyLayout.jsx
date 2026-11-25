import React, { useState, useEffect } from "react";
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

  // Lock page scroll while the mobile drawer is open
  useEffect(() => {
    if (!openSidebar) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [openSidebar]);

  // Close the drawer automatically when the screen grows to tablet/desktop
  useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 768px)");

    const handleChange = (event) => {
      if (event.matches) setOpenSidebar(false);
    };

    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  return (
    <div
      className={`company-shell min-h-screen w-full min-w-0 overflow-x-clip transition-colors duration-300 ${
        darkMode
          ? "bg-[#0b0f19] text-white"
          : "bg-slate-100 text-slate-900"
      }`}
    >
       <style>{`
        @media (max-width: 767px) {
          .company-shell .company-content { zoom: 0.9; }
        }
        @media (max-width: 360px) {
          .company-shell .company-content { zoom: 0.85; }
        }
        /* landscape / kam height wali screen (jaise 922x412) */
        @media (max-height: 520px) {
          .company-shell .company-content { zoom: 0.75; }
        }
      `}</style>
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

        {/* MOBILE SIDEBAR OVERLAY (above navbar, below drawer) */}
        {openSidebar && (
          <div
            onClick={() => setOpenSidebar(false)}
            aria-hidden="true"
            className="fixed inset-0 z-[1090] bg-black/40 backdrop-blur-sm md:hidden"
          />
        )}

        {/* MAIN CONTENT
            md  (768-1023px): 88px icon rail
            lg  (1024px+)   : 280px full sidebar */}
        <div
          className="
            company-main
            flex flex-col
            flex-1
            min-w-0
            min-h-screen
            ml-0
            md:ml-[88px]
            lg:ml-[280px]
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