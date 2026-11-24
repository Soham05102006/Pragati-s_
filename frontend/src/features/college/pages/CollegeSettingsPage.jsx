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

  // Notification state
  const [notifications, setNotifications] = useState({
    driveAlerts: true,
    nominationUpdates: true,
    interviewReminders: true,
    weeklyReport: false,
  });

  // Password change state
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
        setPasswords({ currentPassword: "", newPassword: "", confirmPassword: "" });
        toast.success(res.message || "Password changed successfully!");
      } else {
        toast.error((res && res.message) || "Failed to update password");
      }
    } catch (err) {
      toast.error(err.message || "An error occurred while updating password");
    } finally {
      setIsSavingPassword(false);
    }
  };

  return (
    <div className={`p-6 max-w-5xl mx-auto space-y-8 ${darkMode ? "text-white" : "text-gray-800"}`}>
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2.5">
          <Settings className="w-7 h-7 text-[#ff6d34]" />
          College Management Settings
        </h1>
        <p className={`text-sm mt-1 ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
          Manage organization settings, notification preferences, and account security.
        </p>
      </div>

      {/* Grid of Sections */}
      <div className="space-y-6">
        {/* Section 1: College Profile Quick Reference */}
        <div
          className={`rounded-2xl border p-6 transition-all ${
            darkMode ? "bg-[#2D2D2D] border-[#3D3D3D]" : "bg-white border-gray-100 shadow-sm"
          }`}
        >
          <div className="flex items-center justify-between pb-4 border-b border-gray-100 dark:border-[#3D3D3D]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-orange-50 dark:bg-orange-500/10 flex items-center justify-center text-[#ff6d34]">
                <Building className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold">Institution Profile</h2>
                <p className={`text-xs ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
                  Your institutional registration and placement cell contact details
                </p>
              </div>
            </div>
            <Link
              to="/college/profile"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#ff6d34] text-white hover:bg-[#e85d2b] transition-colors"
            >
              View Full Profile
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4 text-xs">
            <div className={`p-3 rounded-lg ${darkMode ? "bg-[#1A1A1A]" : "bg-gray-50"}`}>
              <span className={`block font-medium ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
                Role
              </span>
              <span className="font-bold text-sm">College Administrator</span>
            </div>
            <div className={`p-3 rounded-lg ${darkMode ? "bg-[#1A1A1A]" : "bg-gray-50"}`}>
              <span className={`block font-medium ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
                Status
              </span>
              <span className="font-bold text-sm text-emerald-500 flex items-center gap-1">
                <CheckCircle className="w-4 h-4" /> Active & Verified
              </span>
            </div>
            <div className={`p-3 rounded-lg ${darkMode ? "bg-[#1A1A1A]" : "bg-gray-50"}`}>
              <span className={`block font-medium ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
                Security
              </span>
              <span className="font-bold text-sm text-indigo-500 flex items-center gap-1">
                <Shield className="w-4 h-4" /> Role-Based Isolation
              </span>
            </div>
          </div>
        </div>

        {/* Section 2: Notification Preferences */}
        <div
          className={`rounded-2xl border p-6 transition-all ${
            darkMode ? "bg-[#2D2D2D] border-[#3D3D3D]" : "bg-white border-gray-100 shadow-sm"
          }`}
        >
          <div className="flex items-center gap-3 pb-4 border-b border-gray-100 dark:border-[#3D3D3D]">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/10 flex items-center justify-center text-blue-500">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">Placement Notifications</h2>
              <p className={`text-xs ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
                Control what emails and dashboard alerts you receive
              </p>
            </div>
          </div>

          <div className="divide-y divide-gray-100 dark:divide-[#3D3D3D] mt-3">
            {[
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
            ].map((item) => (
              <div key={item.id} className="py-3.5 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold">{item.title}</h3>
                  <p className={`text-xs ${darkMode ? "text-gray-400" : "text-gray-500"}`}>{item.desc}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleNotification(item.id)}
                  className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    notifications[item.id] ? "bg-[#ff6d34]" : darkMode ? "bg-gray-700" : "bg-gray-200"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                      notifications[item.id] ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Section 3: Password & Security */}
        <div
          className={`rounded-2xl border p-6 transition-all ${
            darkMode ? "bg-[#2D2D2D] border-[#3D3D3D]" : "bg-white border-gray-100 shadow-sm"
          }`}
        >
          <div className="flex items-center gap-3 pb-4 border-b border-gray-100 dark:border-[#3D3D3D]">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 flex items-center justify-center text-emerald-500">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">Security & Password</h2>
              <p className={`text-xs ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
                Update your administrative login password
              </p>
            </div>
          </div>

          <form onSubmit={handlePasswordSubmit} className="mt-5 space-y-4 max-w-lg">
            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${darkMode ? "text-gray-300" : "text-gray-700"}`}>
                Current Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter current password"
                  value={passwords.currentPassword}
                  onChange={(e) => setPasswords((prev) => ({ ...prev, currentPassword: e.target.value }))}
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition-colors ${
                    darkMode
                      ? "bg-[#1A1A1A] border-[#3D3D3D] text-white focus:border-[#ff6d34]"
                      : "bg-white border-gray-300 text-gray-800 focus:border-[#ff6d34]"
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2.5 text-gray-400 hover:text-gray-600"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${darkMode ? "text-gray-300" : "text-gray-700"}`}>
                New Password
              </label>
              <input
                type={showPassword ? "text" : "password"}
                placeholder="At least 8 characters"
                value={passwords.newPassword}
                onChange={(e) => setPasswords((prev) => ({ ...prev, newPassword: e.target.value }))}
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition-colors ${
                  darkMode
                    ? "bg-[#1A1A1A] border-[#3D3D3D] text-white focus:border-[#ff6d34]"
                    : "bg-white border-gray-300 text-gray-800 focus:border-[#ff6d34]"
                }`}
              />
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${darkMode ? "text-gray-300" : "text-gray-700"}`}>
                Confirm New Password
              </label>
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Re-enter new password"
                value={passwords.confirmPassword}
                onChange={(e) => setPasswords((prev) => ({ ...prev, confirmPassword: e.target.value }))}
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition-colors ${
                  darkMode
                    ? "bg-[#1A1A1A] border-[#3D3D3D] text-white focus:border-[#ff6d34]"
                    : "bg-white border-gray-300 text-gray-800 focus:border-[#ff6d34]"
                }`}
              />
            </div>

            <button
              type="submit"
              disabled={isSavingPassword}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-xs text-white bg-[#ff6d34] hover:bg-[#e85d2b] transition-colors ${
                isSavingPassword ? "opacity-70 cursor-not-allowed" : ""
              }`}
            >
              <Save className="w-4 h-4" />
              {isSavingPassword ? "Updating..." : "Update Password"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

