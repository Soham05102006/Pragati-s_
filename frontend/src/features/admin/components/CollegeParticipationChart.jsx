import React from "react";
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
import { GraduationCap, ArrowUpRight } from "lucide-react";

const CollegeParticipationChart = ({ colleges = [], darkMode = false }) => {
  const navigate = useNavigate();
  const safeData = Array.isArray(colleges) && colleges.length > 0 ? colleges : [];

  return (
    <div
      className={`rounded-2xl border p-5 sm:p-6 shadow-sm transition-all duration-300 ${
        darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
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
              College Participation & Enrollment
            </h2>
            <p
              className={`text-xs ${
                darkMode ? "text-gray-400" : "text-gray-500"
              }`}
            >
              Registered talent pool vs campus hiring drive participation
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => navigate("/admin/colleges")}
            className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold text-orange-500 hover:text-orange-400 hover:underline transition whitespace-nowrap cursor-pointer"
          >
            View Colleges <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-orange-500/10 text-orange-400 border border-orange-500/20 whitespace-nowrap">
            {safeData.length} Campus Partners
          </span>
        </div>
      </div>

      {safeData.length === 0 ? (
        <div
          className={`flex items-center justify-center h-64 text-xs font-medium ${
            darkMode ? "text-gray-400" : "text-gray-500"
          }`}
        >
          No college records available.
        </div>
      ) : (
        <div className="w-full h-[300px] min-w-0">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart
              data={safeData}
              margin={{ top: 10, right: 20, left: -10, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={darkMode ? "#333333" : "#F3F4F6"}
                vertical={false}
              />
              <XAxis
                dataKey="name"
                stroke={darkMode ? "#9CA3AF" : "#6B7280"}
                fontSize={11}
                tickLine={false}
                tickFormatter={(name) =>
                  typeof name === "string" && name.length > 14
                    ? `${name.substring(0, 12)}…`
                    : name
                }
              />
              <YAxis
                stroke={darkMode ? "#9CA3AF" : "#6B7280"}
                fontSize={11}
                tickLine={false}
                allowDecimals={false}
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

              <Bar
                dataKey="totalStudents"
                name="Total Enrolled"
                fill="#FF6B00"
                radius={[6, 6, 0, 0]}
                barSize={20}
                isAnimationActive={true}
                animationDuration={1000}
                activeBar={{ fillOpacity: 0.82, stroke: "none" }}
              />

              <Bar
                dataKey="participants"
                name="Participating"
                fill="#3B82F6"
                radius={[6, 6, 0, 0]}
                barSize={20}
                isAnimationActive={true}
                animationDuration={1000}
                activeBar={{ fillOpacity: 0.82, stroke: "none" }}
              />

              <Bar
                dataKey="selected"
                name="Selected"
                fill="#10B981"
                radius={[6, 6, 0, 0]}
                barSize={20}
                isAnimationActive={true}
                animationDuration={1000}
                activeBar={{ fillOpacity: 0.82, stroke: "none" }}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};

export default CollegeParticipationChart;

