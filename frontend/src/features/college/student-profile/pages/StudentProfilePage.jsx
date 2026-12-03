import React, { useState } from "react";
import { useParams, useNavigate, useOutletContext } from "react-router-dom";
import { ArrowLeft, User, GraduationCap, Briefcase, Award } from "lucide-react";
import { toast } from "react-hot-toast";

// Hooks
import useStudentProfile from "../hooks/useStudentProfile";
import useAcademicPerformance from "../hooks/useAcademicPerformance";
import usePlacementTracking from "../hooks/usePlacementTracking";

// Components
import StudentProfileCard from "../components/profile/StudentProfileCard";
import StudentBasicInfo from "../components/profile/StudentBasicInfo";
import StudentContactInfo from "../components/profile/StudentContactInfo";
import StudentOverview from "../components/profile/StudentOverview";
import StudentStatistics from "../components/profile/StudentStatistics";

import AcademicPerformance from "../components/academics/AcademicPerformance";

import PlacementStatus from "../components/placement/PlacementStatus";
import AppliedCompanies from "../components/placement/AppliedCompanies";
import InterviewHistory from "../components/placement/InterviewHistory";
import OfferHistory from "../components/placement/OfferHistory";
import PlacementProgress from "../components/placement/PlacementProgress";

import SkillsCard from "../components/skills/SkillsCard";
import Certifications from "../components/skills/Certifications";
import InternshipCard from "../components/skills/InternshipCard";
import ProjectsCard from "../components/skills/ProjectsCard";
import Achievements from "../components/skills/Achievements";
import SkillsChart from "../components/charts/SkillsChart";
import PlacementChart from "../components/charts/PlacementChart";

import LoadingSpinner from "../components/common/LoadingSpinner";
import ErrorState from "../components/common/ErrorState";

import { PROFILE_TABS } from "../constants/studentProfileConstants";

export const StudentProfilePage = () => {
  const { id, studentId: routeStudentId } = useParams();
  const navigate = useNavigate();
  const { darkMode } = useOutletContext();
  const [activeTab, setActiveTab] = useState("overview");

  const studentId = routeStudentId || id;

  // Reset tab to overview whenever student changes
  React.useEffect(() => {
    setActiveTab("overview");
  }, [studentId]);

  // If no student ID provided in URL, redirect to student selection list
  React.useEffect(() => {
    if (!studentId) {
      navigate("/college/student-performance", { replace: true });
    }
  }, [studentId, navigate]);

  // Call Hooks
  const {
    profile,
    loading: profileLoading,
    error: profileError,
    refetch: refetchProfile,
    updateProfileLocal
  } = useStudentProfile(studentId);

  const {
    academics,
    loading: academicsLoading,
    error: academicsError,
    cgpa: calculatedCGPA,
    averageAttendance,
    refetch: refetchAcademics
  } = useAcademicPerformance(studentId);

  const {
    placements,
    loading: placementsLoading,
    error: placementsError,
    refetch: refetchPlacements
  } = usePlacementTracking(studentId);

  // Compute effective profile with CGPA and attendance dynamically derived from semester academic records if available
  const effectiveProfile = React.useMemo(() => {
    if (!profile) return profile;
    return {
      ...profile,
      cgpa: calculatedCGPA && !isNaN(calculatedCGPA) && calculatedCGPA > 0 ? calculatedCGPA : (profile.cgpa ?? 0),
      attendance: averageAttendance && averageAttendance !== "0%" ? averageAttendance : (profile.attendance || "Not recorded"),
    };
  }, [profile, calculatedCGPA, averageAttendance]);

  const isLoading = profileLoading || academicsLoading || placementsLoading;
  const isError = Boolean(profileError);

  const handleRetry = () => {
    refetchProfile();
    refetchAcademics();
    refetchPlacements();
  };

  const handleBack = () => {
    navigate("/college/student-performance");
  };

  const handleAcceptOffer = (offerId, companyName) => {
    updateProfileLocal({ placementStatus: "Placed" });
    toast.success(`Congratulations! You have accepted the job offer from ${companyName}.`);
  };

  const handleRejectOffer = (offerId, companyName) => {
    toast.error(`Declined the offer from ${companyName}.`);
  };

  if (isLoading) {
    return (
      <div className={`p-6 min-h-screen flex items-center justify-center ${darkMode ? 'bg-[#1A1A1A]' : 'bg-gray-50'}`}>
        <LoadingSpinner darkMode={darkMode} />
      </div>
    );
  }

  if (isError) {
    return (
      <div className={`p-6 min-h-screen flex flex-col items-center justify-center gap-4 ${darkMode ? 'bg-[#1A1A1A]' : 'bg-gray-50'}`}>
        <ErrorState
          darkMode={darkMode}
          message={profileError}
          onRetry={handleRetry}
        />
        <button
          onClick={() => navigate("/college/student-performance")}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl border border-gray-300 dark:border-[#3D3D3D] text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-[#2D2D2D] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Students List
        </button>
      </div>
    );
  }

  return (
    <div className={`p-6 min-h-screen flex flex-col gap-4 sm:gap-6 w-full max-w-full min-w-0 transition-colors duration-300 ${darkMode ? 'bg-[#1A1A1A]' : 'bg-gray-50'}`}>
      {/* Back Button & Header */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={handleBack}
          aria-label="Back"
          className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl border shrink-0 flex items-center justify-center shadow-xs cursor-pointer transition-colors ${
            darkMode
              ? 'bg-[#2D2D2D] border-[#3D3D3D] text-gray-400 hover:text-white hover:bg-[#3D3D3D]'
              : 'bg-white border-gray-200 text-gray-500 hover:text-gray-900 hover:bg-slate-50'
          }`}
        >
          <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className={`text-lg sm:text-2xl font-bold truncate ${darkMode ? 'text-white' : 'text-gray-900'}`}>Student Profile Dashboard</h1>
          <p className="text-xs text-gray-400 truncate">Detailed overview of student career, grades, and placements</p>
        </div>
      </div>

      {/* Tab pill-capsule switcher (horizontally scrollable on mobile) */}
      <div className="w-full max-w-full overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className={`flex rounded-xl p-1 gap-1 w-max border min-w-full sm:min-w-0 ${darkMode ? 'bg-[#2D2D2D] border-[#3D3D3D]' : 'bg-gray-100 border-gray-200/40'}`}>
          {PROFILE_TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-all ${
                activeTab === tab.id
                  ? darkMode
                    ? "bg-[#3D3D3D] text-[#ff6d34] shadow-sm font-bold"
                    : "bg-white text-[#ff6d34] shadow-sm font-bold"
                  : darkMode
                    ? "text-gray-400 hover:text-white"
                    : "text-gray-500 hover:text-gray-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Dynamic Tab Contents */}
      <div className="space-y-6 min-w-0 w-full">
        {activeTab === "overview" && (
          <div className="space-y-6">
            {/* Header profile details */}
            <StudentProfileCard student={effectiveProfile} darkMode={darkMode} />

            {/* Overall numeric stats */}
            <StudentStatistics student={effectiveProfile} academics={academics} placements={placements} darkMode={darkMode} />

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Profile details */}
              <div className="lg:col-span-2 min-w-0 space-y-6">
                <StudentOverview student={effectiveProfile} academics={academics} placements={placements} darkMode={darkMode} />
              </div>

              {/* Personal Info & Contacts */}
              <div className="lg:col-span-1 min-w-0 flex flex-col gap-6">
                <StudentBasicInfo student={effectiveProfile} darkMode={darkMode} />
                <StudentContactInfo student={effectiveProfile} darkMode={darkMode} />
              </div>
            </div>
          </div>
        )}

        {activeTab === "academics" && (
          <AcademicPerformance academics={academics} student={effectiveProfile} darkMode={darkMode} />
        )}

        {activeTab === "placement" && (
          <div className="space-y-6">
            <PlacementProgress studentStatus={profile.placementStatus} darkMode={darkMode} />
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left Column: Placement Status & Funnel Chart */}
              <div className="lg:col-span-1 min-w-0 flex flex-col gap-6">
                <PlacementStatus student={profile} placements={placements} darkMode={darkMode} />
                <PlacementChart placements={placements} darkMode={darkMode} />
              </div>

              {/* Right Column: Offers, Applications & Interview Records */}
              <div className="lg:col-span-2 min-w-0 flex flex-col gap-6">
                <OfferHistory
                  placements={placements}
                  student={effectiveProfile}
                  onAcceptOffer={handleAcceptOffer}
                  onRejectOffer={handleRejectOffer}
                  darkMode={darkMode}
                />
                <AppliedCompanies placements={placements} darkMode={darkMode} />
                <InterviewHistory placements={placements} darkMode={darkMode} />
              </div>
            </div>
          </div>
        )}

        {activeTab === "skills" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="min-w-0"><SkillsCard skills={profile?.skills} darkMode={darkMode} /></div>
              <div className="min-w-0"><SkillsChart technicalSkills={profile?.skills?.technical} darkMode={darkMode} /></div>
              <div className="min-w-0"><Certifications certifications={profile?.certifications} darkMode={darkMode} /></div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 min-w-0">
                <ProjectsCard projects={profile?.projects || []} darkMode={darkMode} />
              </div>
              <div className="lg:col-span-1 min-w-0">
                <Achievements achievements={profile?.achievements || []} darkMode={darkMode} />
              </div>
            </div>

            <InternshipCard internships={profile?.internships || []} darkMode={darkMode} />
          </div>
        )}
      </div>
    </div>
  );
};

export default StudentProfilePage;
