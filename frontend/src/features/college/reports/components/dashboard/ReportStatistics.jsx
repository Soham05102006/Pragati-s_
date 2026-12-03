import { useMemo } from "react";
import { TrendingUp, BarChart2, CheckCircle2 } from "lucide-react";

export const ReportStatistics = ({ reports, darkMode }) => {
  // Compute report distributions
  const typeDistribution = useMemo(() => {
    const counts = {};
    reports.forEach((r) => {
      counts[r.type] = (counts[r.type] || 0) + 1;
    });
    
    const total = reports.length || 1;
    return Object.entries(counts).map(([type, count]) => ({
      name: type,
      count,
      percentage: Math.round((count / total) * 100)
    })).sort((a, b) => b.count - a.count);
  }, [reports]);

  // Activity trend (grouped by date)
  const activityTrend = useMemo(() => {
    const dates = {};
    // Last 5 days of activity
    reports.forEach((r) => {
      dates[r.generatedOn] = (dates[r.generatedOn] || 0) + 1;
    });

    const sortedDates = Object.entries(dates)
      .sort((a, b) => new Date(a[0]) - new Date(b[0]))
      .slice(-5);

    if (sortedDates.length === 0) {
      return [];
    }

    return sortedDates.map(([date, count]) => {
      const parts = date.split("-");
      return {
        label: `${parts[2] || "01"}/${parts[1] || "10"}`,
        count
      };
    });
  }, [reports]);

  // Color mappings
  const getColorClass = (index) => {
    const colors = [
      { fill: "bg-primary border-primary text-primary", hex: "#005BFF" },
      { fill: "bg-blue-500 border-blue-500 text-blue-500", hex: "#3b82f6" },
      { fill: "bg-purple-500 border-purple-500 text-purple-500", hex: "#a855f7" },
      { fill: "bg-emerald-500 border-emerald-500 text-emerald-500", hex: "#10b981" },
      { fill: "bg-amber-500 border-amber-500 text-amber-500", hex: "#f59e0b" },
      { fill: "bg-pink-500 border-pink-500 text-pink-500", hex: "#ec4899" }
    ];
    return colors[index % colors.length];
  };

  const barColors = [
    "bg-[#005BFF]",
    "bg-blue-500",
    "bg-[#00A3FF]",
    "bg-indigo-500",
    "bg-sky-500",
    "bg-cyan-500"
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* Chart 1: Doughnut / Progress Distribution */}
      <div className={`rounded-2xl p-5 lg:col-span-1 flex flex-col justify-between ${darkMode ? 'bg-[#111827] border border-[#1E3A5F]' : 'bg-white border border-slate-100 shadow-sm'}`}>
        <div>
          <div className="flex items-center justify-between mb-4">
            <h4 className={`font-bold text-sm ${darkMode ? 'text-white' : 'text-slate-800'}`}>Reports by Type</h4>
            <BarChart2 className={`w-4 h-4 ${darkMode ? 'text-gray-500' : 'text-slate-400'}`} />
          </div>
          
          {/* Progress bar lists */}
          <div className="space-y-3.5 mt-6">
            {typeDistribution.length === 0 ? (
              <p className={`text-xs font-semibold py-8 text-center ${darkMode ? 'text-gray-400' : 'text-slate-400'}`}>No category metrics compiled yet.</p>
            ) : (
              typeDistribution.map((item, index) => {
                const colors = getColorClass(index);
                return (
                  <div key={item.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className={`flex items-center space-x-1.5 ${darkMode ? 'text-gray-300' : 'text-slate-600'}`}>
                        <span className={`w-2 h-2 rounded-full ${colors.fill.split(" ")[0]}`}></span>
                        <span>{item.name}</span>
                      </span>
                      <span className={darkMode ? 'text-gray-400' : 'text-slate-500'}>{item.count} ({item.percentage}%)</span>
                    </div>
                    {/* Bar */}
                    <div className={`w-full h-2 rounded-full overflow-hidden ${darkMode ? 'bg-[#1E3A5F]' : 'bg-slate-100'}`}>
                      <div 
                        style={{ width: `${item.percentage}%` }}
                        className={`h-full transition-all duration-500 ${colors.fill.split(" ")[0]}`}
                      ></div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className={`pt-4 mt-6 flex items-center justify-between text-[11px] font-bold uppercase ${darkMode ? 'border-t border-[#1E3A5F] text-gray-400' : 'border-t border-slate-50 text-slate-400'}`}>
          <span>Target Types: {typeDistribution.length}</span>
          <span className="text-primary flex items-center space-x-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Optimal</span>
          </span>
        </div>
      </div>

      {/* Chart 2: SVG Column bar chart (Generations trends) */}
      <div className={`rounded-2xl p-5 lg:col-span-2 flex flex-col justify-between ${darkMode ? 'bg-[#111827] border border-[#1E3A5F]' : 'bg-white border border-slate-100 shadow-sm'}`}>
        <div>
          <div className="flex items-center justify-between mb-2">
            <h4 className={`font-bold text-sm ${darkMode ? 'text-white' : 'text-slate-800'}`}>Report Compilation Trend</h4>
            <div className={`flex items-center space-x-1 text-xs font-semibold rounded-lg px-2 py-1 ${darkMode ? 'text-gray-400 bg-[#080B12] border border-[#1E3A5F]' : 'text-slate-400 bg-slate-50 border border-slate-100'}`}>
              <TrendingUp className="w-3.5 h-3.5 text-primary" />
              <span className={darkMode ? 'text-gray-400' : 'text-slate-500'}>Live Trend</span>
            </div>
          </div>
          
          {/* Custom SVG bar chart */}
          {activityTrend.length === 0 ? (
            <div className={`h-44 w-full flex items-center justify-center mt-6 rounded-xl border border-dashed ${darkMode ? 'border-[#1E3A5F] text-slate-400 bg-[#080B12]/50' : 'border-slate-200 text-slate-400 bg-slate-50/50'}`}>
              <p className="text-xs font-semibold">No report compilation activity recorded yet.</p>
            </div>
          ) : (
          <div className={`relative h-44 w-full flex items-end justify-between px-3 pb-2 mt-6 gap-2 ${darkMode ? 'border-b border-l border-[#1E3A5F]' : 'border-b border-l border-slate-100'}`}>
            {activityTrend.map((item, idx) => {
              const maxVal = Math.max(...activityTrend.map(d => d.count), 1);
              const pct = Math.round((item.count / maxVal) * 100);
              
              return (
                <div key={idx} className="flex flex-col items-center flex-1 group">
                  {/* Tooltip on Hover */}
                  <span className={`absolute -translate-y-9 opacity-0 group-hover:opacity-100 transition-opacity text-white text-[9px] font-bold px-2 py-0.5 rounded shadow z-10 ${darkMode ? 'bg-[#1E3A5F]' : 'bg-slate-800'}`}>
                    {item.count} Reports
                  </span>

                  {/* SVG Bar Pillar */}
                  <div 
                    style={{ height: `${Math.max(12, pct * 1.1)}px` }}
                    className={`w-12 ${barColors[idx % barColors.length]} rounded-t-xl transition-all duration-200 shadow-md`}
                  ></div>

                  {/* Label */}
                  <span className={`text-[10px] font-bold mt-2 select-none ${darkMode ? 'text-gray-400' : 'text-slate-400'}`}>{item.label}</span>
                </div>
              );
            })}
          </div>
          )}
        </div>

        <div className={`pt-4 mt-6 text-[11px] font-semibold flex items-center justify-between leading-relaxed ${darkMode ? 'border-t border-[#1E3A5F] text-gray-400' : 'border-t border-slate-50 text-slate-400'}`}>
          <span>Metrics updated instantly as new operations occur.</span>
          <span className={`font-bold ${darkMode ? 'text-gray-500' : 'text-slate-500'}`}>X-Axis: Date (DD/MM)</span>
        </div>
      </div>
    </div>
  );
};

export default ReportStatistics;
