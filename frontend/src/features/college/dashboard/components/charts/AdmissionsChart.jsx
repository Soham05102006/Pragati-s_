import {
  Area, AreaChart, CartesianGrid, Tooltip, XAxis, YAxis,
} from "recharts";
import SafeResponsiveContainer from "../../../../../components/common/SafeResponsiveContainer";
import ChartWrapper from "./ChartWrapper";

const CustomTooltip = ({ active, payload, label, darkMode }) => {
  if (!active || !payload?.length) return null;

  return (
    <div className={`rounded-xl border px-3 py-2.5 shadow-xl ${
      darkMode ? "border-blue-300/20 bg-[#0D1B31] text-white" : "border-blue-100 bg-white text-slate-800"
    }`}>
      <p className={`mb-1 text-[11px] ${darkMode ? "text-blue-100/55" : "text-slate-500"}`}>{label}</p>
      <p className="text-sm font-bold">{Number(payload[0].value || 0).toLocaleString()} admissions</p>
    </div>
  );
};

const AdmissionsChart = ({ data, darkMode }) => {
  const chartData = Array.isArray(data?.admissionsTrend) ? data.admissionsTrend : [];

  return (
    <ChartWrapper
      darkMode={darkMode}
      title="Admissions Analytics"
      subtitle="Monthly admission trends"
      badge={chartData.length ? "Live data" : "No data"}
    >
      {chartData.length === 0 ? (
        <div className={`flex h-full items-center justify-center px-5 text-center text-sm ${
          darkMode ? "text-blue-100/45" : "text-slate-500"
        }`}>
          No admission records are available for the selected period.
        </div>
      ) : (
        <SafeResponsiveContainer minWidth={100} minHeight={220}>
          <AreaChart data={chartData} margin={{ top: 12, right: 12, left: -18, bottom: 2 }}>
            <defs>
              <linearGradient id="admissionsGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#60A5FA" stopOpacity={0.42} />
                <stop offset="85%" stopColor="#38BDF8" stopOpacity={0.06} />
                <stop offset="100%" stopColor="#38BDF8" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="4 5" stroke={darkMode ? "#294363" : "#DCE8F8"} vertical={false} />
            <XAxis dataKey="month" tick={{ fill: darkMode ? "#9FB4D0" : "#718096", fontSize: 11 }} axisLine={false} tickLine={false} tickMargin={12} />
            <YAxis tick={{ fill: darkMode ? "#9FB4D0" : "#718096", fontSize: 11 }} axisLine={false} tickLine={false} width={42} />
            <Tooltip content={<CustomTooltip darkMode={darkMode} />} />
            <Area
              type="natural"
              dataKey="admissions"
              stroke="#60A5FA"
              strokeWidth={3}
              fill="url(#admissionsGradient)"
              activeDot={{ r: 6, stroke: darkMode ? "#10213B" : "#FFFFFF", strokeWidth: 3, fill: "#38BDF8" }}
              dot={{ r: 3, fill: "#60A5FA", strokeWidth: 0 }}
            />
          </AreaChart>
        </SafeResponsiveContainer>
      )}
    </ChartWrapper>
  );
};

export default AdmissionsChart;
