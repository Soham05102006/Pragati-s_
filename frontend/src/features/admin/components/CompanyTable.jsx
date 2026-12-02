import React from "react";
import CompanyStatusBadge from "./CompanyStatusBadge";
import CompanyActionBar from "./CompanyActionBar";
import AdminTableEmptyState from "./AdminTableEmptyState";

export default function CompanyTable({
  companies = [],
  loading = false,
  darkMode = false,
  onStatusChange,
  actionLoading,
}) {
  if (loading) {
    return (
      <div
        className={`rounded-2xl border p-8 text-center shadow-sm ${
          darkMode ? "bg-[#282828] border-[#383838]" : "bg-white border-gray-100"
        }`}
      >
        <div className="flex justify-center items-center gap-3">
          <div className="w-5 h-5 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
          <span className={`text-sm font-medium ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
            Loading companies...
          </span>
        </div>
      </div>
    );
  }

  if (!companies || companies.length === 0) {
    return (
      <div
        className={`overflow-x-auto rounded-2xl border shadow-sm ${
          darkMode ? "bg-[#282828] border-[#383838]" : "bg-white border-gray-100"
        }`}
      >
        <table className="w-full text-xs text-left">
          <tbody>
            <AdminTableEmptyState
              colSpan={8}
              title="No companies found"
              description="No partner employers match your current search and filter settings."
              darkMode={darkMode}
            />
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <>
      {/* Mobile Card View (Prevents horizontal overflow on phones) */}
      <div className="grid grid-cols-1 gap-3 md:hidden">
        {companies.map((company) => {
          const companyName =
            company.name || company.company || company.companyName || "-";

          return (
            <div
              key={company.id}
              className={`rounded-2xl border p-4 space-y-3 shadow-sm ${
                darkMode ? "bg-[#282828] border-[#383838]" : "bg-white border-gray-100"
              }`}
            >
              {/* Top: Name + Status */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-orange-500/10 text-orange-500 border border-orange-500/20 flex items-center justify-center font-bold text-xs shrink-0">
                    {companyName.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h4
                      className={`font-semibold text-sm truncate ${
                        darkMode ? "text-white" : "text-gray-900"
                      }`}
                    >
                      {companyName}
                    </h4>
                    <p className="text-xs text-gray-400 truncate">
                      {company.industry || "Industry N/A"}
                    </p>
                  </div>
                </div>

                <div className="shrink-0">
                  <CompanyStatusBadge
                    status={company.status || "pending"}
                    darkMode={darkMode}
                  />
                </div>
              </div>

              {/* Middle: Key Info Grid */}
              <div
                className={`grid grid-cols-2 gap-2 pt-2 border-t text-xs ${
                  darkMode ? "border-[#333333]" : "border-gray-100"
                }`}
              >
                <div>
                  <span className="text-gray-400 block text-[11px]">Location</span>
                  <span className={darkMode ? "text-gray-200 font-medium" : "text-gray-700 font-medium"}>
                    {company.location || "-"}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[11px]">Package</span>
                  <span className={darkMode ? "text-gray-200 font-medium" : "text-gray-700 font-medium"}>
                    {company.package || company.packageOffered || "-"}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[11px]">Size</span>
                  <span className={darkMode ? "text-gray-200 font-medium" : "text-gray-700 font-medium"}>
                    {company.size || "-"}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[11px]">Score</span>
                  <span className="font-semibold text-orange-500">
                    {company.engagementScore ?? "-"}
                  </span>
                </div>
              </div>

              {/* Bottom: Action Buttons */}
              <div
                className={`pt-2 border-t flex flex-wrap items-center justify-end gap-2 ${
                  darkMode ? "border-[#333333]" : "border-gray-100"
                }`}
              >
                <CompanyActionBar
                  company={company}
                  onStatusChange={onStatusChange}
                  actionLoading={actionLoading}
                  showViewButton={true}
                  darkMode={darkMode}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop Table View */}
      <div
        className={`hidden md:block w-full max-w-full overflow-x-auto rounded-2xl border shadow-sm ${
          darkMode ? "bg-[#282828] border-[#383838]" : "bg-white border-gray-100"
        }`}
      >
        <table className="w-full text-xs text-left">
          <thead>
            <tr
              className={`border-b ${
                darkMode
                  ? "bg-[#222222] border-[#333333] text-gray-400"
                  : "bg-gray-50 border-gray-200 text-gray-500"
              }`}
            >
              <th className="py-3.5 px-4 font-bold uppercase tracking-wider">Company</th>
              <th className="py-3.5 px-4 font-bold uppercase tracking-wider">Industry</th>
              <th className="py-3.5 px-4 font-bold uppercase tracking-wider">Location</th>
              <th className="py-3.5 px-4 font-bold uppercase tracking-wider">Size</th>
              <th className="py-3.5 px-4 font-bold uppercase tracking-wider">Package</th>
              <th className="py-3.5 px-4 font-bold uppercase tracking-wider">Status</th>
              <th className="py-3.5 px-4 font-bold uppercase tracking-wider">Score</th>
              <th className="py-3.5 px-4 font-bold uppercase tracking-wider text-right">Actions</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100 dark:divide-[#333333]">
            {companies.map((company) => {
              const companyName =
                company.name || company.company || company.companyName || "-";

              return (
                <tr
                  key={company.id}
                  className={`transition-colors duration-150 ${
                    darkMode ? "hover:bg-[#2E2E2E]" : "hover:bg-orange-500/[0.02]"
                  }`}
                >
                  <td className="py-4 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-orange-500/10 text-orange-500 border border-orange-500/20 flex items-center justify-center font-bold text-xs shrink-0">
                        {companyName.charAt(0).toUpperCase()}
                      </div>
                      <span className={`font-semibold ${darkMode ? "text-white" : "text-gray-900"}`}>
                        {companyName}
                      </span>
                    </div>
                  </td>

                  <td className="py-4 px-4 text-gray-400 font-medium">
                    {company.industry || "-"}
                  </td>

                  <td className="py-4 px-4 text-gray-400 font-medium">
                    {company.location || "-"}
                  </td>

                  <td className="py-4 px-4 text-gray-400 font-medium">
                    {company.size || "-"}
                  </td>

                  <td className="py-4 px-4 text-gray-400 font-medium">
                    {company.package || company.packageOffered || "-"}
                  </td>

                  <td className="py-4 px-4">
                    <CompanyStatusBadge
                      status={company.status || "pending"}
                      darkMode={darkMode}
                    />
                  </td>

                  <td className="py-4 px-4 font-semibold text-orange-500">
                    {company.engagementScore ?? "-"}
                  </td>

                  <td className="py-4 px-4 text-right whitespace-nowrap">
                    <CompanyActionBar
                      company={company}
                      onStatusChange={onStatusChange}
                      actionLoading={actionLoading}
                      showViewButton={true}
                      darkMode={darkMode}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}