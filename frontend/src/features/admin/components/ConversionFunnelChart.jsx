import React from "react";
import { useNavigate } from "react-router-dom";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from "recharts";
import SafeResponsiveContainer from "../../../components/common/SafeResponsiveContainer";
import { ChevronRight, UserCheck, ArrowUpRight } from "lucide-react";

const ConversionFunnelChart = ({ funnel = [], darkMode = false }) => {
  const navigate = useNavigate();
  const safeFunnel = Array.isArray(funnel) && funnel.length > 0 ? funnel : [];

  if (safeFunnel.length === 0) {
    return (
      <div
        className={`flex items-center justify-center h-64 text-xs font-medium ${
          darkMode ? "text-gray-400" : "text-gray-500"
        }`}
      >
        No candidate pipeline funnel data available
      </div>
    );
  }

  // Enterprise orange gradient progression
  const barColors = [
    "#FF6B00", // Applied
    "#FF8533", // Screened
    "#FFA066", // Shortlisted
    "#FFB885", // Interviewed
    "#10B981", // Selected (Emerald achievement)
  ];

  const totalApplied = safeFunnel[0]?.count || 1;

  return (
    <div className="w-full flex flex-col justify-between h-full">
      {/* Visual Stepper / Conversion Indicators */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2 mb-4">
        {safeFunnel.map((item, index) => {
          const conversionRate = totalApplied > 0 ? Math.round((item.count / totalApplied) * 100) : 0;
          const isSelectedStage = index === safeFunnel.length - 1;

          return (
            <div
              key={item.stage}
              onClick={() => navigate("/admin/students")}
              title="Click to view candidate records"
              className={`p-2 sm:p-2.5 rounded-xl border box-border min-w-0 overflow-hidden transition-all duration-200 cursor-pointer hover:border-orange-500/50 ${
                darkMode
                  ? "bg-[#1E1E1E] border-[#383838]"
                  : "bg-gray-50 border-gray-100 hover:bg-orange-50/30"
              } ${isSelectedStage ? "ring-1 ring-emerald-500/50" : ""}`}
            >
              <div className="flex items-center justify-between text-[11px] font-medium text-gray-400 min-w-0">
                <span className="truncate min-w-0">{item.stage}</span>
                {isSelectedStage ? (
                  <UserCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0 ml-1" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-gray-500 shrink-0 ml-1" />
                )}
              </div>

              <div className="mt-1 flex items-center justify-between gap-1 min-w-0">
                <span
                  className={`text-base sm:text-lg font-bold truncate min-w-0 ${
                    isSelectedStage
                      ? "text-emerald-400"
                      : darkMode
                      ? "text-white"
                      : "text-gray-900"
                  }`}
                >
                  {item.count}
                </span>

                <span
                  className={`text-[9px] sm:text-[10px] font-bold px-1 py-0.5 rounded shrink-0 leading-tight ${
                    isSelectedStage
                      ? "bg-emerald-500/10 text-emerald-400"
                      : "bg-orange-500/10 text-orange-400"
                  }`}
                >
                  {conversionRate}%
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Bar Funnel */}
      <div className="w-full h-[220px] min-w-0">
        <SafeResponsiveContainer minWidth={100} minHeight={200}>
          <BarChart
            data={safeFunnel}
            layout="vertical"
            margin={{ top: 5, right: 25, left: 0, bottom: 5 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke={darkMode ? "#333333" : "#F3F4F6"}
              horizontal={false}
            />
            <XAxis
              type="number"
              stroke={darkMode ? "#9CA3AF" : "#6B7280"}
              fontSize={11}
              tickLine={false}
              allowDecimals={false}
            />
            <YAxis
              type="category"
              dataKey="stage"
              stroke={darkMode ? "#9CA3AF" : "#6B7280"}
              fontSize={11}
              tickLine={false}
              width={80}
            />
            <Tooltip
              cursor={{ fill: "transparent" }}
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  const data = payload[0].payload;
                  const count = data.count;
                  const pct = totalApplied > 0 ? Math.round((count / totalApplied) * 100) : 0;
                  return (
                    <div
                      className={`px-3 py-2 rounded-xl border text-xs shadow-xl ${
                        darkMode
                          ? "bg-[#242424] border-[#383838] text-white"
                          : "bg-white border-gray-200 text-gray-900"
                      }`}
                    >
                      <p className={`font-semibold text-xs mb-0.5 ${darkMode ? "text-white" : "text-gray-900"}`}>
                        {data.stage}
                      </p>
                      <p className={`text-[11px] ${darkMode ? "text-gray-300" : "text-gray-600"}`}>
                        <span className="font-bold text-orange-400">{count}</span> Candidates
                        <span className="text-gray-400 ml-1">({pct}% of pipeline)</span>
                      </p>
                    </div>
                  );
                }
                return null;
              }}
            />
            <Bar
              dataKey="count"
              radius={[0, 8, 8, 0]}
              barSize={18}
              isAnimationActive={true}
              animationDuration={1100}
              activeBar={{ fillOpacity: 0.82, stroke: "none" }}
            >
              {safeFunnel.map((_, index) => (
                <Cell
                  key={index}
                  fill={barColors[index % barColors.length]}
                />
              ))}
            </Bar>
          </BarChart>
        </SafeResponsiveContainer>
      </div>

      {/* Footer Navigation */}
      <div className="pt-2 border-t flex justify-end items-center mt-2 border-dashed border-gray-200 dark:border-gray-800">
        <button
          onClick={() => navigate("/admin/students")}
          className="inline-flex items-center gap-1 text-xs font-semibold text-orange-500 hover:text-orange-400 hover:underline transition cursor-pointer"
        >
          View Talent Pipeline <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

export default ConversionFunnelChart;
