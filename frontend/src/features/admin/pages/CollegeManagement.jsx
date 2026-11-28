import { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import CollegeTable from "../components/CollegeTable";
import useCollegeManagement from "../hooks/useCollegeManagement";
import CollegeRankingTable from "../components/CollegeRankingsTable";
import NeedsRecruitmentList from "../components/NeedsRecruitmentList";
import { Search, GraduationCap, CheckCircle2, TrendingUp, AlertTriangle, Building2 } from "lucide-react";
import CountUp from "../../../components/common/CountUpNumber";

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50];

export default function CollegeManagement() {
  const { darkMode } = useOutletContext();
  const [activeTab, setActiveTab] = useState("directory");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(5);

  const {
    search,
    setSearch,
    status,
    setStatus,
    filteredColleges,
    needsRecruitment,
    rankings,
    loading,
    fetchColleges,
  } = useCollegeManagement();

  // Tab, filter, ya per-page limit change hone par page 1 par reset karo
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, search, status, itemsPerPage]);

  const totalColleges = filteredColleges.length;

  // Active tab ke hisaab se current list chuno
  const activeList =
    activeTab === "rankings"
      ? rankings
      : activeTab === "recruitment"
      ? needsRecruitment
      : filteredColleges;

  const totalActiveItems = activeList.length;
  const totalPages = Math.max(1, Math.ceil(totalActiveItems / itemsPerPage));

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedItems = activeList.slice(startIndex, startIndex + itemsPerPage);
  const showingFrom = totalActiveItems === 0 ? 0 : startIndex + 1;
  const showingTo = Math.min(startIndex + itemsPerPage, totalActiveItems);

  const getPageNumbers = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, idx) => idx + 1);
    }
    const pages = new Set([1, totalPages, currentPage - 1, currentPage, currentPage + 1]);
    const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
    const result = [];
    for (let i = 0; i < sorted.length; i++) {
      if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
        result.push("...");
      }
      result.push(sorted[i]);
    }
    return result;
  };

  // Contextual calculations
  const verifiedColleges = filteredColleges.filter((c) => (c.status || "").toLowerCase() === "approved").length;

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
        <div className={`p-4 rounded-2xl border shadow-sm flex items-center justify-between cursor-pointer transition hover:border-orange-500/40 ${
          darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"
        }`} onClick={() => setActiveTab("directory")}>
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

        <div className={`p-4 rounded-2xl border shadow-sm flex items-center justify-between cursor-pointer transition hover:border-emerald-500/40 ${
          darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"
        }`} onClick={() => setActiveTab("directory")}>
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

        <div className={`p-4 rounded-2xl border shadow-sm flex items-center justify-between cursor-pointer transition hover:border-yellow-500/40 ${
          darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"
        }`} onClick={() => setActiveTab("recruitment")}>
          <div>
            <p className="text-xs uppercase font-bold text-gray-400">Needs Drives</p>
            <h3 className={`text-2xl font-extrabold mt-1 ${needsRecruitment.length > 0 ? "text-yellow-400" : (darkMode ? "text-white" : "text-gray-900")}`}>
              <CountUp end={needsRecruitment.length} duration={1.2} /> Campuses
            </h3>
            <span className="text-[11px] font-semibold text-gray-400 mt-1 inline-block">
              {needsRecruitment.length > 0 ? "Pending placement drive scheduling" : "All colleges have active drives"}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-yellow-500/10 text-yellow-400 border border-yellow-500/20">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* View Switcher Tabs */}
      <div className={`flex border-b text-xs font-semibold ${darkMode ? "border-[#383838]" : "border-gray-200"}`}>
        <button
          onClick={() => setActiveTab("directory")}
          className={`flex items-center gap-2 py-3 px-4 border-b-2 transition cursor-pointer ${
            activeTab === "directory"
              ? "border-orange-500 text-orange-500"
              : "border-transparent text-gray-400 hover:text-gray-300"
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Institutional Directory</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${
            activeTab === "directory"
              ? (darkMode ? "bg-orange-500/20 text-orange-400" : "bg-orange-100 text-orange-700")
              : (darkMode ? "bg-[#282828] text-gray-400" : "bg-gray-100 text-gray-600")
          }`}>
            {totalColleges}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("rankings")}
          className={`flex items-center gap-2 py-3 px-4 border-b-2 transition cursor-pointer ${
            activeTab === "rankings"
              ? "border-orange-500 text-orange-500"
              : "border-transparent text-gray-400 hover:text-gray-300"
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          <span>Performance Rankings</span>
          {rankings.length > 0 && (
            <span className={`px-2 py-0.5 rounded-full text-[10px] ${
              activeTab === "rankings"
                ? (darkMode ? "bg-orange-500/20 text-orange-400" : "bg-orange-100 text-orange-700")
                : (darkMode ? "bg-[#282828] text-gray-400" : "bg-gray-100 text-gray-600")
            }`}>
              {rankings.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab("recruitment")}
          className={`flex items-center gap-2 py-3 px-4 border-b-2 transition cursor-pointer ${
            activeTab === "recruitment"
              ? "border-orange-500 text-orange-500"
              : "border-transparent text-gray-400 hover:text-gray-300"
          }`}
        >
          <AlertTriangle className="w-4 h-4" />
          <span>Needs Recruitment</span>
          {needsRecruitment.length > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] bg-yellow-500/20 text-yellow-400 font-bold">
              {needsRecruitment.length}
            </span>
          )}
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === "directory" && (
        <div className="space-y-6">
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
            colleges={paginatedItems}
            loading={loading}
            refreshColleges={fetchColleges}
          />
        </div>
      )}

      {activeTab === "rankings" && (
        <CollegeRankingTable rankings={paginatedItems} darkMode={darkMode} />
      )}

      {activeTab === "recruitment" && (
        <NeedsRecruitmentList colleges={paginatedItems} darkMode={darkMode} />
      )}

      {/* Common Pagination Controls Across All Tabs */}
      {totalActiveItems > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 text-xs">
          <div className="flex items-center gap-2 flex-wrap text-gray-400">
            <span>Show</span>
            <select
              value={itemsPerPage}
              onChange={(e) => setItemsPerPage(Number(e.target.value))}
              aria-label="Records per page"
              className={`px-2.5 py-1 rounded-lg border font-semibold outline-none cursor-pointer transition ${
                darkMode
                  ? "bg-[#242424] border-[#383838] text-white focus:border-orange-500"
                  : "bg-white border-gray-200 text-gray-800 focus:border-orange-500"
              }`}
            >
              {PAGE_SIZE_OPTIONS.map((size) => (
                <option
                  key={size}
                  value={size}
                  className={darkMode ? "bg-[#242424] text-white" : "bg-white text-gray-900"}
                >
                  {size}
                </option>
              ))}
            </select>
            <span>per page</span>
            <span>•</span>
            <span className={darkMode ? "text-gray-300" : "text-gray-600"}>
              Showing {showingFrom}–{showingTo} of {totalActiveItems}
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              className={`px-2.5 py-1.5 rounded-lg font-medium transition ${
                currentPage === 1
                  ? "opacity-40 cursor-not-allowed text-gray-500"
                  : darkMode
                  ? "text-gray-300 hover:bg-[#2C2C2C] hover:text-white cursor-pointer"
                  : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 cursor-pointer"
              }`}
            >
              &lt; Prev
            </button>

            {getPageNumbers().map((pageNum, idx) =>
              pageNum === "..." ? (
                <span key={`dots-${idx}`} className="px-2 py-1 text-gray-500">
                  ...
                </span>
              ) : (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => setCurrentPage(pageNum)}
                  className={`min-w-[28px] h-7 px-2 rounded-lg font-semibold transition ${
                    currentPage === pageNum
                      ? "bg-orange-500 text-white shadow-sm"
                      : darkMode
                      ? "text-gray-300 hover:bg-[#2C2C2C] hover:text-white cursor-pointer"
                      : "text-gray-700 hover:bg-gray-100 cursor-pointer"
                  }`}
                >
                  {pageNum}
                </button>
              )
            )}

            <button
              type="button"
              onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
              className={`px-2.5 py-1.5 rounded-lg font-medium transition ${
                currentPage === totalPages
                  ? "opacity-40 cursor-not-allowed text-gray-500"
                  : darkMode
                  ? "text-gray-300 hover:bg-[#2C2C2C] hover:text-white cursor-pointer"
                  : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 cursor-pointer"
              }`}
            >
              Next &gt;
            </button>
          </div>
        </div>
      )}
    </div>
  );
}