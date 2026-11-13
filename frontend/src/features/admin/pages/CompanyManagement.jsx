import React, { useState } from "react";
import { useOutletContext, useNavigate } from "react-router-dom";
import useCompanyManagement from "../hooks/useCompanyManagement";
import CompanyTable from "../components/CompanyTable";
import CompanyFilterBar from "../components/CompanyFilterBar";
import { updateCompanyStatus } from "../services/companyService";
import toast from "react-hot-toast";
import { Rocket, Trophy, Building2, CheckCircle2, Clock, ShieldAlert } from "lucide-react";
import CountUp from "../../../components/common/CountUpNumber";

export default function CompanyManagement() {
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState(null);
  const { darkMode } = useOutletContext();
  const navigate = useNavigate();

  const {
    loading,
    filteredCompanies,
    currentCompanies,
    currentPage,
    setCurrentPage,
    totalPages,
    search,
    setSearch,
    industry,
    setIndustry,
    location,
    setLocation,
    status,
    setStatus,
    fetchCompanies,
  } = useCompanyManagement();

  const handleStatusChange = async (companyId, newStatus) => {
    try {
      setActionLoading(true);
      setError(null);
      await updateCompanyStatus(companyId, { status: newStatus, reason: "" });
      fetchCompanies();
      toast.success(`Company ${newStatus} successfully`);
    } catch (err) {
      const errorMsg =
        err?.response?.data?.message || err.message || "Failed to update company status";
      setError(errorMsg);
      toast.error(errorMsg);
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
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
          Showing {filteredCompanies.length} Registered Companies
        </p>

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
          <CompanyTable
            companies={currentCompanies}
            onStatusChange={handleStatusChange}
            darkMode={darkMode}
            actionLoading={actionLoading}
          />
        )}
      </div>
    </div>
  );
}
