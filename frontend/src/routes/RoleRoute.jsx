import React from "react";
import { Navigate, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const ROLE_LABELS = {
  student: { label: "Student", icon: "🎓" },
  college: { label: "College", icon: "🏫" },
  company: { label: "Company", icon: "💼" },
  mentor: { label: "Mentor", icon: "🧑‍🏫" },
  admin: { label: "Admin", icon: "🛡️" },
};

const RoleRoute = ({ allowedRoles }) => {
  const { userRole, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(userRole)) {
    const targetRole = allowedRoles[0] || "student";
    const targetInfo = ROLE_LABELS[targetRole] || { label: targetRole, icon: "📁" };
    const currentInfo = ROLE_LABELS[userRole] || { label: userRole, icon: "👤" };

    const handleSwitchAccount = async () => {
      await logout();
      navigate(targetRole === "student" ? "/student/login" : "/login");
    };

    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4 font-sans">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl text-center space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800 flex items-center justify-center text-3xl mx-auto shadow-inner">
            🔒
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
              Module Access Restricted
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              This area belongs to the <span className="font-bold text-blue-600 dark:text-blue-400">{targetInfo.icon} {targetInfo.label} Module</span>, but your current session is signed in as <span className="font-bold text-slate-800 dark:text-slate-200">{currentInfo.icon} {currentInfo.label}</span>. Sign in with an authorized account to continue.
            </p>
          </div>

          <div className="space-y-3 pt-2">
            <button
              type="button"
              onClick={() => navigate(userRole === "admin" ? "/admin" : `/${userRole}/dashboard`)}
              className="w-full py-3 px-4 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-[0.99] transition-all shadow-md shadow-blue-500/20"
            >
              Return to my {currentInfo.label} Dashboard
            </button>

            <button
              type="button"
              onClick={handleSwitchAccount}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/30 dark:hover:bg-rose-950/50 transition-colors"
            >
              Sign out & sign in as {targetInfo.label}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <Outlet />;
};

export default RoleRoute;
