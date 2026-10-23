import React from "react";
import { Link } from "react-router-dom";

const TopStudentsLeaderboard = ({ students, darkMode }) => {
  return (
    <div style={{
      background: darkMode ? "#111827" : "#fff",
      borderRadius: "12px",
      padding: "14px",
      boxShadow: darkMode ? "0 4px 12px rgba(0,0,0,0.3)" : "0 1px 4px rgba(0,0,0,0.06)",
      border: darkMode ? "1px solid #1f293d" : "1px solid #edf2f7"
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
        <p style={{ fontSize: "12px", fontWeight: "600", color: darkMode ? "#ffffff" : "#1F2937", margin: 0 }}>🏆 Top Students</p>
        <Link
          to="/mentor/mentees"
          style={{
            fontSize: "10px",
            color: "#4F46E5",
            cursor: "pointer",
            textDecoration: "none",
            fontWeight: "600",
          }}
        >
          View Leaderboard
        </Link>
      </div>
      {!students || students.length === 0 ? (
        <p style={{ color: darkMode ? "#94a3b8" : "#9CA3AF", fontSize: "12px" }}>No students found</p>
      ) : (
        students.map((student, index) => (
          <Link
            key={student.studentId || index}
            to="/mentor/mentees"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              padding: "6px 0",
              textDecoration: "none",
              color: "inherit",
              borderBottom: index < students.length - 1 ? (darkMode ? "1px solid #1f293d" : "1px solid #F3F4F6") : "none",
              cursor: "pointer",
            }}
          >
            <span style={{ fontSize: "12px", fontWeight: "700", width: "16px", color: index === 0 ? "#F59E0B" : (darkMode ? "#64748b" : "#9CA3AF"), flexShrink: 0 }}>
              {index + 1}
            </span>
            <div style={{
              width: "26px", height: "26px", borderRadius: "50%", flexShrink: 0,
              background: index === 0 ? (darkMode ? "rgba(245, 158, 11, 0.2)" : "#FEF3C7") : (darkMode ? "rgba(79, 70, 229, 0.2)" : "#EEF2FF"),
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: "11px", fontWeight: "700",
              color: index === 0 ? "#F59E0B" : "#4F46E5"
            }}>
              {student.name.charAt(0)}
            </div>
            <span style={{
              flex: 1, fontSize: "11px",
              fontWeight: index === 0 ? "700" : "500",
              color: index === 0 ? "#F59E0B" : (darkMode ? "#e2e8f0" : "#374151"),
              whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis"
            }}>
              {student.name}
            </span>
            <span style={{ fontSize: "11px", color: darkMode ? "#94a3b8" : "#6B7280", width: "24px", textAlign: "right", flexShrink: 0 }}>
              {student.readinessScore}
            </span>
            <div style={{ width: "60px", height: "6px", background: darkMode ? "#1f293d" : "#F3F4F6", borderRadius: "4px", flexShrink: 0 }}>
              <div style={{
                width: `${Math.min(student.readinessScore, 100)}%`,
                height: "6px", borderRadius: "4px",
                background: index === 0 ? "#F59E0B" : "#4F46E5"
              }} />
            </div>
          </Link>
        ))
      )}
    </div>
  );
};

export default TopStudentsLeaderboard;