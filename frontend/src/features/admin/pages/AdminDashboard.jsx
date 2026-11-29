import { Link, useOutletContext } from "react-router-dom";
import { RefreshCw, Database } from "lucide-react";
import useAdminDashboard from "../hooks/useAdminDashboard";

import AdminStatsRow from "../components/AdminStatsRow";
import ActivityTrendsChart from "../components/ActivityTrendsChart";
import ConversionFunnelChart from "../components/ConversionFunnelChart";
import DepartmentDonutChart from "../components/DepartmentDonutChart";
import StakeholderPieChart from "../components/StakeholderPieChart";
import CompanyPerformanceBarChart from "../components/CompanyPerformanceBarChart";
import CollegeParticipationChart from "../components/CollegeParticipationChart";
import CompanyStatsTable from "../components/CompanyStatsTable";
import CollegePerformanceTable from "../components/CollegePerformanceTable";
import ActivityFeed from "../components/ActivityFeed";

const AdminDashboard = () => {
  const { darkMode } = useOutletContext();

  const {
    stats,
    funnel,
    companies,
    colleges,
    activities,
    analytics,
    timeRange,
    setTimeRange,
    loading,
    error,
    refresh,
  } = useAdminDashboard();

  const companyList = Array.isArray(companies) ? companies : [];
  const collegeList = Array.isArray(colleges) ? colleges : [];
  const topCompanies = companyList.slice(0, 5);
  const topColleges = collegeList.slice(0, 5);

  /* =========================
     Loading State
  ========================= */
  if (loading && !stats) {
    return (
      <div
        className={`p-4 sm:p-6 min-h-screen space-y-6 ${
          darkMode ? "bg-[#1E1E1E]" : "bg-gray-50"
        }`}
      >
        <div className="space-y-2">
          <div
            className={`h-8 w-64 rounded-xl animate-pulse ${
              darkMode ? "bg-[#282828]" : "bg-gray-200"
            }`}
          />
          <div
            className={`h-4 w-96 rounded-xl animate-pulse ${
              darkMode ? "bg-[#282828]" : "bg-gray-200"
            }`}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className={`h-32 rounded-2xl animate-pulse ${
                darkMode ? "bg-[#242424]" : "bg-gray-200"
              }`}
            />
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div
            className={`h-80 rounded-2xl lg:col-span-2 animate-pulse ${
              darkMode ? "bg-[#242424]" : "bg-gray-200"
            }`}
          />
          <div
            className={`h-80 rounded-2xl animate-pulse ${
              darkMode ? "bg-[#242424]" : "bg-gray-200"
            }`}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className={`min-h-screen min-w-0 overflow-x-hidden p-4 sm:p-6 space-y-6 ${
        darkMode ? "bg-[#1E1E1E] text-white" : "bg-slate-50 text-gray-900"
      }`}
    >
      {/* ============================================================ */}
      {/* Header & Command Centre Status Bar */}
      {/* ============================================================ */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1
              className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${
                darkMode ? "text-white" : "text-gray-900"
              }`}
            >
              Enterprise Command Centre
            </h1>
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <Database className="w-3 h-3" />
              Live PostgreSQL
            </span>
          </div>

          <p
            className={`text-xs sm:text-sm mt-1 ${
              darkMode ? "text-gray-400" : "text-gray-500"
            }`}
          >
            Real-time analytics across campus drives, candidate progression, and enterprise hiring.
          </p>
        </div>

        {/* Action controls */}
        <div className="flex items-center gap-3">
          <button
            onClick={refresh}
            className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl border transition cursor-pointer ${
              darkMode
                ? "bg-[#242424] border-[#383838] text-gray-300 hover:text-white hover:bg-[#2A2A2A]"
                : "bg-white border-gray-200 text-gray-700 hover:bg-gray-50 shadow-sm"
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-orange-500" : ""}`} />
            Refresh Data
          </button>
        </div>
      </div>

      {/* Error alert if any */}
      {error && (
        <div
          className={`px-4 py-3 rounded-2xl border text-sm ${
            darkMode
              ? "bg-rose-950/30 border-rose-800 text-rose-300"
              : "bg-rose-50 border-rose-200 text-rose-700"
          }`}
        >
          {error}
        </div>
      )}

      {/* ============================================================ */}
      {/* Section 1: Executive Key Metrics */}
      {/* ============================================================ */}
      <AdminStatsRow stats={stats} darkMode={darkMode} />

      {/* ============================================================ */}
      {/* Section 2: Trends & Placement Funnel */}
      {/* ============================================================ */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recruitment & Application Trend Area Chart (2 Cols) */}
        <div className="lg:col-span-2 min-w-0">
          <ActivityTrendsChart
            trends={analytics?.trends || []}
            darkMode={darkMode}
            timeRange={timeRange}
            setTimeRange={setTimeRange}
          />
        </div>

        {/* Candidate Placement Funnel (1 Col) */}
        <div
          className={`min-w-0 rounded-2xl border p-5 sm:p-6 shadow-sm transition-all duration-300 flex flex-col justify-between ${
            darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"
          }`}
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2
                className={`text-base font-bold tracking-tight ${
                  darkMode ? "text-white" : "text-gray-900"
                }`}
              >
                Conversion Funnel
              </h2>
              <p
                className={`text-xs ${
                  darkMode ? "text-gray-400" : "text-gray-500"
                }`}
              >
                Candidate stage progression
              </p>
            </div>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-400 border border-orange-500/20">
              Pipeline Flow
            </span>
          </div>

          <ConversionFunnelChart funnel={funnel} darkMode={darkMode} />
        </div>
      </div>

      {/* ============================================================ */}
      {/* Section 3: Distribution Donut & Pie Charts */}
      {/* ============================================================ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Specialization Donut Chart */}
        <div className="min-w-0">
          <DepartmentDonutChart
            data={analytics?.departmentDistribution || []}
            darkMode={darkMode}
          />
        </div>

        {/* Stakeholder Ecosystem Composition */}
        <div className="min-w-0">
          <StakeholderPieChart
            data={analytics?.stakeholderDistribution || []}
            darkMode={darkMode}
          />
        </div>
      </div>

      {/* ============================================================ */}
      {/* Section 4: Enterprise Performance & Campus Benchmarks */}
      {/* ============================================================ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Company Hiring Performance Bar Chart */}
        <div className="min-w-0">
          <CompanyPerformanceBarChart
            companies={companies}
            darkMode={darkMode}
          />
        </div>

        {/* College Participation & Selection Chart */}
        <div className="min-w-0">
          <CollegeParticipationChart
            colleges={colleges}
            darkMode={darkMode}
          />
        </div>
      </div>

      {/* ============================================================ */}
      {/* Section 5: Detailed Data Tables & Operational Leaderboards */}
      {/* ============================================================ */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Company Hiring Statistics (Top 5 Only + View All Companies) */}
        <div
          className={`min-w-0 overflow-hidden rounded-2xl border p-4 sm:p-5 shadow-sm flex flex-col justify-between ${
            darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2
                className={`text-sm sm:text-base font-bold ${
                  darkMode ? "text-white" : "text-gray-900"
                }`}
              >
                Enterprise Hiring Leaderboard
              </h2>
              <span className="text-xs font-medium text-gray-400 shrink-0">
                Sorted by offers made
              </span>
            </div>

            <CompanyStatsTable companies={topCompanies} darkMode={darkMode} />
          </div>

          <div className="mt-4 pt-3 border-t border-gray-200/70 dark:border-[#383838] flex items-center justify-between text-xs">
            <span className={darkMode ? "text-gray-400" : "text-gray-500"}>
              Showing {topCompanies.length} of {companyList.length}
            </span>
            <Link
              to="/admin/companies"
              className="font-semibold text-orange-500 hover:text-orange-400 transition"
            >
              View All Companies →
            </Link>
          </div>
        </div>

        {/* College Performance Rankings (Top 5 Only + View All Colleges) */}
        <div
          className={`min-w-0 overflow-hidden rounded-2xl border p-4 sm:p-5 shadow-sm flex flex-col justify-between ${
            darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2
                className={`text-sm sm:text-base font-bold ${
                  darkMode ? "text-white" : "text-gray-900"
                }`}
              >
                Institutional Performance Rankings
              </h2>
              <span className="text-xs font-medium text-gray-400 shrink-0">
                Sorted by selection rate
              </span>
            </div>

            <CollegePerformanceTable colleges={topColleges} darkMode={darkMode} />
          </div>

          <div className="mt-4 pt-3 border-t border-gray-200/70 dark:border-[#383838] flex items-center justify-between text-xs">
            <span className={darkMode ? "text-gray-400" : "text-gray-500"}>
              Showing {topColleges.length} of {collegeList.length}
            </span>
            <Link
              to="/admin/colleges"
              className="font-semibold text-orange-500 hover:text-orange-400 transition"
            >
              View All Colleges →
            </Link>
          </div>
        </div>
      </div>

      {/* ============================================================ */}
      {/* Section 6: Audit & Activity Stream */}
      {/* ============================================================ */}
      <div
        className={`min-w-0 overflow-hidden rounded-2xl border p-5 sm:p-6 shadow-sm ${
          darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"
        }`}
      >
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2
              className={`text-base font-bold tracking-tight ${
                darkMode ? "text-white" : "text-gray-900"
              }`}
            >
              Platform Audit & Activity Feed
            </h2>
            <p
              className={`text-xs ${
                darkMode ? "text-gray-400" : "text-gray-500"
              }`}
            >
              Realtime chronological log of administrative and hiring actions
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-orange-500/10 text-orange-400 border border-orange-500/20">
            Audit Stream
          </span>
        </div>

        <ActivityFeed activities={activities} darkMode={darkMode} />
      </div>
    </div>
  );
};

export default AdminDashboard;