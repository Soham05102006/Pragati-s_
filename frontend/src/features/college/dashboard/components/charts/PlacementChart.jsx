import {
  Area,
  AreaChart,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import SafeResponsiveContainer from "../../../../../components/common/SafeResponsiveContainer";

import ChartWrapper from "./ChartWrapper";

const CustomTooltip = ({ active, payload, label, darkMode }) => {
  if (!active || !payload?.length) return null;

  return (
    <div className={`rounded-xl border px-3 py-2.5 shadow-xl ${
      darkMode
        ? "border-blue-300/20 bg-[#0D1B31] text-white"
        : "border-blue-100 bg-white text-slate-800"
    }`}>
      <p className={`mb-1 text-[11px] ${
        darkMode ? "text-blue-100/55" : "text-slate-500"
      }`}>
        {label}
      </p>
      <p className="text-sm font-bold">
        {Number(payload[0].value || 0).toLocaleString()}{" "}
        <span className={`font-normal ${
          darkMode ? "text-blue-100/55" : "text-slate-500"
        }`}>
          students placed
        </span>
      </p>
    </div>
  );
};

const PlacementChart = ({ data, darkMode }) => {
  // Preserve the actual department-wise placement data.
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
        <div className={`flex h-full items-center justify-center px-5 text-center text-sm ${
          darkMode ? "text-blue-100/45" : "text-slate-500"
        }`}>
          No placement records are available for this college yet.
        </div>
      ) : (
        <SafeResponsiveContainer minWidth={100} minHeight={220}>
          <AreaChart
            data={chartData}
            margin={{ top: 15, right: 12, left: -18, bottom: 2 }}
          >
            <defs>
              <linearGradient id="placementWaveGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#38BDF8" stopOpacity={0.42} />
                <stop offset="75%" stopColor="#2563EB" stopOpacity={0.10} />
                <stop offset="100%" stopColor="#2563EB" stopOpacity={0.01} />
              </linearGradient>
            </defs>

            <CartesianGrid
              strokeDasharray="4 5"
              stroke={darkMode ? "#294363" : "#DCE8F8"}
              vertical={false}
            />

            <XAxis
              dataKey="month"
              interval={0}
              tick={{ fill: darkMode ? "#9FB4D0" : "#718096", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              tickMargin={12}
            />

            <YAxis
              allowDecimals={false}
              tick={{ fill: darkMode ? "#9FB4D0" : "#718096", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={42}
            />

            <Tooltip content={<CustomTooltip darkMode={darkMode} />} />

            <Area
              type="natural"
              dataKey="placements"
              stroke="#38BDF8"
              strokeWidth={3}
              fill="url(#placementWaveGradient)"
              activeDot={{
                r: 6,
                stroke: darkMode ? "#10213B" : "#FFFFFF",
                strokeWidth: 3,
                fill: "#38BDF8",
              }}
              dot={{ r: 3, fill: "#38BDF8", strokeWidth: 0 }}
            />
          </AreaChart>
        </SafeResponsiveContainer>
      )}
    </ChartWrapper>
  );
};

export default PlacementChart;
