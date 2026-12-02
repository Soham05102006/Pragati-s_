import {
  Area, AreaChart, CartesianGrid, Tooltip, XAxis, YAxis,
} from "recharts";
import SafeResponsiveContainer from "../../../../../components/common/SafeResponsiveContainer";
import ChartWrapper from "./ChartWrapper";

const RevenueTooltip = ({ active, payload, label, darkMode }) => {
  if (!active || !payload?.length) return null;

  return (
    <div className={`rounded-xl border px-3 py-2.5 shadow-xl ${
      darkMode ? "border-blue-300/20 bg-[#0D1B31] text-white" : "border-blue-100 bg-white text-slate-800"
    }`}>
      <p className={`mb-1 text-[11px] ${darkMode ? "text-blue-100/55" : "text-slate-500"}`}>{label}</p>
      <p className="text-sm font-bold">
        {"\u20B9"}{Number(payload[0].value || 0).toLocaleString("en-IN")}
      </p>
    </div>
  );
};

const RevenueChart = ({ data, darkMode }) => {
  const rawRevenue = Array.isArray(data?.monthlyRevenue) ? data.monthlyRevenue : [];

  const chartData = rawRevenue.map((item, index) => {
    const label = item?.month ?? item?.period ?? item?.label ?? item?.date ?? item?.name ?? `Period ${index + 1}`;
    const amount = item?.revenue ?? item?.amount ?? item?.totalRevenue ?? item?.value;
    return { month: String(label), revenue: Number(amount) };
  }).filter((item) => Number.isFinite(item.revenue));

  const available = data?.unavailable !== true && chartData.length > 0;
  const total = Number(data?.totalRevenue);

  return (
    <ChartWrapper
      darkMode={darkMode}
      title="Revenue Analytics"
      subtitle="Institutional revenue tracking"
      badge={available ? "Live data" : "Unavailable"}
    >
      {available ? (
        <div className="flex h-full min-h-0 flex-col">
          {Number.isFinite(total) && (
            <div className="mb-2 flex items-baseline gap-2 px-1">
              <span className={`text-2xl font-extrabold tracking-tight ${darkMode ? "text-white" : "text-slate-800"}`}>
                {"\u20B9"}{total.toLocaleString("en-IN")}
              </span>
              <span className={`text-[11px] ${darkMode ? "text-blue-100/45" : "text-slate-500"}`}>
                Total recorded revenue
              </span>
            </div>
          )}
          <div className="min-h-0 flex-1">
            <SafeResponsiveContainer minWidth={100} minHeight={180}>
              <AreaChart data={chartData} margin={{ top: 10, right: 12, left: -18, bottom: 2 }}>
                <defs>
                  <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#34D399" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#34D399" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="4 5" stroke={darkMode ? "#294363" : "#DCE8F8"} vertical={false} />
                <XAxis dataKey="month" tick={{ fill: darkMode ? "#9FB4D0" : "#718096", fontSize: 11 }} axisLine={false} tickLine={false} tickMargin={10} />
                <YAxis tick={{ fill: darkMode ? "#9FB4D0" : "#718096", fontSize: 11 }} axisLine={false} tickLine={false} width={54} />
                <Tooltip content={<RevenueTooltip darkMode={darkMode} />} />
                <Area type="natural" dataKey="revenue" stroke="#34D399" strokeWidth={3} fill="url(#revenueGradient)" activeDot={{ r: 5 }} />
              </AreaChart>
            </SafeResponsiveContainer>
          </div>
        </div>
      ) : (
        <div className={`flex h-full flex-col items-center justify-center px-5 text-center ${
          darkMode ? "text-blue-100/50" : "text-slate-500"
        }`}>
          <div className={`mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border ${
            darkMode ? "border-blue-300/15 bg-blue-300/10 text-blue-200" : "border-blue-100 bg-blue-50 text-blue-600"
          }`}>
            <span className="text-xl font-bold">{"\u20B9"}</span>
          </div>
          <p className="max-w-md text-sm">
            {data?.message || "Revenue tracking is not configured for this college. No sample figures are shown."}
          </p>
        </div>
      )}
    </ChartWrapper>
  );
};

export default RevenueChart;
