import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import SafeResponsiveContainer from "../../../../../components/common/SafeResponsiveContainer";
import { EmptyState } from "../common/EmptyState";
import { headingText, subtleText } from "../../utils/analyticsHelpers";

const CustomTooltip = ({ active, payload, label, darkMode }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className={`rounded-lg border px-3 py-2 shadow-lg ${
      darkMode ? "bg-[#0D1119] border-[#1F2A3D]" : "bg-white border-gray-200"
    }`}>
      <p className={`text-xs font-medium ${subtleText(darkMode)}`}>{label}</p>
      <p className={`text-sm font-semibold ${headingText(darkMode)}`}>
        {payload[0].value} <span className={`font-normal ${subtleText(darkMode)}`}>hired</span>
      </p>
    </div>
  );
};

export const HiringTrendChart = ({ data = [], darkMode = false }) => {
  if (!data || data.length === 0) return <EmptyState message="No hiring history tracked" darkMode={darkMode} />;
  return (
    <div className={`p-5 rounded-2xl border shadow-[0_4px_20px_rgba(0,0,0,0.02)] ${
      darkMode ? "bg-[#0D1119] border-[#1F2A3D]" : "bg-white border-gray-100"
    }`}>
      <h4 className={`text-xs font-bold uppercase tracking-wider mb-3 ${subtleText(darkMode)}`}>Hiring Trajectory</h4>
      <div className="w-full h-[220px] min-w-0">
        <SafeResponsiveContainer minWidth={100} minHeight={220}>
          <LineChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? "#1F2A3D" : "#F3F4F6"} vertical={false} />
            <XAxis dataKey="month" fontSize={11} tickLine={false} axisLine={false} stroke={darkMode ? "#6B7280" : "#9CA3AF"} />
            <YAxis fontSize={11} tickLine={false} axisLine={false} stroke={darkMode ? "#6B7280" : "#9CA3AF"} />
            <Tooltip content={<CustomTooltip darkMode={darkMode} />} cursor={{ stroke: "#8FB4F5", strokeWidth: 1, strokeDasharray: "4 4" }} />
            <Line type="monotone" dataKey="hired" stroke="#8FB4F5" strokeWidth={2.5} dot={{ r: 4, fill: "#8FB4F5", stroke: darkMode ? "#0D1119" : "#fff", strokeWidth: 2 }} activeDot={{ r: 6, fill: "#8FB4F5", stroke: darkMode ? "#0D1119" : "#fff", strokeWidth: 2 }} />
          </LineChart>
        </SafeResponsiveContainer>
      </div>
    </div>
  );
};
