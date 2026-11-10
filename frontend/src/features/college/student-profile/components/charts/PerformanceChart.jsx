import React from "react";
import {
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer
} from "recharts";

const CustomTooltip = ({ active, payload, label, darkMode }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className={`rounded-lg border p-2.5 shadow-lg ${darkMode ? 'border-[#3D3D3D] bg-[#2D2D2D]' : 'border-gray-200 bg-white'}`}>
      <p className={`text-xs font-semibold ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>Semester {label}</p>
      <p className={`text-sm font-bold ${darkMode ? 'text-[#ff6d34]' : 'text-indigo-600'}`}>
        SGPA: <span className={`${darkMode ? 'text-white' : 'text-gray-900'}`}>{payload[0].value.toFixed(2)}</span>
      </p>
    </div>
  );
};

export const PerformanceChart = ({ data = [], darkMode }) => {
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => {
    const timer = setTimeout(() => setMounted(true), 50);
    return () => clearTimeout(timer);
  }, []);

  const chartData = data.map((item) => ({
    semester: item.semester,
    sgpa: parseFloat(item.sgpa)
  }));

  return (
    <div className={`rounded-2xl border p-5 shadow-[0_4px_20px_rgba(0,0,0,0.015)] ${darkMode ? 'bg-[#2D2D2D] border-[#3D3D3D]' : 'bg-white border-gray-100'}`}>
      <div className="mb-4">
        <h3 className={`text-sm font-bold ${darkMode ? 'text-white' : 'text-gray-800'}`}>SGPA Trend</h3>
        <p className="text-xs text-gray-400">Semester-wise academic score trajectory</p>
      </div>
      <div className="h-64 w-full min-w-0">
        {chartData.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-gray-400">
            No semester data available
          </div>
        ) : mounted ? (
          <ResponsiveContainer width="100%" height={250} debounce={50} minWidth={100} minHeight={250}>
            <LineChart
              data={chartData}
              margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? "#3D3D3D" : "#F3F4F6"} vertical={false} />
              <XAxis
                dataKey="semester"
                tick={{ fill: "#9CA3AF", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                dy={6}
              />
              <YAxis
                domain={[0, 10]}
                tick={{ fill: "#9CA3AF", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={40}
              />
              <Tooltip content={<CustomTooltip darkMode={darkMode} />} />
              <Line
                type="monotone"
                dataKey="sgpa"
                stroke="#ff6d34"
                strokeWidth={3}
                dot={{ r: 4, fill: "#ff6d34", strokeWidth: 2, stroke: darkMode ? "#2D2D2D" : "#fff" }}
                activeDot={{ r: 6, strokeWidth: 2, stroke: "#fff" }}
              />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-64 w-full" />
        )}
      </div>
    </div>
  );
};

export default PerformanceChart;
