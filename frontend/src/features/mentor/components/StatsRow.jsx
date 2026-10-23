import React from "react";
import { Link } from "react-router-dom";

const statsConfig = [
  { icon: "👥", label: "Total Mentees", sub: "+12 this month", color: "#4F46E5", bg: "#EEF2FF", path: "/mentor/mentees" },
  { icon: "📅", label: "Active Sessions", sub: "+4 this week", color: "#10B981", bg: "#ECFDF5", path: "/mentor/slots" },
  { icon: "📋", label: "Assessments", sub: "+6 this month", color: "#F59E0B", bg: "#FFFBEB", path: "/mentor/activities" },
  { icon: "✅", label: "Tasks Assigned", sub: "+8 this week", color: "#8B5CF6", bg: "#F5F3FF", path: "/mentor/projects-dashboard" },
  { icon: "🎯", label: "Placement Progress", sub: "+9% this month", color: "#EF4444", bg: "#FEF2F2", percent: true, path: "/mentor/hiring-pipeline" },
];

const StatsRow = ({ totalMentees, activeSessions, assessments, tasksAssigned, placementProgress, darkMode }) => {
  const values = [totalMentees, activeSessions, assessments, tasksAssigned, placementProgress];

  return (
    <>
      <style>{`
        .stats-grid {
          display: grid;
          grid-template-columns: repeat(5, 1fr);
          gap: 10px;
          margin-bottom: 12px;
        }
        .stat-card-link {
          text-decoration: none;
          color: inherit;
          display: block;
          transition: transform 0.15s ease, box-shadow 0.15s ease;
        }
        .stat-card-link:hover {
          transform: translateY(-2px);
        }
        @media (max-width: 1024px) {
          .stats-grid {
            grid-template-columns: repeat(3, 1fr);
          }
        }
        @media (max-width: 640px) {
          .stats-grid {
            grid-template-columns: repeat(2, 1fr);
          }
        }
      `}</style>
      <div className="stats-grid">
        {statsConfig.map((stat, i) => (
          <Link
            key={i}
            to={stat.path}
            className="stat-card-link"
          >
            <div style={{
              background: darkMode ? "#111827" : "#fff",
              borderRadius: "12px",
              padding: "12px",
              boxShadow: darkMode ? "0 4px 12px rgba(0,0,0,0.3)" : "0 1px 4px rgba(0,0,0,0.06)",
              border: darkMode ? "1px solid #1f293d" : "1px solid #edf2f7",
              borderTop: `3px solid ${stat.color}`,
              cursor: "pointer",
            }}>
              <div style={{
                width: "30px", height: "30px", borderRadius: "8px",
                background: darkMode ? "rgba(255, 255, 255, 0.08)" : stat.bg,
                display: "flex", alignItems: "center",
                justifyContent: "center", fontSize: "14px", marginBottom: "6px"
              }}>
                {stat.icon}
              </div>
              <p style={{ fontSize: "20px", fontWeight: "800", color: darkMode ? "#ffffff" : "#1F2937", margin: "0 0 2px" }}>
                {values[i] ?? 0}{stat.percent ? "%" : ""}
              </p>
              <p style={{ fontSize: "10px", color: darkMode ? "#94a3b8" : "#6B7280", margin: "0 0 2px" }}>{stat.label}</p>
              <p style={{ fontSize: "10px", color: stat.color, margin: 0, fontWeight: "500" }}>{stat.sub}</p>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
};

export default StatsRow;