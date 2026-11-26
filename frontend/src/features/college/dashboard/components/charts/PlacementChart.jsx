import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import ChartWrapper from "./ChartWrapper";

const CustomTooltip = ({ active, payload, label, darkMode }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className={`rounded-lg border px-3 py-2 shadow-lg ${
      darkMode ? "bg-[#2D2D2D] border-[#3D3D3D]" : "bg-white border-gray-200"
    }`}>
      <p className={`text-xs font-medium ${darkMode ? "text-gray-400" : "text-gray-500"}`}>{label}</p>
      <p className={`text-sm font-semibold ${darkMode ? "text-white" : "text-gray-900"}`}>
        {Number(payload[0].value || 0).toLocaleString()}{" "}
        <span className={`font-normal ${darkMode ? "text-gray-400" : "text-gray-500"}`}>students placed</span>
      </p>
    </div>
  );
};

const PlacementChart = ({ data, darkMode }) => {
  // This endpoint currently supplies department-wise placement totals, not a
  // monthly time series. Label the actual grouping honestly; never fabricate months.
  const chartData = Array.isArray(data?.placementTrends)
    ? data.placementTrends
        .filter((item) => Number.isFinite(Number(item.placements)))
        .map((item) => ({
          month: item.name ?? item.month ?? "Unspecified",
          placements: Number(item.placements),
        }))
    : [];

  return (
    <ChartWrapper
      darkMode={darkMode}
      title="Placement Analytics"
      subtitle="Recorded placements by department"
      badge={chartData.length ? "Live data" : "No data"}
    >
      {chartData.length === 0 ? (
        <div className={`h-full min-h-[250px] flex items-center justify-center text-sm ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
          No placement records are available for this college yet.
        </div>
      ) : (
        <ResponsiveContainer width="100%" height="100%" minWidth={100} minHeight={250}>
          <BarChart data={chartData} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? "#3D3D3D" : "#E5E7EB"} vertical={false} />
            <XAxis interval={0} dataKey="month" tick={{ fill: darkMode ? "#808080" : "#6B7280", fontSize: 12 }} axisLine={false} tickLine={false} dy={8} />
            <YAxis allowDecimals={false} tick={{ fill: darkMode ? "#808080" : "#6B7280", fontSize: 12 }} axisLine={false} tickLine={false} width={48} />
            <Tooltip content={<CustomTooltip darkMode={darkMode} />} cursor={{ fill: darkMode ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)" }} />
            <Bar dataKey="placements" fill="#00bea3" radius={[6, 6, 0, 0]} maxBarSize={56} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </ChartWrapper>
  );
};

export default PlacementChart;
