import React, { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import DriveTable from "../components/DriveTable";
import DriveCreateModal from "../components/DriveCreateModal";
import useDriveManagement from "../hooks/useDriveManagement";
import { Search, Plus, Rocket, CheckCircle2, Briefcase } from "lucide-react";
import CountUp from "../../../components/common/CountUpNumber";
import { getPreferredItemsPerPage } from "../hooks/useItemsPerPagePreference";

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50];

export default function DriveManagement() {
  const { darkMode } = useOutletContext();
  const [itemsPerPage, setItemsPerPage] = useState(() => getPreferredItemsPerPage());
  const [currentPage, setCurrentPage] = useState(1);

  const {
    search,
    setSearch,
    company,
    setCompany,
    status,
    setStatus,
    stage,
    setStage,
    currentDrives,
    filteredDrives,
    showModal,
    setShowModal,
    addDrive,
    loading,
    actionLoadingId,
    deleteDrive,
    freezeDrive,
    unfreezeDrive,
  } = useDriveManagement();

  // Filter ya per-page limit change hone par page 1 par reset karo
  useEffect(() => {
    setCurrentPage(1);
  }, [search, company, status, stage, itemsPerPage]);

  const allDrives = Array.isArray(filteredDrives)
    ? filteredDrives
    : Array.isArray(currentDrives)
    ? currentDrives
    : [];

  const totalItems = allDrives.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedDrives = allDrives.slice(startIndex, startIndex + itemsPerPage);
  const showingFrom = totalItems === 0 ? 0 : startIndex + 1;
  const showingTo = Math.min(startIndex + itemsPerPage, totalItems);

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

  // Contextual Analytics calculations
  const totalCount = allDrives.length;
  const activeCount = allDrives.filter((d) => (d.status || "").toLowerCase() === "active").length;
  const completedCount = allDrives.filter((d) => (d.status || "").toLowerCase() === "completed").length;
  const activePercent = totalCount > 0 ? Math.round((activeCount / totalCount) * 100) : 0;
  const totalOpenings = allDrives.reduce((acc, curr) => acc + (parseInt(curr.maxOpenings) || 0), 0);

  return (
    <div className={`min-h-screen p-4 sm:p-6 space-y-6 ${darkMode ? "bg-[#1E1E1E] text-white" : "bg-slate-50 text-gray-900"}`}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${
            darkMode ? "text-white" : "text-[#2D3436]"
          }`}>
            Recruitment Drive Management
          </h1>
          <p className="mt-1 text-xs text-gray-400">
            Monitor enterprise hiring pipelines, candidate stages, and active drive statuses.
          </p>
        </div>

        <button
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white font-medium text-xs px-4 py-2.5 rounded-xl shadow-sm hover:shadow transition active:scale-95 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Schedule New Drive
        </button>
      </div>

      {/* Contextual Drive Analytics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Active Drives Metric */}
        <div className={`p-5 rounded-2xl border shadow-sm flex items-center justify-between ${
          darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"
        }`}>
          <div>
            <p className="text-xs uppercase font-bold text-gray-400">Active Pipeline</p>
            <h3 className={`text-2xl sm:text-3xl font-extrabold mt-1 ${darkMode ? "text-white" : "text-gray-900"}`}>
              <CountUp end={activeCount} duration={1.2} /> / {totalCount}
            </h3>
            <div
              className={`w-40 rounded-full h-2 mt-2 overflow-hidden border ${
                darkMode
                  ? "bg-[#1E1E1E] border-[#383838]/50"
                  : "bg-gray-200 border-gray-200"
              }`}
            >
              <div
                className="bg-orange-500 h-full rounded-full transition-all duration-700"
                style={{ width: `${activePercent}%` }}
              />
            </div>
          </div>
          <div className="w-11 h-11 rounded-xl flex items-center justify-center bg-orange-500/10 text-orange-500 border border-orange-500/20">
            <Rocket className="w-5 h-5" />
          </div>
        </div>

        {/* Completed Campaigns Metric */}
        <div className={`p-5 rounded-2xl border shadow-sm flex items-center justify-between ${
          darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"
        }`}>
          <div>
            <p className="text-xs uppercase font-bold text-gray-400">Completed Campaigns</p>
            <h3 className={`text-2xl sm:text-3xl font-extrabold mt-1 ${darkMode ? "text-white" : "text-gray-900"}`}>
              <CountUp end={completedCount} duration={1.2} />
            </h3>
            <span className="text-[11px] font-semibold text-emerald-400 mt-1 inline-block">
              ✓ Successfully Closed
            </span>
          </div>
          <div className="w-11 h-11 rounded-xl flex items-center justify-center bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        {/* Cumulative Openings Metric */}
        <div className={`p-5 rounded-2xl border shadow-sm flex items-center justify-between ${
          darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"
        }`}>
          <div>
            <p className="text-xs uppercase font-bold text-gray-400">Total Open Positions</p>
            <h3 className={`text-2xl sm:text-3xl font-extrabold mt-1 ${darkMode ? "text-white" : "text-gray-900"}`}>
              <CountUp end={totalOpenings} duration={1.2} />
            </h3>
            <span className="text-[11px] font-semibold text-orange-400 mt-1 inline-block">
              Across all hiring partners
            </span>
          </div>
          <div className="w-11 h-11 rounded-xl flex items-center justify-center bg-orange-500/10 text-orange-500 border border-orange-500/20">
            <Briefcase className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div
        className={`p-4 rounded-2xl border shadow-sm flex flex-col md:flex-row gap-3 items-center ${
          darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"
        }`}
      >
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-orange-500" />
          <input
            type="text"
            placeholder="Search drives by role, company..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`w-full text-xs pl-10 pr-4 py-2.5 rounded-xl border outline-none transition ${
              darkMode
                ? "bg-[#1E1E1E] border-[#383838] text-white focus:border-orange-500"
                : "bg-gray-50 border-gray-200 text-gray-800 focus:border-orange-500"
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
          <option value="active">Active</option>
          <option value="frozen">Frozen</option>
          <option value="completed">Completed</option>
          <option value="closed">Closed</option>
          <option value="cancelled">Cancelled</option>
        </select>

        <select
          value={stage}
          onChange={(e) => setStage(e.target.value)}
          className={`text-xs px-3 py-2.5 rounded-xl border outline-none cursor-pointer w-full md:w-auto ${
            darkMode
              ? "bg-[#1E1E1E] border-[#383838] text-white"
              : "bg-gray-50 border-gray-200 text-gray-800"
          }`}
        >
          <option value="all">All Stages</option>
          <option value="application">Application</option>
          <option value="screening">Screening</option>
          <option value="training">Training</option>
          <option value="shortlist">Shortlist</option>
          <option value="interviews">Interviews</option>
          <option value="selection">Selection</option>
        </select>
      </div>

      {/* Main Table with proper pagination connection */}
      <DriveTable
        drives={paginatedDrives}
        loading={loading}
        actionLoadingId={actionLoadingId}
        darkMode={darkMode}
        totalDrives={totalItems}
        currentPage={currentPage}
        setCurrentPage={setCurrentPage}
        totalPages={totalPages}
        onDelete={deleteDrive}
        onFreeze={freezeDrive}
        onUnfreeze={unfreezeDrive}
      />

      {/* Pagination Controls: Show [5 v] per page • Showing X-Y of Z  |  < Prev 1 2 Next > */}
      {totalItems > 0 && (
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
              Showing {showingFrom}–{showingTo} of {totalItems}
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

      {/* Create Modal */}
      {showModal && (
        <DriveCreateModal
          isOpen={showModal}
          onClose={() => setShowModal(false)}
          onSave={addDrive}
          darkMode={darkMode}
        />
      )}
    </div>
  );
}