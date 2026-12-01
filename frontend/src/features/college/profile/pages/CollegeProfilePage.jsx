
import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import {
  Building2,
  Plus,
  RefreshCw,
  AlertCircle,
} from "lucide-react";

import ProfileBanner from "../components/view-profile/ProfileBanner";
import ProfileDetails from "../components/view-profile/ProfileDetails";
import { getProfile } from "../../services/collegeService";

export default function CollegeProfilePage() {
  const { darkMode = false } = useOutletContext() || {};

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Fetch College Profile
  const fetchProfile = async () => {
    try {
      setLoading(true);
      setError(null);

      const result = await getProfile();

      if (result?.success) {
        setProfile(result.data || null);
      } else {
        setProfile(null);
      }
    } catch (err) {
      console.error("Profile fetching error:", err);

      setError(
        err?.response?.data?.message ||
          "Unable to load your college profile. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  // Theme Colors
  const headingColor = darkMode
    ? "text-white"
    : "text-[#111827]";

  const mutedColor = darkMode
    ? "text-[#929CB0]"
    : "text-[#64748B]";

  const cardBg = darkMode
    ? "bg-[#0B1020] border-[#202B42]"
    : "bg-white border-[#E5EAF3]";

  const pageBg = darkMode
    ? "bg-[#05070D]"
    : "bg-[#F5F7FC]";

  // Page Wrapper
  const pageWrapper = `
    w-full max-w-full min-w-0 box-border
    px-4 sm:px-6 lg:px-8 py-5
    ${pageBg} transition-colors duration-300
  `;

  // Primary Button
  const primaryButton = `
    inline-flex items-center justify-center gap-2
    px-5 py-2.5 rounded-xl
    bg-[#2563EB] hover:bg-[#1D4ED8]
    text-white text-sm font-semibold
    transition-all duration-200
    shadow-lg shadow-blue-600/20
  `;

  // Loading State
  if (loading) {
    return (
      <div className={pageWrapper}>
        <div
          className={`w-full min-w-0 min-h-[350px] flex flex-col items-center justify-center rounded-2xl border ${cardBg}`}
        >
          <div className="relative flex items-center justify-center mb-5">
            <div className="w-14 h-14 rounded-full border-[3px] border-[#2563EB]/20 border-t-[#2563EB] animate-spin" />

            <Building2
              size={21}
              className="absolute text-[#3B82F6]"
            />
          </div>

          <h3 className={`text-base font-semibold ${headingColor}`}>
            Loading College Profile
          </h3>

          <p className={`text-sm mt-2 ${mutedColor}`}>
            Please wait while we fetch your information.
          </p>
        </div>
      </div>
    );
  }

  // Error State
  if (error) {
    return (
      <div className={pageWrapper}>
        <div
          className={`w-full min-w-0 min-h-[350px] flex flex-col items-center justify-center text-center p-5 sm:p-8 rounded-2xl border ${cardBg}`}
        >
          <div className="w-14 h-14 rounded-2xl bg-red-500/10 flex items-center justify-center mb-4">
            <AlertCircle
              size={27}
              className="text-red-500"
            />
          </div>

          <h3 className={`text-lg font-bold ${headingColor}`}>
            Something Went Wrong
          </h3>

          <p className={`text-sm mt-2 max-w-md ${mutedColor}`}>
            {error}
          </p>

          <button
            type="button"
            onClick={fetchProfile}
            className={`${primaryButton} mt-6`}
          >
            <RefreshCw size={16} />
            Try Again
          </button>
        </div>
      </div>
    );
  }

  // Empty State
  if (!profile) {
    return (
      <div className={pageWrapper}>
        <div
          className={`w-full min-w-0 min-h-[380px] flex flex-col items-center justify-center text-center p-5 sm:p-10 rounded-2xl border ${cardBg}`}
        >
          <div className="w-20 h-20 rounded-3xl bg-[#2563EB]/10 border border-[#2563EB]/20 flex items-center justify-center mb-6">
            <Building2
              size={36}
              strokeWidth={1.7}
              className="text-[#3B82F6]"
            />
          </div>

          <h3 className={`text-xl font-bold ${headingColor}`}>
            No College Profile Found
          </h3>

          <p className={`mt-3 max-w-md text-sm leading-6 ${mutedColor}`}>
            Your college profile hasn't been created yet.
            Set up your organization's information to manage
            placement activities, recruitment drives, and
            college details.
          </p>

          <Link
            to="/college/add-profile"
            className={`${primaryButton} mt-7`}
          >
            <Plus size={18} />
            Create College Profile
          </Link>
        </div>
      </div>
    );
  }

  // Main Profile Page
  return (
    <div className={pageWrapper}>

      {/* Page Header */}
      <div className="w-full min-w-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">

        <div className="min-w-0">
          <h1
            className={`text-xl sm:text-2xl font-bold tracking-tight ${headingColor}`}
          >
            College Profile
          </h1>

          {/* Clickable Breadcrumb */}
          <div
            className={`flex items-center text-xs sm:text-sm mt-2 ${mutedColor}`}
          >
            <Link
              to="/college/dashboard"
              className="text-[#3B82F6] hover:text-[#2563EB] hover:underline font-medium transition-colors duration-200"
            >
              Dashboard
            </Link>

            <span className="mx-2 text-[#64748B]">/</span>

            <span className="text-[#3B82F6] font-medium">
              Profile
            </span>
          </div>
        </div>

        {/* Profile Status */}
        <div className="inline-flex items-center gap-2 self-start sm:self-auto px-4 py-2.5 rounded-xl border border-[#2563EB]/20 bg-[#2563EB]/10 shrink-0">
          <span className="w-2 h-2 rounded-full bg-[#3B82F6] animate-pulse" />

          <span className="text-xs font-semibold text-[#3B82F6]">
            Profile Overview
          </span>
        </div>
      </div>

      {/* Profile Content */}
      <div className="w-full min-w-0 space-y-6">

        {/* Profile Banner */}
        <div className="w-full min-w-0 rounded-2xl overflow-hidden">
          <ProfileBanner profile={profile} />
        </div>

        {/* Profile Details */}
        <div
          className={`w-full min-w-0 box-border rounded-2xl border p-4 sm:p-6 lg:p-7 shadow-sm transition-colors duration-300 ${cardBg}`}
        >
          <ProfileDetails profile={profile} />
        </div>

      </div>
    </div>
  );
}
