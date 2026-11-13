import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useAdminProfile } from "../hooks/useAdminProfile";
import { Shield, Mail, Phone, Clock, User, CheckCircle, Save } from "lucide-react";

export default function AdminProfile() {
  const { darkMode } = useOutletContext();
  const { profile, loading, error, saveProfile } = useAdminProfile();

  const [formData, setFormData] = useState({
    fullName: profile?.fullName || "Master System Admin",
    email: profile?.email || "admin@pragati.edu",
    phone: profile?.contactInfo?.phone || "+91-9876543210",
    timezone: profile?.contactInfo?.timezone || "Asia/Kolkata",
    bio: profile?.bio || "Chief System Administrator for Pragati Placement Ecosystem.",
  });
  const [saving, setSaving] = useState(false);

  // Sync state if profile loads asynchronously
  React.useEffect(() => {
    if (profile) {
      setFormData({
        fullName: profile.fullName || "Master System Admin",
        email: profile.email || "admin@pragati.edu",
        phone: profile.contactInfo?.phone || "+91-9876543210",
        timezone: profile.contactInfo?.timezone || "Asia/Kolkata",
        bio: profile.bio || "Chief System Administrator for Pragati Placement Ecosystem.",
      });
    }
  }, [profile]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    await saveProfile({
      ...profile,
      fullName: formData.fullName,
      email: formData.email,
      bio: formData.bio,
      contactInfo: {
        phone: formData.phone,
        timezone: formData.timezone,
      },
    });
    setSaving(false);
  };

  if (loading) {
    return (
      <div className="animate-pulse space-y-6">
        <div className="h-8 w-60 rounded bg-gray-200 dark:bg-gray-800"></div>
        <div className="h-64 rounded-2xl bg-gray-200 dark:bg-gray-800"></div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Page Header */}
      <div>
        <h1 className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${
          darkMode ? "text-white" : "text-[#2D3436]"
        }`}>
          Admin Profile & Security
        </h1>
        <p className="mt-1 text-xs text-gray-400">
          Manage system identity, administrator credentials, and portal permissions.
        </p>
      </div>

      {/* Main Profile Grid */}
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
            Super Administrator
          </span>

          <p className="mt-4 text-xs text-gray-400 max-w-xs">{formData.bio}</p>

          <div className="w-full mt-6 pt-6 border-t border-gray-200 dark:border-[#383838] space-y-3 text-left text-xs">
            <div className="flex items-center gap-2.5 text-gray-400">
              <Mail className="w-4 h-4 text-orange-500" />
              <span className="truncate">{formData.email}</span>
            </div>
            <div className="flex items-center gap-2.5 text-gray-400">
              <Phone className="w-4 h-4 text-orange-500" />
              <span>{formData.phone}</span>
            </div>
            <div className="flex items-center gap-2.5 text-gray-400">
              <Clock className="w-4 h-4 text-orange-500" />
              <span>{formData.timezone}</span>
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

            <form onSubmit={handleSubmit} className="space-y-4">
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
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className={`w-full text-xs px-3.5 py-2.5 rounded-xl border outline-none transition ${
                      darkMode
                        ? "bg-[#1E1E1E] border-[#383838] text-white focus:border-orange-500"
                        : "bg-gray-50 border-gray-200 text-gray-900 focus:border-orange-500"
                    }`}
                  />
                </div>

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
    </div>
  );
}
