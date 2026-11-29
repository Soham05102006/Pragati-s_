import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { TrendingUp, ArrowUpRight } from "lucide-react";

const ActivityTrendsChart = ({ trends = [], darkMode = false, timeRange, setTimeRange }) => {
  const navigate = useNavigate();
  const [activeSeries, setActiveSeries] = useState({
    drives: true,
    applications: true,
    candidates: true,
  });

  const toggleSeries = (key) => {
    setActiveSeries((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const safeData = Array.isArray(trends) && trends.length > 0 ? trends : [];

  const timeRanges = [
    { label: "7 Days", value: "7d" },
    { label: "30 Days", value: "30d" },
    { label: "90 Days", value: "90d" },
    { label: "1 Year", value: "1y" },
    { label: "All Time", value: "all" },
  ];

  return (
    <div
      className={`rounded-2xl border p-5 sm:p-6 shadow-sm transition-all duration-300 ${
        darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"
      }`}
    >
      {/* Chart Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-orange-500/10 text-orange-500 border border-orange-500/20">
              <TrendingUp className="w-4 h-4" />
            </div>
            <h2
              className={`text-lg font-bold tracking-tight ${
                darkMode ? "text-white" : "text-gray-900"
              }`}
            >
              Recruitment & Candidate Activity Trends
            </h2>
          </div>
          <p
            className={`text-xs mt-1 ${
              darkMode ? "text-gray-400" : "text-gray-500"
            }`}
          >
            Temporal volume of drives launched, student applications, and verified talent
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Chart-to-record Navigation */}
          <button
            onClick={() => navigate("/admin/drives")}
            className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold text-orange-500 hover:text-orange-400 hover:underline transition whitespace-nowrap cursor-pointer"
          >
            Manage Drives <ArrowUpRight className="w-3.5 h-3.5" />
          </button>

          {/* Time-range filter pills */}
          <div
            className={`flex flex-wrap items-center gap-1 p-1 rounded-xl border ${
              darkMode
                ? "bg-[#1E1E1E] border-[#383838]/60"
                : "bg-gray-100 border-gray-200"
            }`}
          >
            {timeRanges.map((range) => {
              const isSelected = (timeRange || "all") === range.value;
              return (
                <button
                  key={range.value}
                  onClick={() => setTimeRange && setTimeRange(range.value)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition whitespace-nowrap cursor-pointer ${
                    isSelected
                      ? "bg-orange-500 text-white shadow-sm shadow-orange-500/25"
                      : darkMode
                      ? "text-gray-400 hover:text-white hover:bg-[#2A2A2A]"
                      : "text-gray-600 hover:text-gray-900 hover:bg-white"
                  }`}
                >
                  {range.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Series Toggle Pills */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <button
          onClick={() => toggleSeries("drives")}
          className={`flex items-center gap-2 px-3 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
            activeSeries.drives
              ? "bg-orange-500/10 text-orange-400 border-orange-500/30"
              : darkMode
              ? "opacity-40 border-[#383838] text-gray-400"
              : "opacity-40 border-gray-200 text-gray-500"
          }`}
        >
          <span className="w-2.5 h-2.5 rounded-full bg-orange-500" />
          Recruitment Drives
        </button>

        <button
          onClick={() => toggleSeries("applications")}
          className={`flex items-center gap-2 px-3 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
            activeSeries.applications
              ? "bg-blue-500/10 text-blue-400 border-blue-500/30"
              : darkMode
              ? "opacity-40 border-[#383838] text-gray-400"
              : "opacity-40 border-gray-200 text-gray-500"
          }`}
        >
          <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
          Candidate Applications
        </button>

        <button
          onClick={() => toggleSeries("candidates")}
          className={`flex items-center gap-2 px-3 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
            activeSeries.candidates
              ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
              : darkMode
              ? "opacity-40 border-[#383838] text-gray-400"
              : "opacity-40 border-gray-200 text-gray-500"
          }`}
        >
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
          New Talent Registrations
        </button>
      </div>

      {/* Graph Area */}
      {safeData.length === 0 ? (
        <div
          className={`flex items-center justify-center h-72 text-xs font-medium ${
            darkMode ? "text-gray-400" : "text-gray-500"
          }`}
        >
          No activity logs recorded for this time interval.
        </div>
      ) : (
        <div className="w-full h-[320px] min-w-0">
          <ResponsiveContainer width="100%" height={320}>
            <AreaChart
              data={safeData}
              margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
            >
              <defs>
                <linearGradient id="colorDrives" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#FF6B00" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#FF6B00" stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="colorApps" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#3B82F6" stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="colorCand" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10B981" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#10B981" stopOpacity={0.0} />
                </linearGradient>
              </defs>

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
                interval="preserveStartEnd"
                minTickGap={12}
              />

              <YAxis
                stroke={darkMode ? "#9CA3AF" : "#6B7280"}
                fontSize={11}
                tickLine={false}
                allowDecimals={false}
              />

              <Tooltip
                cursor={{
                  stroke: darkMode ? "rgba(255, 107, 0, 0.4)" : "rgba(234, 88, 12, 0.4)",
                  strokeWidth: 1.5,
                  strokeDasharray: "4 4",
                }}
                contentStyle={{
                  backgroundColor: darkMode ? "#242424" : "#FFFFFF",
                  borderColor: darkMode ? "#383838" : "#E5E7EB",
                  borderRadius: "12px",
                  color: darkMode ? "#FFFFFF" : "#111827",
                  boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.35)",
                  fontSize: "12px",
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

              {activeSeries.drives && (
                <Area
                  type="monotone"
                  dataKey="drives"
                  name="Drives"
                  stroke="#FF6B00"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#colorDrives)"
                  isAnimationActive={true}
                  animationDuration={1200}
                />
              )}

              {activeSeries.applications && (
                <Area
                  type="monotone"
                  dataKey="applications"
                  name="Applications"
                  stroke="#3B82F6"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorApps)"
                  isAnimationActive={true}
                  animationDuration={1200}
                />
              )}

              {activeSeries.candidates && (
                <Area
                  type="monotone"
                  dataKey="candidates"
                  name="Candidates"
                  stroke="#10B981"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorCand)"
                  isAnimationActive={true}
                  animationDuration={1200}
                />
              )}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};

export default ActivityTrendsChart;

