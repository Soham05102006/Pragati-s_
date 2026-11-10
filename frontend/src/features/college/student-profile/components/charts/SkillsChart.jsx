import React from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell
} from "recharts";

const LEVEL_SCORES = {
  Expert: 95,
  Intermediate: 70,
  Beginner: 45
};

const LEVEL_COLORS = {
  Expert: "#8B5CF6", // Violet
  Intermediate: "#3B82F6", // Blue
  Beginner: "#9CA3AF" // Gray
};

const CustomTooltip = ({ active, payload, darkMode }) => {
  if (!active || !payload?.length) return null;
  const data = payload[0].payload;
  return (
    <div className={`rounded-lg border p-2 shadow-lg ${darkMode ? 'border-[#3D3D3D] bg-[#2D2D2D]' : 'border-gray-200 bg-white'}`}>
      <p className={`text-xs font-semibold ${darkMode ? 'text-white' : 'text-gray-800'}`}>{data.name}</p>
      <p className={`text-xs font-medium ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
        Proficiency: <span className="font-bold" style={{ color: data.color }}>{data.level}</span>
      </p>
    </div>
  );
};

export const SkillsChart = ({ technicalSkills = [], darkMode }) => {
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => {
    const timer = setTimeout(() => setMounted(true), 50);
    return () => clearTimeout(timer);
  }, []);

  const safeList = Array.isArray(technicalSkills) ? technicalSkills : [];
  const chartData = safeList.map((skill) => {
    const name = typeof skill === "string" ? skill : (skill?.name || "");
    const level = typeof skill === "object" && skill?.level ? skill.level : "Intermediate";
    return {
      name,
      score: LEVEL_SCORES[level] || 50,
      level,
      color: LEVEL_COLORS[level] || "#3B82F6"
    };
  }).filter((s) => s.name);

  return (
    <div className={`rounded-2xl border p-5 shadow-[0_4px_20px_rgba(0,0,0,0.015)] ${darkMode ? 'bg-[#2D2D2D] border-[#3D3D3D]' : 'bg-white border-gray-100'}`}>
      <div className="mb-4">
        <h3 className={`text-sm font-bold ${darkMode ? 'text-white' : 'text-gray-800'}`}>Skill Proficiency</h3>
        <p className="text-xs text-gray-400">Technical skills rating comparison</p>
      </div>
      <div className="h-64 w-full min-w-0">
        {chartData.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-gray-400">
            No technical skills available
          </div>
        ) : mounted ? (
          <ResponsiveContainer width="100%" height={250} debounce={50} minWidth={100} minHeight={250}>
            <BarChart
              data={chartData}
              margin={{ top: 10, right: 10, left: -25, bottom: 0 }}
            >
              <XAxis
                dataKey="name"
                tick={{ fill: "#9CA3AF", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                domain={[0, 100]}
                tick={false}
                axisLine={false}
                tickLine={false}
                width={20}
              />
              <Tooltip content={<CustomTooltip darkMode={darkMode} />} cursor={{ fill: darkMode ? "#3D3D3D" : "#F3F4F6", opacity: 0.4 }} />
              <Bar dataKey="score" radius={[4, 4, 0, 0]} barSize={24}>
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-64 w-full" />
        )}
      </div>
    </div>
  );
};

export default SkillsChart;
