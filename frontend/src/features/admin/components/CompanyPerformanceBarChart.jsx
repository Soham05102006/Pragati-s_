
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import SafeResponsiveContainer from "../../../components/common/SafeResponsiveContainer";
import { Building2, ArrowUpRight } from "lucide-react";

const CompanyPerformanceBarChart = ({
  companies = [],
  darkMode = false,
}) => {
  const navigate = useNavigate();
  const [metricKey, setMetricKey] = useState("all");

  const safeData = Array.isArray(companies) ? companies : [];
  const displayData = safeData.slice(0, 7);

  const axisColor = darkMode ? "#9CA3AF" : "#6B7280";
  const gridColor = darkMode ? "#383838" : "#E5E7EB";

  const CompanyAxisTick = ({ x, y, payload }) => {
    const name = String(payload?.value || "");
    const maxLength = 15;
    const label =
      name.length > maxLength
        ? `${name.substring(0, maxLength - 1)}…`
        : name;

    return (
      <g transform={`translate(${x},${y})`}>
        <title>{name}</title>
        <text
          x={-8}
          y={4}
          textAnchor="end"
          fill={darkMode ? "#D1D5DB" : "#64748B"}
          fontSize={10}
          fontWeight={500}
        >
          {label}
        </text>
      </g>
    );
  };

  return (
    <div
      className={`w-full h-full min-w-0 flex flex-col overflow-hidden rounded-2xl border p-4 sm:p-5 lg:p-6 shadow-sm transition-all duration-300 ${
        darkMode
          ? "bg-[#242424] border-[#383838]"
          : "bg-white border-gray-100"
      }`}
    >
      {/* Header */}
      <div className="flex flex-col gap-4 mb-5">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 shrink-0 rounded-lg flex items-center justify-center bg-orange-500/10 text-orange-500 border border-orange-500/20">
            <Building2 className="w-4 h-4" />
          </div>

          <div className="min-w-0 flex-1">
            <h2
              className={`text-base sm:text-lg font-bold tracking-tight leading-snug ${
                darkMode ? "text-white" : "text-gray-900"
              }`}
            >
              Enterprise Hiring & Drive Load
            </h2>

            <p
              className={`text-xs mt-1 leading-relaxed ${
                darkMode ? "text-gray-400" : "text-gray-500"
              }`}
            >
              Active recruitment drives, candidate traction, and offers
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Metric Toggle */}
          <div
            className={`flex items-center gap-1 p-1 rounded-xl border max-w-full ${
              darkMode
                ? "bg-[#1E1E1E] border-[#383838]/60"
                : "bg-gray-100 border-gray-200"
            }`}
          >
            <button
              onClick={() => setMetricKey("all")}
              className={`px-3 py-2 text-[11px] sm:text-xs font-semibold rounded-lg transition cursor-pointer whitespace-nowrap ${
                metricKey === "all"
                  ? "bg-orange-500 text-white shadow-sm"
                  : darkMode
                  ? "text-gray-400 hover:text-white"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              All Metrics
            </button>

            <button
              onClick={() => setMetricKey("drives")}
              className={`px-3 py-2 text-[11px] sm:text-xs font-semibold rounded-lg transition cursor-pointer whitespace-nowrap ${
                metricKey === "drives"
                  ? "bg-orange-500 text-white shadow-sm"
                  : darkMode
                  ? "text-gray-400 hover:text-white"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              Drives Only
            </button>
          </div>

          <button
            onClick={() => navigate("/admin/companies")}
            className="inline-flex items-center gap-1 text-xs font-semibold text-orange-500 hover:text-orange-400 hover:underline transition cursor-pointer"
          >
            View Companies
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Chart */}
      {displayData.length === 0 ? (
        <div
          className={`flex items-center justify-center min-h-[260px] text-center text-xs font-medium ${
            darkMode ? "text-gray-400" : "text-gray-500"
          }`}
        >
          No enterprise drive activity recorded.
        </div>
      ) : (
        <div className="w-full min-w-0 h-[320px] sm:h-[340px]">
          <SafeResponsiveContainer minWidth={100} minHeight={280}>
            <BarChart
              data={displayData}
              layout="vertical"
              margin={{
                top: 8,
                right: 8,
                left: 0,
                bottom: 8,
              }}
              barCategoryGap="22%"
              barGap={2}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={gridColor}
                horizontal={false}
              />

              <XAxis
                type="number"
                stroke={axisColor}
                fontSize={10}
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                allowDecimals={false}
              />

              <YAxis
                type="category"
                dataKey="name"
                width={95}
                interval={0}
                tickLine={false}
                axisLine={false}
                tick={<CompanyAxisTick />}
              />

              <Tooltip
                cursor={{
                  fill: darkMode ? "#FFFFFF" : "#000000",
                  fillOpacity: 0.04,
                }}
                contentStyle={{
                  backgroundColor: darkMode ? "#242424" : "#FFFFFF",
                  borderColor: darkMode ? "#383838" : "#E5E7EB",
                  borderRadius: "12px",
                  color: darkMode ? "#FFFFFF" : "#111827",
                  fontSize: "12px",
                  boxShadow: "0 10px 25px -5px rgba(0,0,0,0.2)",
                  padding: "8px 12px",
                }}
                labelStyle={{
                  color: darkMode ? "#FFFFFF" : "#111827",
                  fontWeight: 600,
                  marginBottom: "4px",
                }}
              />

              <Legend
                verticalAlign="bottom"
                align="center"
                iconType="circle"
                iconSize={8}
                wrapperStyle={{
                  fontSize: "11px",
                  paddingTop: "12px",
                }}
              />

              {(metricKey === "all" || metricKey === "drives") && (
                <Bar
                  dataKey="activeDrives"
                  name="Active Drives"
                  fill="#FF6B00"
                  radius={[0, 5, 5, 0]}
                  barSize={10}
                  isAnimationActive
                  animationDuration={1000}
                />
              )}

              {metricKey === "all" && (
                <Bar
                  dataKey="totalApplicants"
                  name="Applicants"
                  fill="#3B82F6"
                  radius={[0, 5, 5, 0]}
                  barSize={10}
                  isAnimationActive
                  animationDuration={1000}
                />
              )}

              {metricKey === "all" && (
                <Bar
                  dataKey="totalHired"
                  name="Selected"
                  fill="#10B981"
                  radius={[0, 5, 5, 0]}
                  barSize={10}
                  isAnimationActive
                  animationDuration={1000}
                />
              )}
            </BarChart>
          </SafeResponsiveContainer>
        </div>
      )}
    </div>
  );
};

export default CompanyPerformanceBarChart;
