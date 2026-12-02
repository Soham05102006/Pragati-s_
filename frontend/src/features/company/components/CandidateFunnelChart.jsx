import "./../styles/candidateFunnelChart.css";
import { useTheme } from "../../../context/ThemeContext";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from "recharts";
import SafeResponsiveContainer from "../../../components/common/SafeResponsiveContainer";

const COLORS = [
  "#6366F1",
  "#8B5CF6",
  "#06B6D4",
  "#F59E0B",
  "#22C55E",
];

const CandidateFunnelChart = ({ data }) => {
  const { isDark } = useTheme();

  return (
    <div className="funnel-chart-card">
      <div className="card-header">
        <h2>Candidate Funnel</h2>
      </div>

      <div className="chart-wrapper w-full h-[300px] min-w-0">
        <SafeResponsiveContainer minWidth={100} minHeight={300}>
          <BarChart
  data={data || []}
  barCategoryGap={28}
  margin={{
    top: 10,
    right: 10,
    left: -20,
    bottom: 0,
  }}
>
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke={isDark ? "#1f293d" : "#eef2f7"}
            />

            <XAxis
              dataKey="stage"
              tick={{
                fontSize: 12,
                fill: isDark ? "#94a3b8" : "#6b7280",
              }}
              axisLine={false}
              tickLine={false}
            />

            <YAxis
              tick={{
                fontSize: 12,
                fill: isDark ? "#94a3b8" : "#6b7280",
              }}
              axisLine={false}
              tickLine={false}
            />

            <Tooltip
              contentStyle={{
                backgroundColor: isDark ? "#111827" : "#ffffff",
                borderColor: isDark ? "#1f293d" : "#e5e7eb",
                color: isDark ? "#ffffff" : "#111827",
                borderRadius: "12px",
                boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.2)",
              }}
            />

            <Bar
              dataKey="count"
              radius={[8, 8, 0, 0]}
            >
              {data?.map((entry, index) => (
                <Cell
                  key={index}
                  fill={
                    COLORS[index % COLORS.length]
                  }
                />
              ))}
            </Bar>
          </BarChart>
        </SafeResponsiveContainer>
      </div>
    </div>
  );
};

export default CandidateFunnelChart;
