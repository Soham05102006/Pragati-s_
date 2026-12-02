import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Sector,
} from "recharts";
import SafeResponsiveContainer from "../../../components/common/SafeResponsiveContainer";
import { Users2, ArrowUpRight } from "lucide-react";

const STAKEHOLDER_COLORS = {
  Student: "#FF6B00",
  Mentor: "#10B981",
  Company: "#3B82F6",
  College: "#8B5CF6",
  Admin: "#64748B",
};

const STAKEHOLDER_ROUTES = {
  Student: "/admin/students",
  Mentor: "/admin/mentors",
  Company: "/admin/companies",
  College: "/admin/colleges",
  Admin: "/admin/profile",
};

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

const StakeholderPieChart = ({ data = [], darkMode = false }) => {
  const navigate = useNavigate();
  const [activeIndex, setActiveIndex] = useState(0);

  const safeData = Array.isArray(data) && data.length > 0 ? data : [];
  const totalUsers = safeData.reduce((acc, curr) => acc + (curr.value || 0), 0);

  const onPieEnter = (_, index) => {
    setActiveIndex(index);
  };

  const activeItem = safeData[activeIndex] || safeData[0];

  return (
    <div
      className={`rounded-2xl border p-5 sm:p-6 shadow-sm transition-all duration-300 flex flex-col justify-between ${
        darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-orange-500/10 text-orange-500 border border-orange-500/20">
            <Users2 className="w-4 h-4" />
          </div>
          <div>
            <h2
              className={`text-base font-bold tracking-tight ${
                darkMode ? "text-white" : "text-gray-900"
              }`}
            >
              Ecosystem Composition
            </h2>
            <p
              className={`text-xs ${
                darkMode ? "text-gray-400" : "text-gray-500"
              }`}
            >
              Active stakeholder distribution
            </p>
          </div>
        </div>

        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-orange-500/10 text-orange-400 border border-orange-500/20">
          {totalUsers} Accounts
        </span>
      </div>

      {safeData.length === 0 ? (
        <div
          className={`flex items-center justify-center h-64 text-xs font-medium ${
            darkMode ? "text-gray-400" : "text-gray-500"
          }`}
        >
          No user registry records available.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 items-center gap-4">
          {/* Centered Donut Visualization */}
          <div className="relative w-full min-w-0 h-[220px]">
            <SafeResponsiveContainer minWidth={100} minHeight={200}>
              <PieChart>
                <Pie
                  activeIndex={activeIndex}
                  activeShape={renderActiveShape}
                  data={safeData}
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={76}
                  paddingAngle={3}
                  dataKey="value"
                  nameKey="name"
                  onMouseEnter={onPieEnter}
                  isAnimationActive={true}
                  animationDuration={1000}
                >
                  {safeData.map((entry) => (
                    <Cell
                      key={`cell-${entry.name}`}
                      fill={STAKEHOLDER_COLORS[entry.name] || "#FF6B00"}
                      stroke={darkMode ? "#242424" : "#FFFFFF"}
                      strokeWidth={2}
                    />
                  ))}
                </Pie>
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
                    `${val} Accounts (${totalUsers > 0 ? Math.round((val / totalUsers) * 100) : 0}%)`,
                    name,
                  ]}
                />
              </PieChart>
            </SafeResponsiveContainer>

            {/* Centered Dynamic Focus Counter */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span
                className={`text-xl font-extrabold transition-all duration-200 ${
                  darkMode ? "text-white" : "text-gray-900"
                }`}
              >
                {activeItem?.value || totalUsers}
              </span>
              <span className="text-[10px] uppercase font-bold tracking-wider text-gray-400 max-w-[85px] text-center truncate">
                {activeItem?.name || "Total"}
              </span>
            </div>
          </div>

          {/* Interactive Role Navigation Pills without internal scrollbars */}
          <div className="grid grid-cols-1 gap-1.5">
            {safeData.map((item, index) => {
              const isHovered = activeIndex === index;
              const pct = totalUsers > 0 ? Math.round((item.value / totalUsers) * 100) : 0;
              const color = STAKEHOLDER_COLORS[item.name] || "#FF6B00";
              const targetRoute = STAKEHOLDER_ROUTES[item.name] || "/admin/students";

              return (
                <div
                  key={item.name}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => navigate(targetRoute)}
                  title={`Navigate to ${item.name} directory`}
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
                      {item.name}s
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
                    <ArrowUpRight className="w-3 h-3 text-gray-400 opacity-60" />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default StakeholderPieChart;

