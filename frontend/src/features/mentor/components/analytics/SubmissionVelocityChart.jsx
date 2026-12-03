import { useMemo } from "react";

export default function SubmissionVelocityChart({ data, labels: customLabels, period, onPeriodChange }) {
  const view = period === "All Time" ? "all" : period === "This Month" ? "month" : "week";

  const weeklyLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const monthlyLabels = ["Week 1", "Week 2", "Week 3", "Week 4"];

  const handleToggle = (newView) => {
    if (onPeriodChange) {
      const nextPeriod = newView === "all" ? "All Time" : newView === "month" ? "This Month" : "This Week";
      onPeriodChange("period", nextPeriod);
    }
  };

  // Determine active values from data prop or defaults
  const values = useMemo(() => {
    if (Array.isArray(data) && data.length > 0) {
      return data;
    }
    return [];
  }, [data]);

  const labels = Array.isArray(customLabels) && customLabels.length > 0
    ? customLabels
    : view === "month"
      ? monthlyLabels
      : weeklyLabels;
  const maxValue = Math.max(...values, 10);

  return (
    <div className="bg-white border rounded-xl p-6 h-full flex flex-col justify-between">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="font-semibold text-lg text-slate-800">Submission Velocity</h2>
          <p className="text-xs text-slate-400 mt-0.5">Submission activity and throughput</p>
        </div>

        <div className="flex gap-2 bg-slate-100 p-1 rounded-lg">
          <button
            type="button"
            onClick={() => handleToggle("all")}
            className={`px-3 py-1 rounded text-xs transition cursor-pointer ${
              view === "all"
                ? "bg-white font-bold text-slate-900 shadow-xs"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            All Time
          </button>

          <button
            type="button"
            onClick={() => handleToggle("week")}
            className={`px-3 py-1 rounded text-xs transition cursor-pointer ${
              view === "week"
                ? "bg-white font-bold text-slate-900 shadow-xs"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            Weekly
          </button>

          <button
            type="button"
            onClick={() => handleToggle("month")}
            className={`px-3 py-1 rounded text-xs transition cursor-pointer ${
              view === "month"
                ? "bg-white font-bold text-slate-900 shadow-xs"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            Monthly
          </button>
        </div>
      </div>

      {values.length === 0 || values.every((value) => value === 0) ? (
        <div className="flex h-56 items-center justify-center text-sm text-slate-400">
          No submissions recorded for this timeframe.
        </div>
      ) : (
      <div className="flex items-end justify-between h-56 pt-6 px-2 gap-3">
        {values.map((value, index) => {
          const label = labels[index] || `Period ${index + 1}`;
          const heightPx = Math.max(18, Math.min(190, Math.round((value / maxValue) * 180)));
          const isHighest = value === maxValue;

          return (
            <div
              key={label}
              className="flex flex-col items-center gap-2 flex-1 group relative"
            >
              {/* Value indicator hover/static */}
              <span className="text-[11px] font-bold text-slate-500 opacity-90 transition group-hover:text-blue-600">
                {value}
              </span>

              <div
                className={`w-full max-w-[48px] rounded-t-lg transition-all duration-300 ${
                  isHighest
                    ? "bg-gradient-to-t from-teal-600 to-teal-400 shadow-sm"
                    : index % 2 === 0
                    ? "bg-gradient-to-t from-blue-700 to-blue-500"
                    : "bg-gradient-to-t from-sky-600 to-sky-400"
                }`}
                style={{
                  height: `${heightPx}px`,
                }}
              />

              <span className="text-xs text-gray-500 font-medium truncate max-w-[60px] text-center">
                {label}
              </span>
            </div>
          );
        })}
      </div>
      )}
    </div>
  );
}