import React, { useState, useEffect } from "react";
import { useOutletContext, useNavigate } from "react-router-dom";
import useCompanyManagement from "../hooks/useCompanyManagement";
import CompanyTable from "../components/CompanyTable";
import CompanyFilterBar from "../components/CompanyFilterBar";
import { updateCompanyStatus } from "../services/companyService";
import toast from "react-hot-toast";
import { Rocket, Trophy, Building2, CheckCircle2, Clock, ShieldAlert } from "lucide-react";
import CountUp from "../../../components/common/CountUpNumber";

const ITEMS_PER_PAGE = 5;

export default function CompanyManagement() {
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const { darkMode } = useOutletContext();
  const navigate = useNavigate();

  const {
    loading,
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

  // Filter change hone par page 1 par reset karo
  useEffect(() => {
    setCurrentPage(1);
  }, [search, industry, location, status]);

  const totalItems = filteredCompanies.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / ITEMS_PER_PAGE));

  // Agar total pages kam ho jaayein toh currentPage clamp karo
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const paginatedCompanies = filteredCompanies.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  const showingFrom = totalItems === 0 ? 0 : startIndex + 1;
  const showingTo = Math.min(startIndex + ITEMS_PER_PAGE, totalItems);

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

      {error && (
        <div className="p-4 rounded-xl border bg-rose-500/10 border-rose-500/20 text-rose-400 text-xs font-medium">
          {error}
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
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
            Showing {showingFrom}–{showingTo} of {totalItems} Registered Companies
          </p>
          <p className="text-xs text-gray-400">
            Page {currentPage} of {totalPages}
          </p>
        </div>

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

            {/* Pagination Controls (5 records per page) */}
            {totalItems > 0 && (
              <div
                className={`flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 rounded-2xl border ${
                  darkMode
                    ? "bg-[#242424] border-[#383838]"
                    : "bg-white border-gray-100"
                }`}
              >
                <p className="text-xs text-gray-400">
                  Showing {paginatedCompanies.length} of {totalItems} companies (Page {currentPage} of {totalPages})
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                    disabled={currentPage === 1}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition ${
                      currentPage === 1
                        ? "opacity-40 cursor-not-allowed border-gray-700 text-gray-400"
                        : darkMode
                        ? "bg-[#2C2C2C] border-[#404040] text-white hover:bg-[#383838] cursor-pointer"
                        : "bg-white border-gray-200 text-gray-700 hover:bg-gray-50 cursor-pointer"
                    }`}
                  >
                    Previous
                  </button>

                  <button
                    type="button"
                    onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                    disabled={currentPage === totalPages}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition ${
                      currentPage === totalPages
                        ? "opacity-40 cursor-not-allowed border-gray-700 text-gray-400"
                        : "bg-orange-500 hover:bg-orange-600 border-orange-500 text-white cursor-pointer"
                    }`}
                  >
                    Next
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