import React, { useState, useEffect } from "react";
import { useOutletContext, useLocation } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import { useAdminProfile } from "../hooks/useAdminProfile";
import { requestAdminEmailChangeOtp } from "../services/adminService";
import toast from "react-hot-toast";
import {
  Shield,
  Mail,
  Phone,
  Clock,
  User,
  CheckCircle,
  Save,
  Settings as SettingsIcon,
  Bell,
  Lock,
  Sliders,
  Globe
} from "lucide-react";

export default function AdminProfile() {
  const { darkMode } = useOutletContext();
  const location = useLocation();
  const { user } = useAuth();
  const authEmail = user?.email || "";
  const { profile, loading, error, saveProfile } = useAdminProfile();

  const [activeTab, setActiveTab] = useState(
    window.location.hash === "#settings" ? "settings" : "profile"
  );

  const [formData, setFormData] = useState({
    fullName: profile?.fullName || "Master System Admin",
    email: profile?.email || authEmail || "",
    phone: profile?.contactInfo?.phone || "+91-9876543210",
    timezone: profile?.contactInfo?.timezone || "Asia/Kolkata",
    bio: profile?.bio || "Chief System Administrator for Uptoskills Admin.",
    department: profile?.department || "Enterprise Administration",
    designation: profile?.designation || "Super Administrator",
  });

  const [settingsData, setSettingsData] = useState({
    emailNotifications: true,
    weeklyDigest: true,
    autoArchive: false,
    twoFactorAuth: false,
    systemAlerts: true,
    itemsPerPage: "20",
    timezone: "Asia/Kolkata",
  });

  const [saving, setSaving] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [emailChangeOtp, setEmailChangeOtp] = useState("");
  const [sendingEmailOtp, setSendingEmailOtp] = useState(false);
  const [emailOtpSent, setEmailOtpSent] = useState(false);

  const isEmailChanging = Boolean(
    profile?.email &&
      formData.email &&
      formData.email.trim().toLowerCase() !== profile.email.trim().toLowerCase()
  );

  // Sync hash changes (e.g. from sidebar navigation #settings)
  useEffect(() => {
    const handleHash = () => {
      if (window.location.hash === "#settings") {
        setActiveTab("settings");
      } else {
        setActiveTab("profile");
      }
    };

    handleHash();
    window.addEventListener("hashchange", handleHash);
    return () => window.removeEventListener("hashchange", handleHash);
  }, [location]);

  // Sync state when profile loads asynchronously from PostgreSQL API
  useEffect(() => {
    if (profile) {
      setFormData({
        fullName: profile.fullName || "Master System Admin",
        email: profile.email || authEmail || "",
        phone: profile.contactInfo?.phone || profile.phone || "",
        timezone: profile.contactInfo?.timezone || profile.settings?.timezone || "Asia/Kolkata",
        bio: profile.bio || "Chief System Administrator for Uptoskills Admin.",
        department: profile.department || "Enterprise Administration",
        designation: profile.designation || "Super Administrator",
      });

      const prefs = profile.preferences || profile.settings || {};
      setSettingsData({
        emailNotifications: prefs.emailNotifications ?? true,
        weeklyDigest: prefs.weeklyDigest ?? true,
        autoArchive: prefs.autoArchive ?? false,
        twoFactorAuth: prefs.twoFactorAuth ?? false,
        systemAlerts: prefs.systemAlerts ?? true,
        itemsPerPage: String(prefs.itemsPerPage ?? "20"),
        timezone: prefs.timezone || profile.contactInfo?.timezone || "Asia/Kolkata",
      });
    }
  }, [profile, authEmail]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    window.location.hash = tab === "settings" ? "#settings" : "#profile";
  };

  const handleSendEmailChangeOtp = async () => {
    if (!currentPassword) {
      toast.error("Please enter your current password first");
      return;
    }
    try {
      setSendingEmailOtp(true);
      await requestAdminEmailChangeOtp({
        newEmail: formData.email.trim().toLowerCase(),
        currentPassword,
      });
      setEmailOtpSent(true);
      toast.success("Verification code sent to your new email");
    } catch (err) {
      toast.error(err?.response?.data?.error || "Failed to send verification code");
    } finally {
      setSendingEmailOtp(false);
    }
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    const saved = await saveProfile({
      ...profile,
      fullName: formData.fullName,
      email: formData.email,
      ...(isEmailChanging ? { currentPassword, emailChangeOtp } : {}),
      phone: formData.phone,
      bio: formData.bio,
      department: formData.department,
      designation: formData.designation,
      contactInfo: {
        phone: formData.phone,
        timezone: formData.timezone,
      },
      preferences: {
        ...(profile?.preferences || {}),
        timezone: formData.timezone,
      },
      settings: {
        ...(profile?.settings || {}),
        timezone: formData.timezone,
      },
    });
    if (saved && isEmailChanging) {
      setCurrentPassword("");
      setEmailChangeOtp("");
      setEmailOtpSent(false);
    }
    setSaving(false);
  };

  const handleSettingsSubmit = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    await saveProfile({
      ...profile,
      preferences: {
        ...(profile?.preferences || {}),
        ...settingsData,
      },
      settings: {
        ...(profile?.settings || {}),
        ...settingsData,
      },
      contactInfo: {
        ...(profile?.contactInfo || {}),
        timezone: settingsData.timezone,
      },
    });
    setSavingSettings(false);
  };

  if (loading) {
    return (
      <div className="animate-pulse space-y-6 max-w-5xl mx-auto">
        <div className="h-8 w-60 rounded bg-gray-200 dark:bg-gray-800"></div>
        <div className="h-64 rounded-2xl bg-gray-200 dark:bg-gray-800"></div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Page Header */}
      <div>
        <h1
          className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${
            darkMode ? "text-white" : "text-[#2D3436]"
          }`}
        >
          Admin Profile & Security
        </h1>
        <p className="mt-1 text-xs text-gray-400">
          Manage system identity, administrator credentials, and portal preferences.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200 dark:border-[#383838] gap-4">
        <button
          onClick={() => handleTabChange("profile")}
          className={`pb-3 text-xs font-bold transition flex items-center gap-2 cursor-pointer border-b-2 ${
            activeTab === "profile"
              ? "border-orange-500 text-orange-500"
              : "border-transparent text-gray-400 hover:text-gray-300"
          }`}
        >
          <User className="w-4 h-4" />
          <span>Profile Details</span>
        </button>

        <button
          onClick={() => handleTabChange("settings")}
          className={`pb-3 text-xs font-bold transition flex items-center gap-2 cursor-pointer border-b-2 ${
            activeTab === "settings"
              ? "border-orange-500 text-orange-500"
              : "border-transparent text-gray-400 hover:text-gray-300"
          }`}
        >
          <SettingsIcon className="w-4 h-4" />
          <span>Portal Settings & Preferences</span>
        </button>
      </div>

      {activeTab === "profile" ? (
        /* Main Profile View */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: ID Card */}
          <div
            className={`p-6 rounded-2xl border flex flex-col items-center text-center ${
              darkMode ? "bg-[#282828] border-[#383838]" : "bg-white border-gray-100 shadow-sm"
            }`}
          >
            <div className="relative">
              <div className="w-24 h-24 rounded-2xl bg-orange-500 text-white flex items-center justify-center font-bold text-3xl shadow-lg shadow-orange-500/20">
                {formData.fullName
                  .split(" ")
                  .map((n) => n[0])
                  .join("")
                  .slice(0, 2)}
              </div>
              <span className="absolute bottom-1 right-1 w-5 h-5 bg-emerald-500 border-2 border-white dark:border-[#282828] rounded-full"></span>
            </div>

            <h2 className={`text-lg font-bold mt-4 ${darkMode ? "text-white" : "text-gray-900"}`}>
              {formData.fullName}
            </h2>
            <span className="mt-1 px-3 py-0.5 rounded-full text-xs font-semibold bg-orange-500/10 text-orange-400 border border-orange-500/20">
              {formData.designation || "Super Administrator"}
            </span>

            <p className="mt-4 text-xs text-gray-400 max-w-xs">{formData.bio}</p>

            <div className="w-full mt-6 pt-6 border-t border-gray-200 dark:border-[#383838] space-y-3 text-left text-xs">
              <div className="flex items-center gap-2.5 text-gray-400">
                <Mail className="w-4 h-4 text-orange-500 shrink-0" />
                <span className="truncate">{formData.email || "Email not configured"}</span>
              </div>
              <div className="flex items-center gap-2.5 text-gray-400">
                <Phone className="w-4 h-4 text-orange-500 shrink-0" />
                <span>{formData.phone || "Not configured"}</span>
              </div>
              <div className="flex items-center gap-2.5 text-gray-400">
                <Clock className="w-4 h-4 text-orange-500 shrink-0" />
                <span>{formData.timezone}</span>
              </div>
              <div className="flex items-center gap-2.5 text-gray-400">
                <Shield className="w-4 h-4 text-orange-500 shrink-0" />
                <span>{formData.department}</span>
              </div>
            </div>
          </div>

          {/* Right Column: Edit Form & System Permissions */}
          <div className="lg:col-span-2 space-y-6">
            {/* Edit Form */}
            <div
              className={`p-6 rounded-2xl border ${
                darkMode ? "bg-[#282828] border-[#383838]" : "bg-white border-gray-100 shadow-sm"
              }`}
            >
              <h3 className={`text-base font-bold mb-4 ${darkMode ? "text-white" : "text-gray-900"}`}>
                General Information
              </h3>

              <form onSubmit={handleProfileSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={formData.fullName}
                      onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                      className={`w-full text-xs px-3.5 py-2.5 rounded-xl border outline-none transition ${
                        darkMode
                          ? "bg-[#1E1E1E] border-[#383838] text-white focus:border-orange-500"
                          : "bg-gray-50 border-gray-200 text-gray-900 focus:border-orange-500"
                      }`}
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                      Email Address
                    </label>
                    <input
                      type="email"
                      value={formData.email}
                      placeholder="Email not configured"
                      onChange={(e) => {
                        setFormData({ ...formData, email: e.target.value });
                        setEmailOtpSent(false);
                        setEmailChangeOtp("");
                      }}
                      className={`w-full text-xs px-3.5 py-2.5 rounded-xl border outline-none transition ${
                        darkMode
                          ? "bg-[#1E1E1E] border-[#383838] text-white focus:border-orange-500"
                          : "bg-gray-50 border-gray-200 text-gray-900 focus:border-orange-500"
                      }`}
                      required
                    />
                  </div>

                  {isEmailChanging && (
                    <div className="sm:col-span-2 p-4 rounded-xl border border-orange-500/30 bg-orange-500/5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className={`text-xs font-bold ${darkMode ? "text-orange-300" : "text-orange-700"}`}>
                          Email Change Verification Required
                        </p>
                        <span className="text-[11px] text-gray-400">
                          Re-authenticate & verify new email ownership
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="password"
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          placeholder="Current Password"
                          required
                          className={`w-full text-xs px-3.5 py-2.5 rounded-xl border outline-none transition ${
                            darkMode
                              ? "bg-[#1E1E1E] border-[#383838] text-white focus:border-orange-500"
                              : "bg-white border-gray-200 text-gray-900 focus:border-orange-500"
                          }`}
                        />
                        <div className="flex gap-2">
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            value={emailChangeOtp}
                            onChange={(e) => setEmailChangeOtp(e.target.value.replace(/\D/g, ""))}
                            placeholder="6-digit OTP"
                            required
                            className={`flex-1 text-xs px-3.5 py-2.5 rounded-xl border outline-none transition ${
                              darkMode
                                ? "bg-[#1E1E1E] border-[#383838] text-white focus:border-orange-500"
                                : "bg-white border-gray-200 text-gray-900 focus:border-orange-500"
                            }`}
                          />
                          <button
                            type="button"
                            onClick={handleSendEmailChangeOtp}
                            disabled={sendingEmailOtp}
                            className="px-3 py-2 rounded-xl text-xs font-semibold bg-orange-500 text-white hover:bg-orange-600 disabled:opacity-50 shrink-0"
                          >
                            {sendingEmailOtp ? "Sending..." : emailOtpSent ? "Resend OTP" : "Send OTP"}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                      Contact Phone
                    </label>
                    <input
                      type="text"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className={`w-full text-xs px-3.5 py-2.5 rounded-xl border outline-none transition ${
                        darkMode
                          ? "bg-[#1E1E1E] border-[#383838] text-white focus:border-orange-500"
                          : "bg-gray-50 border-gray-200 text-gray-900 focus:border-orange-500"
                      }`}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                      Timezone
                    </label>
                    <input
                      type="text"
                      value={formData.timezone}
                      onChange={(e) => setFormData({ ...formData, timezone: e.target.value })}
                      className={`w-full text-xs px-3.5 py-2.5 rounded-xl border outline-none transition ${
                        darkMode
                          ? "bg-[#1E1E1E] border-[#383838] text-white focus:border-orange-500"
                          : "bg-gray-50 border-gray-200 text-gray-900 focus:border-orange-500"
                      }`}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                      Department
                    </label>
                    <input
                      type="text"
                      value={formData.department}
                      onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                      className={`w-full text-xs px-3.5 py-2.5 rounded-xl border outline-none transition ${
                        darkMode
                          ? "bg-[#1E1E1E] border-[#383838] text-white focus:border-orange-500"
                          : "bg-gray-50 border-gray-200 text-gray-900 focus:border-orange-500"
                      }`}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                      Designation
                    </label>
                    <input
                      type="text"
                      value={formData.designation}
                      onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                      className={`w-full text-xs px-3.5 py-2.5 rounded-xl border outline-none transition ${
                        darkMode
                          ? "bg-[#1E1E1E] border-[#383838] text-white focus:border-orange-500"
                          : "bg-gray-50 border-gray-200 text-gray-900 focus:border-orange-500"
                      }`}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                    Bio / Role Summary
                  </label>
                  <textarea
                    rows="3"
                    value={formData.bio}
                    onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                    className={`w-full text-xs px-3.5 py-2 rounded-xl border outline-none transition ${
                      darkMode
                        ? "bg-[#1E1E1E] border-[#383838] text-white focus:border-orange-500"
                        : "bg-gray-50 border-gray-200 text-gray-900 focus:border-orange-500"
                    }`}
                  />
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white font-medium text-xs px-5 py-2.5 rounded-xl shadow-sm hover:shadow transition active:scale-95 disabled:opacity-50 cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    {saving ? "Saving Changes..." : "Save Profile Details"}
                  </button>
                </div>
              </form>
            </div>

            {/* Portal Permissions */}
            <div
              className={`p-6 rounded-2xl border ${
                darkMode ? "bg-[#282828] border-[#383838]" : "bg-white border-gray-100 shadow-sm"
              }`}
            >
              <div className="flex items-center gap-2 mb-4">
                <Shield className="w-5 h-5 text-orange-500" />
                <h3 className={`text-base font-bold ${darkMode ? "text-white" : "text-gray-900"}`}>
                  Enterprise Capabilities & Access
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  "Institutional Verification & Approvals",
                  "Corporate Hiring & Drive Orchestration",
                  "Student Roster & Verification Management",
                  "Mentor Assignments & Slot Monitoring",
                  "Assessment Engine Administration",
                  "Placement Dispute Resolution",
                ].map((perm, index) => (
                  <div
                    key={index}
                    className={`flex items-center gap-2.5 p-3 rounded-xl border text-xs font-medium ${
                      darkMode
                        ? "bg-[#1E1E1E] border-[#333333] text-gray-300"
                        : "bg-gray-50 border-gray-200 text-gray-700"
                    }`}
                  >
                    <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>{perm}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Settings & Preferences View */
        <div className="space-y-6">
          <div
            className={`p-6 rounded-2xl border ${
              darkMode ? "bg-[#282828] border-[#383838]" : "bg-white border-gray-100 shadow-sm"
            }`}
          >
            <div className="flex items-center gap-2 mb-6">
              <Sliders className="w-5 h-5 text-orange-500" />
              <div>
                <h3 className={`text-base font-bold ${darkMode ? "text-white" : "text-gray-900"}`}>
                  Portal Preferences & Notification Rules
                </h3>
                <p className="text-xs text-gray-400">
                  Configure real-time notifications, audit alerts, and default administrative parameters.
                </p>
              </div>
            </div>

            <form onSubmit={handleSettingsSubmit} className="space-y-6">
              <div className="divide-y divide-gray-200 dark:divide-[#333333]">
                {/* Email Notifications */}
                <div className="py-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Bell className="w-5 h-5 text-orange-500" />
                    <div>
                      <p className={`text-xs font-bold ${darkMode ? "text-white" : "text-gray-900"}`}>
                        Dispute & Drive Escalations
                      </p>
                      <p className="text-[11px] text-gray-400">
                        Receive instant notifications when grievances or drives require intervention.

                      </p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settingsData.emailNotifications}
                    onChange={(e) =>
                      setSettingsData({ ...settingsData, emailNotifications: e.target.checked })
                    }
                    className="w-4 h-4 accent-orange-500 cursor-pointer"
                  />
                </div>

                {/* Weekly Digest */}
                <div className="py-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Mail className="w-5 h-5 text-orange-500" />
                    <div>
                      <p className={`text-xs font-bold ${darkMode ? "text-white" : "text-gray-900"}`}>
                        Weekly Placement Analytics Digest
                      </p>
                      <p className="text-[11px] text-gray-400">
                        Receive summary performance statistics for all active institutional drives.

                      </p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settingsData.weeklyDigest}
                    onChange={(e) =>
                      setSettingsData({ ...settingsData, weeklyDigest: e.target.checked })
                    }
                    className="w-4 h-4 accent-orange-500 cursor-pointer"
                  />
                </div>

                {/* Auto Archive */}
                <div className="py-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Sliders className="w-5 h-5 text-orange-500" />
                    <div>
                      <p className={`text-xs font-bold ${darkMode ? "text-white" : "text-gray-900"}`}>
                        Auto-Archive Completed Drives
                      </p>
                      <p className="text-[11px] text-gray-400">
                        Automatically move closed hiring pipelines to archive status after 30 days.

                      </p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settingsData.autoArchive}
                    onChange={(e) =>
                      setSettingsData({ ...settingsData, autoArchive: e.target.checked })
                    }
                    className="w-4 h-4 accent-orange-500 cursor-pointer"
                  />
                </div>

                {/* Two-Factor Authentication */}
                <div className="py-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Lock className="w-5 h-5 text-orange-500" />
                    <div>
                      <p className={`text-xs font-bold ${darkMode ? "text-white" : "text-gray-900"}`}>
                        Enforce Two-Factor Authentication
                      </p>
                      <p className="text-[11px] text-gray-400">
                        Require security passcode verification during administrator sign-in.

                      </p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settingsData.twoFactorAuth}
                    onChange={(e) =>
                      setSettingsData({ ...settingsData, twoFactorAuth: e.target.checked })
                    }
                    className="w-4 h-4 accent-orange-500 cursor-pointer"
                  />
                </div>

                {/* System Alerts */}
                <div className="py-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Shield className="w-5 h-5 text-orange-500" />
                    <div>
                      <p className={`text-xs font-bold ${darkMode ? "text-white" : "text-gray-900"}`}>
                        Portal Diagnostic Alerts
                      </p>
                      <p className="text-[11px] text-gray-400">
                        Display operational banners when server synchronization requires attention.

                      </p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settingsData.systemAlerts}
                    onChange={(e) =>
                      setSettingsData({ ...settingsData, systemAlerts: e.target.checked })
                    }
                    className="w-4 h-4 accent-orange-500 cursor-pointer"
                  />
                </div>
              </div>

              {/* General Portal Defaults */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                    Default Timezone
                  </label>
                  <select
                    value={settingsData.timezone}
                    onChange={(e) =>
                      setSettingsData({ ...settingsData, timezone: e.target.value })
                    }
                    className={`w-full text-xs px-3.5 py-2.5 rounded-xl border outline-none transition ${
                      darkMode
                        ? "bg-[#1E1E1E] border-[#383838] text-white focus:border-orange-500"
                        : "bg-gray-50 border-gray-200 text-gray-900 focus:border-orange-500"
                    }`}
                  >
                    <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                    <option value="UTC">UTC (Coordinated Universal Time)</option>
                    <option value="America/New_York">America/New_York (EST)</option>
                    <option value="Europe/London">Europe/London (GMT)</option>
                    <option value="Asia/Dubai">Asia/Dubai (GST)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                    Table Rows Per Page
                  </label>
                  <select
                    value={settingsData.itemsPerPage}
                    onChange={(e) =>
                      setSettingsData({ ...settingsData, itemsPerPage: e.target.value })
                    }
                    className={`w-full text-xs px-3.5 py-2.5 rounded-xl border outline-none transition ${
                      darkMode
                        ? "bg-[#1E1E1E] border-[#383838] text-white focus:border-orange-500"
                        : "bg-gray-50 border-gray-200 text-gray-900 focus:border-orange-500"
                    }`}
                  >
                    <option value="10">10 entries</option>
                    <option value="20">20 entries</option>
                    <option value="50">50 entries</option>
                    <option value="100">100 entries</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end pt-4 border-t border-gray-200 dark:border-[#333333]">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="inline-flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white font-medium text-xs px-5 py-2.5 rounded-xl shadow-sm hover:shadow transition active:scale-95 disabled:opacity-50 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  {savingSettings ? "Saving Settings..." : "Save Portal Preferences"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
