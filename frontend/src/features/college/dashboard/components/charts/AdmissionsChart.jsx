import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import ChartWrapper from "./ChartWrapper";

const CustomTooltip = ({ active, payload, label, darkMode }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className={`rounded-lg border px-3 py-2 shadow-lg ${darkMode ? "bg-[#2D2D2D] border-[#3D3D3D]" : "bg-white border-gray-200"}`}>
      <p className={`text-xs font-medium ${darkMode ? "text-gray-400" : "text-gray-500"}`}>{label}</p>
      <p className={`text-sm font-semibold ${darkMode ? "text-white" : "text-gray-900"}`}>{Number(payload[0].value || 0).toLocaleString()} admissions</p>
    </div>
  );
};

const AdmissionsChart = ({ data, darkMode }) => {
  const chartData = Array.isArray(data?.admissionsTrend) ? data.admissionsTrend : [];
  return (
    <ChartWrapper darkMode={darkMode} title="Admissions Analytics" subtitle="Monthly admission trends" badge={chartData.length ? "Live data" : "No data"}>
      {chartData.length === 0 ? (
        <div className={`h-full min-h-[250px] flex items-center justify-center text-sm ${darkMode ? "text-gray-400" : "text-gray-500"}`}>No admission records are available for the selected period.</div>
      ) : (
        <ResponsiveContainer width="100%" height="100%" minWidth={100} minHeight={250} initialDimension={{ width: 600, height: 250 }}>
          <AreaChart data={chartData} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
            <defs><linearGradient id="admissionsGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#ff6d34" stopOpacity={0.25} /><stop offset="100%" stopColor="#ff6d34" stopOpacity={0} /></linearGradient></defs>
            <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? "#3D3D3D" : "#E5E7EB"} vertical={false} />
            <XAxis dataKey="month" tick={{ fill: darkMode ? "#808080" : "#6B7280", fontSize: 12 }} axisLine={false} tickLine={false} dy={8} />
            <YAxis tick={{ fill: darkMode ? "#808080" : "#6B7280", fontSize: 12 }} axisLine={false} tickLine={false} width={48} />
            <Tooltip content={<CustomTooltip darkMode={darkMode} />} />
            <Area type="monotone" dataKey="admissions" stroke="#ff6d34" strokeWidth={2.5} fill="url(#admissionsGradient)" />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </ChartWrapper>
  );
};
export default AdmissionsChart;
