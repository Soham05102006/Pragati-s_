import React, { useState } from "react";
import { Navigate, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { DEMO_ACCOUNTS, createDemoToken } from "../utils/demoAuth";
import { loginApi } from "../features/auth/services/auth.services";

const ROLE_LABELS = {
  student: { label: "Student", icon: "🎓" },
  college: { label: "College", icon: "🏫" },
  company: { label: "Company", icon: "💼" },
  mentor: { label: "Mentor", icon: "🧑‍🏫" },
  admin: { label: "Admin", icon: "🛡️" },
};

const RoleRoute = ({ allowedRoles }) => {
  const { userRole, isAuthenticated, login, logout } = useAuth();
  const [switching, setSwitching] = useState(false);
  const navigate = useNavigate();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(userRole)) {
    const targetRole = allowedRoles[0] || "student";
    const targetInfo = ROLE_LABELS[targetRole] || { label: targetRole, icon: "📁" };
    const currentInfo = ROLE_LABELS[userRole] || { label: userRole, icon: "👤" };

    const handleQuickSwitch = async () => {
      setSwitching(true);
      const targetAccount = DEMO_ACCOUNTS[targetRole];
      try {
        if (targetAccount) {
          const res = await loginApi({ email: targetAccount.email, password: "Pragati123" });
          if (res && res.success && res.token) {
            login(res.role, res.token);
            setSwitching(false);
            return;
          }
        }
      } catch (err) {
        console.warn("API login failed during role switch, using fallback demo token:", err);
      }
      const demoToken = createDemoToken(targetRole);
      login(targetRole, demoToken);
      setSwitching(false);
    };

    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4 font-sans">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl text-center space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800 flex items-center justify-center text-3xl mx-auto shadow-inner">
            🔄
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
              Module Access Notice
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              You are navigating to the <span className="font-bold text-blue-600 dark:text-blue-400">{targetInfo.icon} {targetInfo.label} Module</span>, but your current session is signed in as <span className="font-bold text-slate-800 dark:text-slate-200">{currentInfo.icon} {currentInfo.label}</span>.
            </p>
          </div>

          <div className="space-y-3 pt-2">
            <button
              type="button"
              disabled={switching}
              onClick={handleQuickSwitch}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-[0.99] transition-all shadow-md shadow-blue-500/20 disabled:opacity-60"
            >
              <span>{targetInfo.icon}</span>
              <span>{switching ? "Switching role..." : `Switch to ${targetInfo.label} Module & Continue`}</span>
            </button>

            <button
              type="button"
              onClick={() => navigate(userRole === "admin" ? "/admin" : `/${userRole}/dashboard`)}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 transition-colors"
            >
              Return to my {currentInfo.label} Dashboard
            </button>

            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate("/login");
              }}
              className="w-full py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline transition-colors"
            >
              Sign out & choose different account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <Outlet />;
};

export default RoleRoute;
