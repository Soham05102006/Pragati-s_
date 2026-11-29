import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { Building2, ArrowUpRight } from "lucide-react";

const CompanyPerformanceBarChart = ({ companies = [], darkMode = false }) => {
  const navigate = useNavigate();
  const [metricKey, setMetricKey] = useState("all");

  const safeData = Array.isArray(companies) && companies.length > 0 ? companies : [];

  // Filter or show top companies
  const displayData = safeData.slice(0, 7);

  return (
    <div
      className={`rounded-2xl border p-5 sm:p-6 shadow-sm transition-all duration-300 ${
        darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"
      }`}
    >
      <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between mb-6">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-orange-500/10 text-orange-500 border border-orange-500/20">
            <Building2 className="w-4 h-4" />
          </div>
          <div>
            <h2
              className={`text-base font-bold tracking-tight ${
                darkMode ? "text-white" : "text-gray-900"
              }`}
            >
              Enterprise Hiring & Drive Load
            </h2>
            <p
              className={`text-xs ${
                darkMode ? "text-gray-400" : "text-gray-500"
              }`}
            >
              Active recruitment drives, candidate traction, and offers
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => navigate("/admin/companies")}
            className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold text-orange-500 hover:text-orange-400 hover:underline transition whitespace-nowrap cursor-pointer"
          >
            View Companies <ArrowUpRight className="w-3.5 h-3.5" />
          </button>

          {/* View toggles */}
          <div
            className={`flex items-center gap-1 p-1 rounded-xl border ${
              darkMode
                ? "bg-[#1E1E1E] border-[#383838]/60"
                : "bg-gray-100 border-gray-200"
            }`}
          >
            <button
              onClick={() => setMetricKey("all")}
              className={`px-3 py-1 text-xs font-semibold rounded-lg transition whitespace-nowrap cursor-pointer ${
                metricKey === "all"
                  ? "bg-orange-500 text-white shadow-sm shadow-orange-500/25"
                  : darkMode
                  ? "text-gray-400 hover:text-white"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              All Metrics
            </button>
            <button
              onClick={() => setMetricKey("drives")}
              className={`px-3 py-1 text-xs font-semibold rounded-lg transition whitespace-nowrap cursor-pointer ${
                metricKey === "drives"
                  ? "bg-orange-500 text-white shadow-sm shadow-orange-500/25"
                  : darkMode
                  ? "text-gray-400 hover:text-white"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              Drives Only
            </button>
          </div>
        </div>
      </div>

      {displayData.length === 0 ? (
        <div
          className={`flex items-center justify-center h-64 text-xs font-medium ${
            darkMode ? "text-gray-400" : "text-gray-500"
          }`}
        >
          No enterprise drive activity recorded.
        </div>
      ) : (
        <div className="w-full h-[300px] min-w-0">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart
              data={displayData}
              layout="vertical"
              margin={{ top: 10, right: 20, left: 10, bottom: 0 }}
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
                dataKey="name"
                stroke={darkMode ? "#9CA3AF" : "#6B7280"}
                fontSize={11}
                tickLine={false}
                width={110}
                tickFormatter={(name) =>
                  typeof name === "string" && name.length > 15
                    ? `${name.substring(0, 13)}…`
                    : name
                }
              />
              <Tooltip
                cursor={{ fill: "transparent" }}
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
              />
              <Legend
                wrapperStyle={{
                  fontSize: "12px",
                  paddingTop: "12px",
                }}
              />

              {(metricKey === "all" || metricKey === "drives") && (
                <Bar
                  dataKey="activeDrives"
                  name="Active Drives"
                  fill="#FF6B00"
                  radius={[0, 6, 6, 0]}
                  barSize={12}
                  isAnimationActive={true}
                  animationDuration={1000}
                  activeBar={{ fillOpacity: 0.82, stroke: "none" }}
                />
              )}

              {metricKey === "all" && (
                <Bar
                  dataKey="totalApplicants"
                  name="Applicants"
                  fill="#3B82F6"
                  radius={[0, 6, 6, 0]}
                  barSize={12}
                  isAnimationActive={true}
                  animationDuration={1000}
                  activeBar={{ fillOpacity: 0.82, stroke: "none" }}
                />
              )}

              {metricKey === "all" && (
                <Bar
                  dataKey="totalHired"
                  name="Selected"
                  fill="#10B981"
                  radius={[0, 6, 6, 0]}
                  barSize={12}
                  isAnimationActive={true}
                  animationDuration={1000}
                  activeBar={{ fillOpacity: 0.82, stroke: "none" }}
                />
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};

export default CompanyPerformanceBarChart;

