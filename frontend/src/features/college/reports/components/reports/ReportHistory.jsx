import React from "react";
import { Download, Sparkles } from "lucide-react";
import { formatDate } from "../../utils/reportsHelpers";

export const ReportHistory = ({ reports, darkMode }) => {
  const historyItems = React.useMemo(() => {
    if (!reports || reports.length === 0) return [];

    const logs = [];
    const sorted = [...reports].sort((a, b) => new Date(b.generatedOn) - new Date(a.generatedOn));

    sorted.forEach((report) => {
      logs.push({
        id: `gen-${report.id}`,
        timestamp: report.generatedOn,
        title: `Report Generated: ${report.reportName}`,
        description: `Compiled ${report.type} report for ${report.department || "All Departments"}${report.size ? ` (${report.size})` : ""}.`,
        operator: report.generatedBy || "System",
        icon: Sparkles,
        iconBg: "bg-orange-50 text-primary border-orange-100",
      });

      if (report.downloadCount > 0) {
        logs.push({
          id: `dl-${report.id}`,
          timestamp: report.generatedOn,
          title: `Report Downloaded: ${report.reportName}`,
          description: `Document downloaded ${report.downloadCount} time${report.downloadCount === 1 ? "" : "s"}.`,
          operator: report.generatedBy || "College User",
          icon: Download,
          iconBg: "bg-blue-50 text-blue-600 border-blue-100",
        });
      }
    });

    return logs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)).slice(0, 6);
  }, [reports]);

  return (
    <div className={`rounded-2xl p-6 flex flex-col h-full ${darkMode ? 'bg-[#2D2D2D] border border-[#3D3D3D]' : 'bg-white border border-slate-100 shadow-sm'}`}>
      <h4 className={`font-bold text-base mb-1 ${darkMode ? 'text-white' : 'text-slate-800'}`}>Activity Log & Audit Trail</h4>
      <p className={`text-xs font-semibold mb-6 ${darkMode ? 'text-gray-400' : 'text-slate-400'}`}>Recent report operations and access tracking records</p>

      {historyItems.length === 0 ? (
        <div className={`flex-1 flex items-center justify-center text-xs font-medium py-8 ${darkMode ? 'text-gray-400' : 'text-slate-400'}`}>
          No report activity recorded yet.
        </div>
      ) : (
        <div className={`relative pl-6 space-y-6 ml-3 flex-1 ${darkMode ? 'border-l border-[#3D3D3D]' : 'border-l border-slate-100'}`}>
          {historyItems.map((item) => {
            const IconComponent = item.icon;
            return (
              <div key={item.id} className="relative group transition duration-150">
                <div className={`absolute -left-[37px] top-0 rounded-xl p-1.5 border-2 shadow-sm flex items-center justify-center ${item.iconBg} ${darkMode ? 'border-[#2D2D2D]' : 'border-white'}`}>
                  <IconComponent className="w-3.5 h-3.5" />
                </div>

                <div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between">
                    <span className={`text-xs font-bold transition ${darkMode ? 'text-gray-300 hover:text-[#ff6d34]' : 'text-slate-700 hover:text-primary'}`}>
                      {item.title}
                    </span>
                    <span className={`text-[10px] font-bold mt-1 sm:mt-0 ${darkMode ? 'text-gray-500' : 'text-slate-400'}`}>
                      {formatDate(item.timestamp)}
                    </span>
                  </div>
                  <p className={`text-xs font-medium leading-relaxed mt-1 ${darkMode ? 'text-gray-400' : 'text-slate-500'}`}>
                    {item.description}
                  </p>
                  <div className={`text-[10px] font-bold mt-2 uppercase tracking-wide ${darkMode ? 'text-gray-500' : 'text-slate-400'}`}>
                    Operator: <span className={darkMode ? 'text-gray-300' : 'text-slate-600'}>{item.operator}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ReportHistory;
