import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { DEMO_ACCOUNTS, createDemoToken } from "../../utils/demoAuth";
import { loginApi } from "../../features/auth/services/auth.services";

const ROLES = [
  { id: "student", label: "Student", icon: "🎓", desc: "Learning, Assignments & Assessments" },
  { id: "college", label: "College", icon: "🏫", desc: "Placements, Departments & Analytics" },
  { id: "company", label: "Company", icon: "💼", desc: "Drives, Candidates & Job Postings" },
  { id: "mentor", label: "Mentor", icon: "🧑‍🏫", desc: "Mentees, Sessions & Reviews" },
  { id: "admin", label: "Admin", icon: "🛡️", desc: "Master Platform Administration" },
];

export default function RoleSwitcher() {
  const [isOpen, setIsOpen] = useState(false);
  const [switchingTo, setSwitchingTo] = useState(null);
  const { userRole, login } = useAuth();
  const { isDark } = useTheme();
  const navigate = useNavigate();

  const currentRole = ROLES.find((r) => r.id === userRole) || {
    id: userRole || "switch",
    label: userRole ? userRole.charAt(0).toUpperCase() + userRole.slice(1) : "Switch Role",
    icon: "🔄",
  };

  const handleSwitchRole = async (targetRoleId) => {
    if (targetRoleId === userRole) {
      setIsOpen(false);
      return;
    }

    setSwitchingTo(targetRoleId);
    const targetAccount = DEMO_ACCOUNTS[targetRoleId];

    try {
      if (targetAccount) {
        const result = await loginApi({
          email: targetAccount.email,
          password: "Pragati123",
        });

        if (result && result.success && result.token) {
          login(result.role, result.token);
          setIsOpen(false);
          setSwitchingTo(null);
          navigate(targetAccount.path, { replace: true });
          return;
        }
      }
    } catch (err) {
      console.warn("API login failed during role switch, using fallback demo token:", err);
    }

    // Resilient fallback: create valid client demo token for target role
    const demoToken = createDemoToken(targetRoleId);
    login(targetRoleId, demoToken);
    setIsOpen(false);
    setSwitchingTo(null);
    navigate(targetAccount?.path || `/${targetRoleId}/dashboard`, { replace: true });
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all duration-200 border shadow-sm ${
          isDark
            ? "bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700"
            : "bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200 text-blue-800 hover:bg-blue-100"
        }`}
        title="Switch Platform Module"
      >
        <span>{currentRole.icon}</span>
        <span className="hidden sm:inline font-semibold">{currentRole.label} Module</span>
        <span className="text-[10px] text-slate-400">▾</span>
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div
            className={`absolute right-0 mt-2 w-72 rounded-2xl p-2 shadow-2xl border z-50 transition-all ${
              isDark
                ? "bg-slate-900 border-slate-800 text-white"
                : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800 mb-1">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Switch Module
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Instant 1-click access to all platform roles
              </p>
            </div>

            <div className="space-y-1">
              {ROLES.map((role) => {
                const isActive = role.id === userRole;
                const isTarget = switchingTo === role.id;
                return (
                  <button
                    key={role.id}
                    type="button"
                    disabled={isTarget}
                    onClick={() => handleSwitchRole(role.id)}
                    className={`w-full flex items-center justify-between p-2 rounded-xl text-left transition-all ${
                      isActive
                        ? isDark
                          ? "bg-blue-950/60 border border-blue-800 text-blue-300 font-bold"
                          : "bg-blue-50 border border-blue-200 text-blue-900 font-bold"
                        : isDark
                        ? "hover:bg-slate-800/80 text-slate-300 hover:text-white"
                        : "hover:bg-slate-50 text-slate-700 hover:text-slate-900"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-lg">{role.icon}</span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold flex items-center gap-1.5">
                          <span>{role.label}</span>
                          {isActive && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-blue-600 text-white uppercase font-bold">
                              Current
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400 dark:text-slate-500 truncate">
                          {role.desc}
                        </div>
                      </div>
                    </div>
                    {isTarget && (
                      <span className="text-xs animate-spin text-blue-500">⏳</span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 px-1">
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  navigate("/login?switch=true");
                }}
                className={`w-full text-center py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  isDark
                    ? "text-slate-400 hover:text-white hover:bg-slate-800"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                Go to Full Login Page &rarr;
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
