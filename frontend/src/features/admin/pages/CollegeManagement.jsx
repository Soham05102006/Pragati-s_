import { useOutletContext } from "react-router-dom";
import CollegeTable from "../components/CollegeTable";
import useCollegeManagement from "../hooks/useCollegeManagement";
import CollegeRankingTable from "../components/CollegeRankingsTable";
import NeedsRecruitmentList from "../components/NeedsRecruitmentList";
import { Search, GraduationCap, Users, CheckCircle2, TrendingUp } from "lucide-react";
import CountUp from "../../../components/common/CountUpNumber";

export default function CollegeManagement() {
  const { darkMode } = useOutletContext();
  const {
    currentColleges,
    currentPage,
    setCurrentPage,
    totalPages,
    search,
    setSearch,
    status,
    setStatus,
    department,
    setDepartment,
    filteredColleges,
    needsRecruitment,
    rankings,
    loading,
    fetchColleges,
  } = useCollegeManagement();

  // Contextual calculations
  const totalColleges = filteredColleges.length;
  const verifiedColleges = filteredColleges.filter((c) => (c.status || "").toLowerCase() === "approved").length;
  const totalStudents = filteredColleges.reduce((acc, curr) => acc + (parseInt(curr.studentStrength) || 0), 0);

  return (
    <div className={`min-h-screen p-4 sm:p-6 space-y-6 ${darkMode ? "bg-[#1E1E1E] text-white" : "bg-slate-50 text-gray-900"}`}>
      {/* Header */}
      <div>
        <h1 className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${darkMode ? "text-white" : "text-[#2D3436]"}`}>
          College Management
        </h1>
        <p className="mt-1 text-xs text-gray-400">
          Verify academic institutions, monitor campus placement drives, and track partner performance.
        </p>
      </div>

      {/* Contextual Metric Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className={`p-4 rounded-2xl border shadow-sm flex items-center justify-between ${
          darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"
        }`}>
          <div>
            <p className="text-xs uppercase font-bold text-gray-400">Partner Colleges</p>
            <h3 className={`text-2xl font-extrabold mt-1 ${darkMode ? "text-white" : "text-gray-900"}`}>
              <CountUp end={totalColleges} duration={1.2} />
            </h3>
            <span className="text-[11px] font-semibold text-orange-400 mt-1 inline-block">
              Affiliated campus network
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-orange-500/10 text-orange-500 border border-orange-500/20">
            <GraduationCap className="w-5 h-5" />
          </div>
        </div>

        <div className={`p-4 rounded-2xl border shadow-sm flex items-center justify-between ${
          darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"
        }`}>
          <div>
            <p className="text-xs uppercase font-bold text-gray-400">Verified Campuses</p>
            <h3 className="text-2xl font-extrabold mt-1 text-emerald-400">
              <CountUp end={verifiedColleges} duration={1.2} /> / {totalColleges}
            </h3>
            <span className="text-[11px] font-semibold text-emerald-400 mt-1 inline-block">
              ✓ Institutional Accreditation
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className={`p-4 rounded-2xl border shadow-sm flex items-center justify-between ${
          darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"
        }`}>
          <div>
            <p className="text-xs uppercase font-bold text-gray-400">Total Campus Enrollment</p>
            <h3 className={`text-2xl font-extrabold mt-1 ${darkMode ? "text-white" : "text-gray-900"}`}>
              <CountUp end={totalStudents} duration={1.2} separator="," /> Students
            </h3>
            <span className="text-[11px] font-semibold text-gray-400 mt-1 inline-block">
              Institutional capacity across partner colleges
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-orange-500/10 text-orange-500 border border-orange-500/20">
            <Users className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filter / Search Bar */}
      <div
        className={`p-4 rounded-2xl border shadow-sm flex flex-col md:flex-row gap-3 items-center ${
          darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"
        }`}
      >
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-orange-500" />
          <input
            type="text"
            placeholder="Search colleges by name, email, or location..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`w-full text-xs pl-10 pr-4 py-2.5 rounded-xl border outline-none transition ${
              darkMode
                ? "bg-[#1E1E1E] border-[#383838] text-white placeholder:text-gray-500 focus:border-orange-500"
                : "bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400 focus:border-orange-500"
            }`}
          />
        </div>

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className={`text-xs px-3 py-2.5 rounded-xl border outline-none cursor-pointer w-full md:w-auto ${
            darkMode
              ? "bg-[#1E1E1E] border-[#383838] text-white"
              : "bg-gray-50 border-gray-200 text-gray-800"
          }`}
        >
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      {/* Main Table */}
      <CollegeTable
        colleges={currentColleges}
        loading={loading}
        refreshColleges={fetchColleges}
      />
    </div>
  );
}
