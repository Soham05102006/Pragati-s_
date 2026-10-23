import React from "react";
import { Link } from "react-router-dom";

const getIcon = (type) => {
  switch (type) {
    case "submission": return { icon: "📄", bg: "#EEF2FF", path: "/mentor/submissions/monitoring" };
    case "session":    return { icon: "🎥", bg: "#ECFDF5", path: "/mentor/slots" };
    case "review":     return { icon: "✅", bg: "#F0FDF4", path: "/mentor/submissions/monitoring" };
    default:           return { icon: "🔔", bg: "#FEF3C7", path: "/mentor/notifications" };
  }
};

const NotificationsFeed = ({ notifications, darkMode }) => {
  return (
    <div style={{
      background: darkMode ? "#111827" : "#fff",
      borderRadius: "12px",
      padding: "14px",
      boxShadow: darkMode ? "0 4px 12px rgba(0,0,0,0.3)" : "0 1px 4px rgba(0,0,0,0.06)",
      border: darkMode ? "1px solid #1f293d" : "1px solid #edf2f7"
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
        <p style={{ fontSize: "12px", fontWeight: "600", color: darkMode ? "#ffffff" : "#1F2937", margin: 0 }}>🔔 Recent Activity</p>
        <Link
          to="/mentor/notifications"
          style={{
            fontSize: "10px",
            color: "#4F46E5",
            cursor: "pointer",
            textDecoration: "none",
            fontWeight: "600",
          }}
        >
          View All
        </Link>
      </div>
      {!notifications || notifications.length === 0 ? (
        <p style={{ color: darkMode ? "#94a3b8" : "#9CA3AF", fontSize: "12px" }}>No new notifications</p>
      ) : (
        notifications.map((item, index) => {
          const { icon, bg, path } = getIcon(item.type);
          return (
            <Link
              key={index}
              to={path}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                padding: "7px 0",
                textDecoration: "none",
                color: "inherit",
                borderBottom: index < notifications.length - 1 ? (darkMode ? "1px solid #1f293d" : "1px solid #F3F4F6") : "none",
                cursor: "pointer",
              }}
            >
              <div style={{
                width: "28px", height: "28px", borderRadius: "8px",
                background: darkMode ? "rgba(255, 255, 255, 0.08)" : bg,
                display: "flex", alignItems: "center",
                justifyContent: "center", fontSize: "13px", flexShrink: 0
              }}>
                {icon}
              </div>
              <span style={{ fontSize: "11px", color: darkMode ? "#cbd5e1" : "#374151", lineHeight: "1.4" }}>
                {item.message}
              </span>
            </Link>
          );
        })
      )}
    </div>
  );
};

export default NotificationsFeed;