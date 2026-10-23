import React from "react";
import { Link } from "react-router-dom";

const avatarColors = ["#FEE2E2", "#DBEAFE", "#D1FAE5", "#FEF3C7"];
const avatarTextColors = ["#EF4444", "#3B82F6", "#10B981", "#F59E0B"];

const UpcomingSessionsList = ({ sessions, darkMode }) => {
  return (
    <div style={{
      background: darkMode ? "#111827" : "#fff",
      borderRadius: "12px",
      padding: "14px",
      boxShadow: darkMode ? "0 4px 12px rgba(0,0,0,0.3)" : "0 1px 4px rgba(0,0,0,0.06)",
      border: darkMode ? "1px solid #1f293d" : "1px solid #edf2f7"
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
        <p style={{ fontSize: "12px", fontWeight: "600", color: darkMode ? "#ffffff" : "#1F2937", margin: 0 }}>📅 Upcoming Sessions</p>
        <Link
          to="/mentor/slots"
          style={{
            fontSize: "10px",
            color: "#4F46E5",
            cursor: "pointer",
            textDecoration: "none",
            fontWeight: "600",
          }}
        >
          View Calendar
        </Link>
      </div>
      {!sessions || sessions.length === 0 ? (
        <p style={{ color: darkMode ? "#94a3b8" : "#9CA3AF", fontSize: "12px" }}>No upcoming sessions</p>
      ) : (
        sessions.map((session, index) => (
          <div key={session.sessionId || index} style={{
            display: "flex", alignItems: "center", gap: "10px",
            padding: "8px 0",
            borderBottom: index < sessions.length - 1 ? (darkMode ? "1px solid #1f293d" : "1px solid #F3F4F6") : "none"
          }}>
            <div style={{
              width: "32px", height: "32px", borderRadius: "50%", flexShrink: 0,
              background: darkMode ? "rgba(255, 255, 255, 0.08)" : avatarColors[index % avatarColors.length],
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: "12px", fontWeight: "700",
              color: avatarTextColors[index % avatarTextColors.length]
            }}>
              {session.title.charAt(0)}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ fontSize: "11px", fontWeight: "600", color: darkMode ? "#f1f5f9" : "#1F2937", margin: "0 0 2px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {session.title}
              </p>
              <p style={{ fontSize: "10px", color: darkMode ? "#94a3b8" : "#6B7280", margin: 0 }}>
                {new Date(session.scheduledAt).toLocaleString("en-US", {
                  month: "numeric", day: "numeric", year: "numeric",
                  hour: "numeric", minute: "2-digit", hour12: true
                })}
              </p>
            </div>
            <Link
              to="/mentor/slots"
              style={{
                fontSize: "10px",
                fontWeight: "600",
                color: darkMode ? "#818cf8" : "#4F46E5",
                background: darkMode ? "rgba(79, 70, 229, 0.15)" : "#EEF2FF",
                padding: "3px 8px",
                borderRadius: "6px",
                textDecoration: "none",
                flexShrink: 0,
                cursor: "pointer",
                whiteSpace: "nowrap",
                transition: "background 0.15s ease",
              }}
            >
              View Slot
            </Link>
          </div>
        ))
      )}
    </div>
  );
};

export default UpcomingSessionsList;