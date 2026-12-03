import React, { useState, useEffect } from "react";
import { useOutletContext, useNavigate } from "react-router-dom";
import useCompanyManagement from "../hooks/useCompanyManagement";
import CompanyTable from "../components/CompanyTable";
import CompanyFilterBar from "../components/CompanyFilterBar";
import { updateCompanyStatus } from "../services/companyService";
import toast from "react-hot-toast";
import { Rocket, Trophy, Building2, CheckCircle2, Clock, ShieldAlert } from "lucide-react";
import CountUp from "../../../components/common/CountUpNumber";
import { getPreferredItemsPerPage } from "../hooks/useItemsPerPagePreference";

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50];

export default function CompanyManagement() {
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(() => getPreferredItemsPerPage());
  const { darkMode } = useOutletContext();
  const navigate = useNavigate();

  const {
    loading,
    error: fetchError,
    setCompanies,
    fetchCompanies,
    filteredCompanies,
    search,
    setSearch,
    industry,
    setIndustry,
    location,
    setLocation,
    status,
    setStatus,
  } = useCompanyManagement();

  // Filter ya per-page limit change hone par page 1 par reset karo
  useEffect(() => {
    setCurrentPage(1);
  }, [search, industry, location, status, itemsPerPage]);

  const totalItems = filteredCompanies.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));

  // Agar total pages kam ho jaayein toh currentPage clamp karo
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedCompanies = filteredCompanies.slice(startIndex, startIndex + itemsPerPage);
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

  const applyLocalStatus = (companyId, normalizedStatus, reason = "") => {
    setCompanies((prev) =>
      prev.map((comp) => {
        const sameId =
          String(comp.id) === String(companyId) ||
          String(comp.companyId) === String(companyId);
        if (!sameId) return comp;

        return {
          ...comp,
          status: normalizedStatus,
          ...(reason ? { reason } : {}),
        };
      })
    );
  };

  const handleStatusChange = async (companyId, newStatus, reason = "") => {
    const normalizedStatus = (newStatus || "").toLowerCase();
    const displayStatus =
      normalizedStatus === "reinstate" || normalizedStatus === "reinstated"
        ? "approved"
        : normalizedStatus;

    try {
      setActionLoading(true);
      setError(null);

      // Turant UI status update taaki button/badge "approved" dikhe
      applyLocalStatus(companyId, displayStatus, reason);

      const updated = await updateCompanyStatus(companyId, {
        status: normalizedStatus,
        reason,
      });

      const serverStatus = String(updated?.status || normalizedStatus).toLowerCase();
      applyLocalStatus(companyId, serverStatus, reason);
      await fetchCompanies();
      toast.success(`Company ${serverStatus} successfully`);
    } catch (err) {
      const errorMsg =
        err?.response?.data?.message || err.message || "Failed to update company status";
      setError(errorMsg);
      toast.error(errorMsg);
      await fetchCompanies();
    } finally {
      setActionLoading(false);
    }
  };

  // Contextual Analytics calculations
  const totalCount = filteredCompanies.length;
  const approvedCount = filteredCompanies.filter((c) => (c.status || "").toLowerCase() === "approved").length;
  const pendingCount = filteredCompanies.filter((c) => (c.status || "").toLowerCase() === "pending").length;
  const suspendedCount = filteredCompanies.filter((c) => (c.status || "").toLowerCase() === "suspended").length;

  return (
    <div className={`min-h-screen p-4 sm:p-6 space-y-6 ${darkMode ? "bg-[#1E1E1E] text-white" : "bg-slate-50 text-gray-900"}`}>
      {/* Header & Quick Action Pills */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1
            className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${
              darkMode ? "text-white" : "text-[#2D3436]"
            }`}
          >
            Company Partnerships & Hiring
          </h1>
          <p className="mt-1 text-xs text-gray-400">
            Manage corporate affiliations, monitor recruit engagement, and inspect placement rankings.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={() => navigate("/admin/companies/active-drives")}
            className="inline-flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white font-medium text-xs px-4 py-2.5 rounded-xl shadow-sm hover:shadow transition active:scale-95 cursor-pointer"
          >
            <Rocket className="w-4 h-4" />
            Active Drives
          </button>

          <button
            onClick={() => navigate("/admin/companies/rankings")}
            className={`inline-flex items-center gap-2 text-xs font-semibold px-4 py-2.5 rounded-xl border transition cursor-pointer ${
              darkMode
                ? "bg-[#282828] border-[#383838] text-orange-400 hover:bg-[#333333]"
                : "bg-white border-gray-200 text-orange-600 hover:bg-orange-50"
            }`}
          >
            <Trophy className="w-4 h-4 text-orange-500" />
            Hiring Rankings
          </button>
        </div>
      </div>

      {/* Contextual Metric Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className={`p-4 rounded-2xl border shadow-sm flex items-center justify-between ${
          darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"
        }`}>
          <div>
            <p className="text-xs uppercase font-bold text-gray-400">Total Partners</p>
            <h3 className={`text-2xl font-extrabold mt-1 ${darkMode ? "text-white" : "text-gray-900"}`}>
              <CountUp end={totalCount} duration={1.2} />
            </h3>
          </div>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-orange-500/10 text-orange-500 border border-orange-500/20">
            <Building2 className="w-5 h-5" />
          </div>
        </div>

        <div className={`p-4 rounded-2xl border shadow-sm flex items-center justify-between ${
          darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"
        }`}>
          <div>
            <p className="text-xs uppercase font-bold text-gray-400">Approved Active</p>
            <h3 className="text-2xl font-extrabold mt-1 text-emerald-400">
              <CountUp end={approvedCount} duration={1.2} />
            </h3>
          </div>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className={`p-4 rounded-2xl border shadow-sm flex items-center justify-between ${
          darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"
        }`}>
          <div>
            <p className="text-xs uppercase font-bold text-gray-400">Pending Review</p>
            <h3 className="text-2xl font-extrabold mt-1 text-amber-400">
              <CountUp end={pendingCount} duration={1.2} />
            </h3>
          </div>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className={`p-4 rounded-2xl border shadow-sm flex items-center justify-between ${
          darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"
        }`}>
          <div>
            <p className="text-xs uppercase font-bold text-gray-400">Suspended / Blocked</p>
            <h3 className="text-2xl font-extrabold mt-1 text-rose-400">
              <CountUp end={suspendedCount} duration={1.2} />
            </h3>
          </div>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-rose-500/10 text-rose-400 border border-rose-500/20">
            <ShieldAlert className="w-5 h-5" />
          </div>
        </div>
      </div>

      {(fetchError || error) && (
        <div className="p-4 rounded-xl border bg-rose-500/10 border-rose-500/20 text-rose-400 text-xs font-medium">
          {fetchError || error}
        </div>
      )}

      {/* Filter Bar */}
      <CompanyFilterBar
        search={search}
        setSearch={setSearch}
        industry={industry}
        setIndustry={setIndustry}
        location={location}
        setLocation={setLocation}
        status={status}
        setStatus={setStatus}
        darkMode={darkMode}
      />

      {/* Main Table / State */}
      <div className="space-y-4">
        {loading ? (
          <div
            className={`rounded-2xl border p-6 space-y-4 animate-pulse ${
              darkMode ? "bg-[#282828] border-[#383838]" : "bg-white border-gray-100"
            }`}
          >
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className={`h-12 rounded-xl ${
                  darkMode ? "bg-[#1E1E1E]" : "bg-gray-100"
                }`}
              />
            ))}
          </div>
        ) : (
          <>
            <CompanyTable
              companies={paginatedCompanies}
              onStatusChange={handleStatusChange}
              darkMode={darkMode}
              actionLoading={actionLoading}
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
          </>
        )}
      </div>
    </div>
  );
}