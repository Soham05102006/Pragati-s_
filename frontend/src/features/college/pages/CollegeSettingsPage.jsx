
import { useState } from "react";
import { useOutletContext, Link } from "react-router-dom";
import {
  Settings,
  Bell,
  Lock,
  Building,
  Shield,
  Save,
  CheckCircle,
  Eye,
  EyeOff,
} from "lucide-react";
import toast from "react-hot-toast";
import { changePassword } from "../services/collegeService";

export default function CollegeSettingsPage() {
  const { darkMode } = useOutletContext() || {};

  const [notifications, setNotifications] = useState({
    driveAlerts: true,
    nominationUpdates: true,
    interviewReminders: true,
    weeklyReport: false,
  });

  const [passwords, setPasswords] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  const handleToggleNotification = (key) => {
    setNotifications((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      toast.success("Preference updated");
      return next;
    });
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();

    if (!passwords.currentPassword) {
      toast.error("Please enter your current password");
      return;
    }

    if (passwords.newPassword.length < 8) {
      toast.error("New password must be at least 8 characters long");
      return;
    }

    if (passwords.newPassword !== passwords.confirmPassword) {
      toast.error("New passwords do not match");
      return;
    }

    if (passwords.currentPassword === passwords.newPassword) {
      toast.error("New password cannot be the same as current password");
      return;
    }

    try {
      setIsSavingPassword(true);

      const res = await changePassword({
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
        confirmPassword: passwords.confirmPassword,
      });

      if (res && res.success) {
        setPasswords({
          currentPassword: "",
          newPassword: "",
          confirmPassword: "",
        });

        toast.success(res.message || "Password changed successfully!");
      } else {
        toast.error(res?.message || "Failed to update password");
      }
    } catch (err) {
      toast.error(
        err.message || "An error occurred while updating password"
      );
    } finally {
      setIsSavingPassword(false);
    }
  };

  const cardStyle = darkMode
    ? "bg-[#080D1B] border-[#1E293B] shadow-[0_4px_25px_rgba(0,0,0,0.25)]"
    : "bg-white border-[#DCE6F7] shadow-sm";

  const mutedText = darkMode ? "text-[#94A3B8]" : "text-gray-500";

  const inputStyle = `w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition-all duration-300 ${
    darkMode
      ? "bg-[#050914] border-[#263653] text-white placeholder:text-gray-600 focus:border-[#2563EB] focus:shadow-[0_0_12px_rgba(37,99,235,0.2)]"
      : "bg-white border-gray-300 text-gray-800 placeholder:text-gray-400 focus:border-[#2563EB] focus:shadow-[0_0_12px_rgba(37,99,235,0.12)]"
  }`;

  const notificationsList = [
    {
      id: "driveAlerts",
      title: "Drive Registration Alerts",
      desc: "Get notified when a new placement drive is posted or updated",
    },
    {
      id: "nominationUpdates",
      title: "Student Nomination & Shortlist Updates",
      desc: "Receive alerts when nominated students are shortlisted or placed",
    },
    {
      id: "interviewReminders",
      title: "Interview Schedule Reminders",
      desc: "Get reminders 24 hours before student interview rounds commence",
    },
    {
      id: "weeklyReport",
      title: "Weekly Analytics Digest",
      desc: "Receive an automated summary of placements, offers, and drive stats every Monday",
    },
  ];

  return (
    <div
      className={`min-h-screen p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-8 ${
        darkMode ? "text-white" : "text-[#111827]"
      }`}
    >
      {/* Header */}
      <div>
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#2563EB]/10 border border-[#2563EB]/30 flex items-center justify-center">
            <Settings className="w-6 h-6 text-[#3B82F6]" />
          </div>

          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              College Management Settings
            </h1>
            <p className={`text-sm mt-1 ${mutedText}`}>
              Manage organization settings, notification preferences, and
              account security.
            </p>
          </div>
        </div>

        <div className="h-0.5 w-24 bg-linear-to-r from-[#2563EB] to-transparent mt-5 rounded-full" />
      </div>

      <div className="space-y-6">
        {/* Section 1: Institution Profile */}
        <section
          className={`rounded-2xl border p-5 sm:p-6 transition-all duration-300 hover:border-[#2563EB]/50 ${cardStyle}`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#64748B]/20">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#2563EB]/10 border border-[#2563EB]/20 flex items-center justify-center">
                <Building className="w-5 h-5 text-[#3B82F6]" />
              </div>

              <div>
                <h2 className="text-base font-bold">
                  Institution Profile
                </h2>
                <p className={`text-xs mt-1 ${mutedText}`}>
                  Your institutional registration and placement cell contact
                  details
                </p>
              </div>
            </div>

            <Link
              to="/college/profile"
              className="inline-flex items-center justify-center px-5 py-2.5 text-xs font-semibold rounded-xl bg-[#2563EB] text-white border border-[#3B82F6] shadow-[0_0_14px_rgba(37,99,235,0.2)] hover:bg-[#1D4ED8] hover:shadow-[0_0_22px_rgba(37,99,235,0.4)] transition-all duration-300"
            >
              View Full Profile
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 mt-5">
            <div
              className={`p-4 rounded-xl border ${
                darkMode
                  ? "bg-[#050914] border-[#1E293B]"
                  : "bg-[#F8FAFC] border-gray-100"
              }`}
            >
              <span className={`block text-xs font-medium ${mutedText}`}>
                Role
              </span>
              <span className="font-bold text-sm mt-1 block">
                College Administrator
              </span>
            </div>

            <div
              className={`p-4 rounded-xl border ${
                darkMode
                  ? "bg-[#050914] border-[#1E293B]"
                  : "bg-[#F8FAFC] border-gray-100"
              }`}
            >
              <span className={`block text-xs font-medium ${mutedText}`}>
                Status
              </span>
              <span className="font-bold text-sm text-emerald-500 flex items-center gap-1.5 mt-1">
                <CheckCircle className="w-4 h-4" />
                Active & Verified
              </span>
            </div>

            <div
              className={`p-4 rounded-xl border ${
                darkMode
                  ? "bg-[#050914] border-[#1E293B]"
                  : "bg-[#F8FAFC] border-gray-100"
              }`}
            >
              <span className={`block text-xs font-medium ${mutedText}`}>
                Security
              </span>
              <span className="font-bold text-sm text-[#3B82F6] flex items-center gap-1.5 mt-1">
                <Shield className="w-4 h-4" />
                Role-Based Isolation
              </span>
            </div>
          </div>
        </section>

        {/* Section 2: Notification Preferences */}
        <section
          className={`rounded-2xl border p-5 sm:p-6 transition-all duration-300 hover:border-[#2563EB]/50 ${cardStyle}`}
        >
          <div className="flex items-center gap-3 pb-5 border-b border-[#64748B]/20">
            <div className="w-11 h-11 rounded-xl bg-[#2563EB]/10 border border-[#2563EB]/20 flex items-center justify-center">
              <Bell className="w-5 h-5 text-[#3B82F6]" />
            </div>

            <div>
              <h2 className="text-base font-bold">
                Placement Notifications
              </h2>
              <p className={`text-xs mt-1 ${mutedText}`}>
                Control what emails and dashboard alerts you receive
              </p>
            </div>
          </div>

          <div className="divide-y divide-[#64748B]/20 mt-2">
            {notificationsList.map((item) => (
              <div
                key={item.id}
                className="py-4 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold">
                    {item.title}
                  </h3>
                  <p className={`text-xs mt-1 ${mutedText}`}>
                    {item.desc}
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={notifications[item.id]}
                  aria-label={item.title}
                  onClick={() => handleToggleNotification(item.id)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 ${
                    notifications[item.id]
                      ? "bg-[#2563EB] shadow-[0_0_12px_rgba(37,99,235,0.45)]"
                      : darkMode
                        ? "bg-[#334155]"
                        : "bg-gray-300"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transform transition-transform duration-300 ${
                      notifications[item.id]
                        ? "translate-x-5"
                        : "translate-x-0"
                    }`}
                  />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Section 3: Password & Security */}
        <section
          className={`rounded-2xl border p-5 sm:p-6 transition-all duration-300 hover:border-[#2563EB]/50 ${cardStyle}`}
        >
          <div className="flex items-center gap-3 pb-5 border-b border-[#64748B]/20">
            <div className="w-11 h-11 rounded-xl bg-[#2563EB]/10 border border-[#2563EB]/20 flex items-center justify-center">
              <Lock className="w-5 h-5 text-[#3B82F6]" />
            </div>

            <div>
              <h2 className="text-base font-bold">
                Security & Password
              </h2>
              <p className={`text-xs mt-1 ${mutedText}`}>
                Update your administrative login password
              </p>
            </div>
          </div>

          <form
            onSubmit={handlePasswordSubmit}
            className="mt-5 space-y-5 max-w-lg"
          >
            {/* Current Password */}
            <div>
              <label
                className={`block text-xs font-semibold mb-2 ${
                  darkMode ? "text-gray-300" : "text-gray-700"
                }`}
              >
                Current Password
              </label>

              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter current password"
                  value={passwords.currentPassword}
                  onChange={(e) =>
                    setPasswords((prev) => ({
                      ...prev,
                      currentPassword: e.target.value,
                    }))
                  }
                  className={inputStyle}
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide passwords" : "Show passwords"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#3B82F6] transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {/* New Password */}
            <div>
              <label
                className={`block text-xs font-semibold mb-2 ${
                  darkMode ? "text-gray-300" : "text-gray-700"
                }`}
              >
                New Password
              </label>

              <input
                type={showPassword ? "text" : "password"}
                placeholder="At least 8 characters"
                value={passwords.newPassword}
                onChange={(e) =>
                  setPasswords((prev) => ({
                    ...prev,
                    newPassword: e.target.value,
                  }))
                }
                className={inputStyle}
              />
            </div>

            {/* Confirm Password */}
            <div>
              <label
                className={`block text-xs font-semibold mb-2 ${
                  darkMode ? "text-gray-300" : "text-gray-700"
                }`}
              >
                Confirm New Password
              </label>

              <input
                type={showPassword ? "text" : "password"}
                placeholder="Re-enter new password"
                value={passwords.confirmPassword}
                onChange={(e) =>
                  setPasswords((prev) => ({
                    ...prev,
                    confirmPassword: e.target.value,
                  }))
                }
                className={inputStyle}
              />
            </div>

            <button
              type="submit"
              disabled={isSavingPassword}
              className={`inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold text-sm text-white bg-[#2563EB] border border-[#3B82F6] shadow-[0_0_15px_rgba(37,99,235,0.25)] hover:bg-[#1D4ED8] hover:shadow-[0_0_25px_rgba(37,99,235,0.45)] active:scale-95 transition-all duration-300 ${
                isSavingPassword
                  ? "opacity-60 cursor-not-allowed"
                  : ""
              }`}
            >
              <Save className="w-4 h-4" />
              {isSavingPassword ? "Updating..." : "Update Password"}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
