import React from "react";
import CompanyStatusBadge from "./CompanyStatusBadge";
import CompanyActionBar from "./CompanyActionBar";

export default function CompanyTable({
  companies = [],
  darkMode = false,
  onStatusChange,
  actionLoading,
}) {
  return (
    <div
      className={`overflow-x-auto rounded-2xl border shadow-sm ${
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
            <th className="py-3.5 px-4 font-bold uppercase tracking-wider">Actions</th>
          </tr>
        </thead>

        <tbody className="divide-y divide-gray-100 dark:divide-[#333333]">
          {companies.length > 0 ? (
            companies.map((company) => {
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

                  <td className="py-4 px-4">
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
            })
          ) : (
            <tr>
              <td colSpan={8} className="text-center py-8 text-gray-400 font-medium">
                No companies found
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
