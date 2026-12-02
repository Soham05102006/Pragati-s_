
import React, { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import SafeResponsiveContainer from "../../../components/common/SafeResponsiveContainer";
import { GraduationCap, ArrowUpRight } from "lucide-react";

const CollegeParticipationChart = ({
  colleges = [],
  darkMode = false,
}) => {
  const navigate = useNavigate();

  const safeColleges = useMemo(() => {
    return Array.isArray(colleges) ? colleges : [];
  }, [colleges]);

  const chartWidth = Math.max(650, safeColleges.length * 55);

  const textColor = darkMode ? "#CBD5E1" : "#64748B";
  const gridColor = darkMode ? "#334155" : "#E2E8F0";

  const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload || !payload.length) return null;

    return (
      <div
        className={`rounded-xl border p-3 shadow-xl ${
          darkMode
            ? "bg-slate-900 border-slate-700 text-white"
            : "bg-white border-slate-200 text-slate-900"
        }`}
      >
        <p className="mb-2 text-sm font-semibold">{label}</p>

        {payload.map((item, index) => (
          <p
            key={index}
            className="mb-1 text-xs font-medium"
            style={{ color: item.color }}
          >
            {item.name}: {item.value ?? 0}
          </p>
        ))}
      </div>
    );
  };

  return (
    <div
      className={`w-full h-full min-w-0 flex flex-col overflow-hidden rounded-2xl border p-4 sm:p-5 lg:p-6 shadow-sm transition-all duration-300 ${
        darkMode
          ? "bg-slate-900 border-slate-700"
          : "bg-white border-slate-200"
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-5">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
              darkMode
                ? "bg-orange-500/10 border-orange-500/30 text-orange-400"
                : "bg-orange-50 border-orange-200 text-orange-600"
            }`}
          >
            <GraduationCap size={19} />
          </div>

          <div className="min-w-0">
            <h3
              className={`text-base sm:text-lg font-bold leading-tight ${
                darkMode ? "text-white" : "text-slate-900"
              }`}
            >
              College Participation & Enrollment
            </h3>

            <p
              className={`mt-1 text-xs sm:text-sm ${
                darkMode ? "text-slate-400" : "text-slate-500"
              }`}
            >
              Registered talent pool vs campus hiring drive participation
            </p>
          </div>
        </div>
      </div>

      {/* Campus Partners and Navigation */}
      <div className="flex items-center justify-between gap-3 mb-3">
        <span
          className={`shrink-0 rounded-lg border px-3 py-2 text-xs font-medium ${
            darkMode
              ? "bg-orange-500/10 border-orange-500/30 text-orange-400"
              : "bg-orange-50 border-orange-200 text-orange-600"
          }`}
        >
          {safeColleges.length} Campus Partners
        </span>

        <button
          onClick={() => navigate("/admin/colleges")}
          className="flex shrink-0 items-center gap-1 text-xs sm:text-sm font-medium text-orange-500 hover:text-orange-600 transition-colors"
        >
          View Colleges
          <ArrowUpRight size={15} />
        </button>
      </div>

      {/* Chart */}
      <div className="w-full min-w-0 h-[320px] sm:h-[340px] shrink-0 overflow-x-auto overflow-y-hidden">
        {safeColleges.length > 0 ? (
          <div
            style={{
              width: `${chartWidth}px`,
              height: "100%",
              minWidth: "100%",
            }}
          >
            <SafeResponsiveContainer minWidth={100} minHeight={280}>
             <BarChart
  data={safeColleges}
  margin={{
    top: 10,
    right: 15,
    left: 5,
    bottom: 55,
  }}
  barCategoryGap="25%"
>
              
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke={gridColor}
                />

                <XAxis
  dataKey="name"
  type="category"
  interval={0}
  tickFormatter={(value) =>
    value && value.length > 12
      ? `${value.slice(0, 10)}...`
      : value
  }
  angle={-25}
  textAnchor="end"
  height={75}
  tick={{
    fill: textColor,
    fontSize: 10,
  }}
  axisLine={false}
  tickLine={false}
/>

                <YAxis
                  type="number"
                  allowDecimals={false}
                  tick={{
                    fill: textColor,
                    fontSize: 11,
                  }}
                  axisLine={false}
                  tickLine={false}
                />

                <Tooltip
                  content={<CustomTooltip />}
                  cursor={{
                    fill: darkMode ? "#334155" : "#F1F5F9",
                    opacity: 0.5,
                  }}
                />

                <Legend
                  verticalAlign="bottom"
                  align="center"
                  wrapperStyle={{
                    fontSize: "11px",
                    paddingTop: "8px",
                  }}
                />

                <Bar
                  dataKey="participants"
                  name="Participating"
                  fill="#3B82F6"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={22}
                />

                <Bar
                  dataKey="selected"
                  name="Selected"
                  fill="#10B981"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={22}
                />

                <Bar
                  dataKey="totalStudents"
                  name="Total Enrolled"
                  fill="#FF6B00"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={22}
                />
              </BarChart>
            </SafeResponsiveContainer>
          </div>
        ) : (
          <div
            className={`flex h-full items-center justify-center text-sm ${
              darkMode ? "text-slate-400" : "text-slate-500"
            }`}
          >
            No college participation data available
          </div>
        )}
      </div>
    </div>
  );
};

export default CollegeParticipationChart;
