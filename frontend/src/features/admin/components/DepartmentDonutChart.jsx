
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  PieChart,
  Pie,
  Cell,
  Sector,
  Tooltip,
} from "recharts";
import SafeResponsiveContainer from "../../../components/common/SafeResponsiveContainer";
import { GraduationCap, ArrowUpRight } from "lucide-react";

const COLORS = [
  "#FF6B00",
  "#3B82F6",
  "#10B981",
  "#F59E0B",
  "#8B5CF6",
  "#EC4899",
  "#06B6D4",
];

const renderActiveShape = (props) => {
  const {
    cx,
    cy,
    innerRadius,
    outerRadius,
    startAngle,
    endAngle,
    fill,
  } = props;

  return (
    <g>
      <Sector
        cx={cx}
        cy={cy}
        innerRadius={innerRadius}
        outerRadius={outerRadius + 5}
        startAngle={startAngle}
        endAngle={endAngle}
        fill={fill}
      />
      <Sector
        cx={cx}
        cy={cy}
        startAngle={startAngle}
        endAngle={endAngle}
        innerRadius={outerRadius + 7}
        outerRadius={outerRadius + 10}
        fill={fill}
      />
    </g>
  );
};

const DepartmentDonutChart = ({ data = [], darkMode = false }) => {
  const navigate = useNavigate();
  const [activeIndex, setActiveIndex] = useState(0);

  const safeData = Array.isArray(data) ? data : [];

  const totalStudents = safeData.reduce(
    (acc, curr) => acc + (Number(curr.value) || 0),
    0
  );

  const onPieEnter = (_, index) => {
    setActiveIndex(index);
  };

  const activeItem = safeData[activeIndex] || safeData[0];

  const activePercentage =
    activeItem && totalStudents > 0
      ? Math.round((Number(activeItem.value) / totalStudents) * 100)
      : 0;

  return (
    <div
      className={`rounded-2xl border p-5 sm:p-6 shadow-sm transition-all duration-300 flex flex-col justify-between ${
        darkMode
          ? "bg-[#242424] border-[#383838]"
          : "bg-white border-gray-100"
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-orange-500/10 text-orange-500 border border-orange-500/20">
            <GraduationCap className="w-4 h-4" />
          </div>

          <div>
            <h2
              className={`text-base font-bold tracking-tight ${
                darkMode ? "text-white" : "text-gray-900"
              }`}
            >
              Talent by Specialization
            </h2>

            <p
              className={`text-xs ${
                darkMode ? "text-gray-400" : "text-gray-500"
              }`}
            >
              Academic department distribution
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate("/admin/students")}
            className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold text-orange-500 hover:text-orange-400 hover:underline transition cursor-pointer"
          >
            View Students
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>

          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-orange-500/10 text-orange-400 border border-orange-500/20">
            {safeData.length} Branches
          </span>
        </div>
      </div>

      {safeData.length === 0 ? (
        <div
          className={`flex items-center justify-center h-64 text-xs font-medium ${
            darkMode ? "text-gray-400" : "text-gray-500"
          }`}
        >
          No department records in candidate registry.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 items-start gap-5">

          {/* Donut Chart and Hover Details */}
          <div className="w-full min-w-0 flex flex-col items-center">

            {/* Donut Chart */}
            <div className="relative w-full h-[220px]">
              <SafeResponsiveContainer minWidth={100} minHeight={200}>
                <PieChart>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: darkMode ? "#242424" : "#FFFFFF",
                      borderColor: darkMode ? "#383838" : "#E5E7EB",
                      borderRadius: "12px",
                      color: darkMode ? "#FFFFFF" : "#111827",
                      fontSize: "12px",
                      boxShadow: "0 10px 25px -5px rgba(0,0,0,0.35)",
                      padding: "8px 12px",
                    }}
                    labelStyle={{
                      color: darkMode ? "#FFFFFF" : "#111827",
                      fontWeight: 600,
                      marginBottom: "4px",
                    }}
                    itemStyle={{
                      color: darkMode ? "#D1D5DB" : "#374151",
                      fontSize: "12px",
                      padding: 0,
                    }}
                    formatter={(val, name) => [
                      `${val} Candidates (${totalStudents > 0 ? Math.round((val / totalStudents) * 100) : 0}%)`,
                      name,
                    ]}
                  />
                  <Pie
                    activeIndex={activeIndex}
                    activeShape={renderActiveShape}
                    data={safeData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={78}
                    paddingAngle={3}
                    dataKey="value"
                    onMouseEnter={onPieEnter}
                    isAnimationActive={true}
                    animationDuration={1000}
                  >
                    {safeData.map((_, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={COLORS[index % COLORS.length]}
                        stroke={darkMode ? "#242424" : "#FFFFFF"}
                        strokeWidth={2}
                      />
                    ))}
                  </Pie>
                </PieChart>
              </SafeResponsiveContainer>

              {/* Center Label - Number Only */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <span
                  className={`text-2xl font-extrabold ${
                    darkMode ? "text-white" : "text-gray-900"
                  }`}
                >
                  {activeItem?.value ?? totalStudents}
                </span>
              </div>
            </div>

            {/* Hover Details - Below Donut */}
            <div
              className={`w-full mt-4 min-h-[58px] flex items-center justify-center px-4 py-3 rounded-xl border transition-all duration-200 ${
                darkMode
                  ? "bg-[#1E1E1E] border-[#383838]"
                  : "bg-orange-50/70 border-orange-100"
              }`}
            >
              {activeItem && (
                <div className="text-center min-w-0">
                  <p
                    className={`text-xs sm:text-sm font-semibold break-words ${
                      darkMode ? "text-white" : "text-gray-800"
                    }`}
                  >
                    <span
                      className="inline-block w-2 h-2 rounded-full mr-2"
                      style={{
                        backgroundColor:
                          COLORS[activeIndex % COLORS.length],
                      }}
                    />
                    {activeItem.name}
                  </p>

                  <p className="text-[11px] mt-1 text-gray-500">
                    {activeItem.value} Candidates ({activePercentage}%)
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Interactive Legend */}
          <div className="grid grid-cols-1 gap-1.5 w-full min-w-0">
            {safeData.slice(0, 6).map((item, index) => {
              const isHovered = activeIndex === index;

              const pct =
                totalStudents > 0
                  ? Math.round((item.value / totalStudents) * 100)
                  : 0;

              const color = COLORS[index % COLORS.length];

              return (
                <div
                  key={item.name}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => navigate("/admin/students")}
                  title={`Click to filter by ${item.name}`}
                  className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl transition cursor-pointer ${
                    isHovered
                      ? darkMode
                        ? "bg-[#1E1E1E] border border-orange-500/40"
                        : "bg-orange-50 border border-orange-200"
                      : darkMode
                      ? "hover:bg-[#1E1E1E]/50 border border-transparent"
                      : "hover:bg-gray-50 border border-transparent"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: color }}
                    />

                    <span
                      className={`text-xs font-medium truncate ${
                        isHovered
                          ? darkMode
                            ? "text-orange-400"
                            : "text-orange-700"
                          : darkMode
                          ? "text-gray-300"
                          : "text-gray-700"
                      }`}
                    >
                      {item.name}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-xs font-bold ${
                        darkMode ? "text-white" : "text-gray-900"
                      }`}
                    >
                      {item.value}
                    </span>

                    <span className="text-[10px] text-gray-400 font-medium">
                      ({pct}%)
                    </span>
                  </div>
                </div>
              );
            })}

            {safeData.length > 6 && (
              <p
                onClick={() => navigate("/admin/students")}
                className="text-[11px] text-center text-orange-500 hover:underline cursor-pointer pt-1"
              >
                +{safeData.length - 6} more specializations
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default DepartmentDonutChart;
