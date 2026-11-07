import { useState } from "react";
import Sidebar from "../features/company/sidebar/components/Sidebar";
import Navbar from "../features/company/navbar/components/Navbar";
import "./MainLayout.css";
import { Outlet } from "react-router-dom";

import { useTheme } from "../context/ThemeContext";

const MainLayout = () => {
  const { isDark } = useTheme();
  const [openSidebar, setOpenSidebar] = useState(false);

  return (
    <div
      className={isDark ? "dark bg-[#0b0f19] text-white" : "bg-[#F8FAFC] text-slate-900"}
      style={{ minHeight: "100vh" }}
    >
      <Navbar openSidebar={openSidebar} setOpenSidebar={setOpenSidebar} />

      {/* Mobile sidebar backdrop */}
      {openSidebar && (
        <div
          onClick={() => setOpenSidebar(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.4)",
            zIndex: 45,
          }}
        />
      )}

      <div style={{ display: "flex" }}>
        <Sidebar openSidebar={openSidebar} setOpenSidebar={setOpenSidebar} />

        <main
          className="main-content"
          style={{
            marginTop: "68px",
            padding: "24px",
            flex: 1,
            minHeight: "100vh",
            background: isDark ? "#0b0f19" : "#F8FAFC",
            color: isDark ? "#f8fafc" : "#0f172a",
            boxSizing: "border-box",
            minWidth: 0,
            overflowX: "hidden",
            minWidth: 0,
          }}
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default MainLayout;
