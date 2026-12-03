import React from "react";
import StatusBadge from "../common/StatusBadge";
import { formatDate } from "../../utils/studentProfileHelpers";

export const AppliedCompanies = ({ placements = [], darkMode }) => {
  return (
    <div className={`rounded-2xl border p-4 sm:p-6 shadow-[0_4px_20px_rgba(0,0,0,0.02)] w-full min-w-0 overflow-hidden ${darkMode ? 'bg-[#111827] border-[#1E3A5F]' : 'bg-white border-gray-100'}`}>
      <div className="mb-4">
        <h3 className={`text-sm font-bold ${darkMode ? 'text-white' : 'text-gray-800'}`}>Job Applications</h3>
        <p className="text-xs text-gray-400">Companies applied to and active status updates</p>
      </div>

      {placements.length === 0 ? (
        <div className="text-center py-8 text-sm text-gray-400">No company applications found.</div>
      ) : (
        <>
          {/* Mobile Card List (< sm screens) */}
          <div className="sm:hidden space-y-3 w-full min-w-0">
            {placements.map((item, index) => (
              <div
                key={item.id || `${item.company}-${index}`}
                className={`p-3.5 rounded-xl border flex flex-col gap-2.5 w-full min-w-0 ${
                  darkMode
                    ? 'bg-[#080B12] border-[#1E3A5F]'
                    : 'bg-slate-50/50 border-slate-100'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                      darkMode
                        ? 'bg-[#111827] border border-[#1E3A5F] text-[#005BFF]'
                        : 'bg-indigo-50 border border-indigo-100 text-indigo-600'
                    }`}>
                      {item.company ? item.company[0] : "C"}
                    </div>
                    <span className={`font-bold text-sm truncate ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                      {item.company}
                    </span>
                  </div>
                  <div className="shrink-0">
                    <StatusBadge status={item.status} type="placement" />
                  </div>
                </div>

                <div className="space-y-1 text-xs">
                  <div className="flex justify-between items-center text-gray-400">
                    <span>Role</span>
                    <span className={`font-medium truncate max-w-[160px] text-right ${darkMode ? 'text-gray-200' : 'text-gray-700'}`}>{item.role}</span>
                  </div>
                  <div className="flex justify-between items-center text-gray-400">
                    <span>Package</span>
                    <span className={`font-bold ${darkMode ? 'text-[#00bea3]' : 'text-emerald-600'}`}>{item.ctc}</span>
                  </div>
                  <div className="flex justify-between items-center text-gray-400 pt-1 border-t border-gray-100 dark:border-[#111827]">
                    <span>Applied Date</span>
                    <span className="font-medium text-gray-400">{formatDate(item.appliedDate)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table (>= sm screens) */}
          <div className="hidden sm:block w-full max-w-full overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[500px]">
              <thead>
                <tr className={`border-b text-[10px] font-bold text-gray-400 uppercase tracking-wider ${darkMode ? 'border-[#1E3A5F]' : 'border-gray-100'}`}>
                  <th className="pb-3">Company</th>
                  <th className="pb-3">Role</th>
                  <th className="pb-3">CTC Package</th>
                  <th className="pb-3">Applied Date</th>
                  <th className="pb-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className={`divide-y text-xs ${darkMode ? 'divide-[#1E3A5F] text-gray-400' : 'divide-gray-50/50 text-gray-600'}`}>
                {placements.map((item, index) => (
                  <tr key={item.id || `${item.company}-${index}`} className={`transition-colors ${darkMode ? 'hover:bg-[#080B12]' : 'hover:bg-slate-50/20'}`}>
                    <td className={`py-3 font-semibold flex items-center gap-2 ${darkMode ? 'text-white' : 'text-gray-800'}`}>
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold ${darkMode ? 'bg-[#080B12] border border-[#1E3A5F] text-[#005BFF]' : 'bg-indigo-50 border border-indigo-100/50 text-indigo-600'}`}>
                        {item.company ? item.company[0] : "C"}
                      </div>
                      <span className="truncate max-w-[140px]">{item.company}</span>
                    </td>
                    <td className={`py-3 font-medium ${darkMode ? 'text-gray-300' : 'text-gray-600'}`}>{item.role}</td>
                    <td className={`py-3 font-bold ${darkMode ? 'text-white' : 'text-gray-700'}`}>{item.ctc}</td>
                    <td className="py-3 text-gray-400 font-medium">{formatDate(item.appliedDate)}</td>
                    <td className="py-3 text-right">
                      <StatusBadge status={item.status} type="placement" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};

export default AppliedCompanies;
