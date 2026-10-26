import React, { useState } from "react";
import { 
  AlertCircle, 
  AlertTriangle, 
  CheckCircle, 
  Info, 
  Check, 
  ExternalLink,
  MessageSquare,
  ChevronDown,
  ChevronUp,
  Users,
  Eye,
  Clock
} from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function NotificationList({ notifications, onMarkRead, isSentView = false }) {
  const navigate = useNavigate();
  const [expandedId, setExpandedId] = useState(null);

  const getSeverityStyles = (type) => {
    switch (type) {
      case "alert":
        return {
          bg: "bg-red-50 hover:bg-red-100/70 dark:bg-red-950/20 dark:hover:bg-red-950/30 border-red-200 dark:border-red-900/50",
          accentBar: "bg-red-500",
          text: "text-red-800 dark:text-red-200",
          icon: <AlertCircle className="w-5 h-5 text-red-500 shrink-0" />,
          badge: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300"
        };
      case "warning":
        return {
          bg: "bg-amber-50 hover:bg-amber-100/70 dark:bg-amber-950/20 dark:hover:bg-amber-950/30 border-amber-200 dark:border-amber-900/50",
          accentBar: "bg-amber-500",
          text: "text-amber-800 dark:text-amber-200",
          icon: <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />,
          badge: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
        };
      case "success":
        return {
          bg: "bg-emerald-50 hover:bg-emerald-100/70 dark:bg-emerald-950/20 dark:hover:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/50",
          accentBar: "bg-emerald-500",
          text: "text-emerald-800 dark:text-emerald-200",
          icon: <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />,
          badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
        };
      case "info":
      default:
        return {
          bg: "bg-blue-50 hover:bg-blue-100/70 dark:bg-sky-950/20 dark:hover:bg-sky-950/30 border-blue-200 dark:border-sky-900/50",
          accentBar: "bg-blue-500",
          text: "text-blue-800 dark:text-sky-200",
          icon: <Info className="w-5 h-5 text-blue-500 shrink-0" />,
          badge: "bg-blue-100 text-blue-700 dark:bg-sky-900/40 dark:text-sky-300"
        };
    }
  };

  const handleActionClick = (e, notification) => {
    e.stopPropagation();
    if (notification.actionLink) {
      if (notification.actionLink.startsWith("http")) {
        window.open(notification.actionLink, "_blank", "noopener,noreferrer");
      } else {
        navigate(notification.actionLink);
      }
    }
  };

  const toggleExpand = (id) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  if (!notifications || notifications.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 px-4 text-slate-400 bg-white dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800 shadow-sm transition-colors">
        <Info className="w-12 h-12 text-slate-300 dark:text-slate-600 mb-3 stroke-[1.5]" />
        <p className="text-base font-semibold text-slate-600 dark:text-slate-300">
          {isSentView ? "No sent notifications found" : "No notifications found"}
        </p>
        <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
          {isSentView
            ? "When you send notifications to students, they will appear grouped here."
            : "Check back later for updates or adjust your filters."}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {notifications.map((notification) => {
        const styles = getSeverityStyles(notification.type);
        const isRead = Boolean(notification.read);
        const isExpanded = expandedId === notification.id;

        // Sent grouped notification specific calculations
        const recipientList = Array.isArray(notification.recipients)
          ? notification.recipients
          : notification.recipientName
          ? [{ recipientName: notification.recipientName, recipientEmail: notification.recipientEmail, isRead: notification.isRead }]
          : [];
        const recipientCount = notification.recipientCount || recipientList.length || 1;
        const readCount = notification.readCount ?? recipientList.filter(r => r.isRead).length;

        // Render Sent Notification Card (with click-to-expand details)
        if (isSentView) {
          return (
            <div
              key={notification.id}
              onClick={() => toggleExpand(notification.id)}
              className="relative p-4 md:p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-850 hover:border-slate-300 dark:hover:border-slate-700 transition-all duration-200 cursor-pointer shadow-xs"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3.5 grow min-w-0">
                  <div className="shrink-0 mt-0.5">
                    {styles.icon}
                  </div>
                  <div className="grow min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <h3 className="font-extrabold text-slate-800 dark:text-slate-100 text-sm md:text-base leading-tight truncate">
                        {notification.title}
                      </h3>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide ${styles.badge}`}>
                        {notification.type}
                      </span>
                    </div>

                    {/* Summary row: To whom it was sent + read stats */}
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400 font-medium mt-1">
                      <span className="flex items-center gap-1 text-slate-700 dark:text-slate-200 font-bold">
                        <Users className="w-3.5 h-3.5 text-blue-500" />
                        <span>Sent to {recipientCount} {recipientCount === 1 ? "student" : "students"}</span>
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                        <Eye className="w-3.5 h-3.5" />
                        <span>{readCount} of {recipientCount} read</span>
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1 text-slate-400">
                        <Clock className="w-3 h-3" />
                        <span>{notification.timeAgo || notification.time}</span>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="shrink-0 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1">
                  {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                </div>
              </div>

              {/* Collapsible Details Drawer */}
              {isExpanded && (
                <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800/80 space-y-4 animate-fade-in">
                  {/* Message / Description */}
                  <div>
                    <h4 className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1.5">
                      Message Content
                    </h4>
                    <p className="text-sm text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-900/60 p-3 rounded-lg leading-relaxed whitespace-pre-wrap font-medium">
                      {notification.message || notification.title}
                    </p>
                  </div>

                  {/* Recipient Delivery & Read Status List */}
                  <div>
                    <h4 className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2">
                      Recipients & Read Status ({recipientList.length})
                    </h4>
                    <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-100 dark:border-slate-800 rounded-lg">
                      {recipientList.map((rec, i) => (
                        <div
                          key={rec.id || i}
                          className="flex items-center justify-between px-3.5 py-2 text-xs bg-white dark:bg-slate-900"
                        >
                          <div className="flex flex-col">
                            <span className="font-bold text-slate-700 dark:text-slate-200">
                              {rec.recipientName || "Student"}
                            </span>
                            {rec.recipientEmail && (
                              <span className="text-[10px] text-slate-400">{rec.recipientEmail}</span>
                            )}
                          </div>
                          <div>
                            {rec.isRead ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-800">
                                <Check className="w-3 h-3 stroke-[3]" />
                                <span>Read</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                                Unread
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        }

        // Standard Received Notifications
        return (
          <div
            key={notification.id}
            className={`relative flex items-start gap-4 p-4 md:p-5 rounded-xl border transition-all duration-300 ${
              !isRead
                ? `${styles.bg} shadow-sm border-l-4`
                : "opacity-85 border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/80 hover:bg-slate-50/50 dark:hover:bg-slate-800"
            }`}
          >
            {!isRead && (
              <div className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${styles.accentBar}`} />
            )}

            <div className="shrink-0 mt-0.5">
              {styles.icon}
            </div>

            <div className="grow min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="font-bold text-slate-800 dark:text-slate-100 text-sm md:text-base leading-tight truncate">
                  {notification.title}
                </span>
                {notification.category && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200/50 dark:border-slate-600">
                    {notification.category}
                  </span>
                )}
                {!isRead && (
                  <span className="inline-block w-2 h-2 rounded-full bg-blue-600 dark:bg-blue-400 animate-pulse ml-1" title="Unread" />
                )}
              </div>
              <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed mb-3">
                {notification.message || notification.title}
              </p>
              <span className="text-xs text-slate-400 dark:text-slate-500 font-medium">
                {notification.timeAgo || notification.time}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0 self-center">
              {onMarkRead && !isRead && (
                <button
                  type="button"
                  onClick={() => onMarkRead(notification.id)}
                  className="flex items-center justify-center p-2 rounded-lg bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-200 transition-colors shadow-sm cursor-pointer"
                  title="Mark as read"
                >
                  <Check className="w-4 h-4" />
                </button>
              )}
              {notification.actionLink && (
                <button
                  type="button"
                  onClick={(e) => handleActionClick(e, notification)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition-colors shadow-sm cursor-pointer"
                  title="Open reference link"
                >
                  <span>Open</span>
                  {notification.actionLink.startsWith("/mentor/discussion") ? (
                    <MessageSquare className="w-3.5 h-3.5" />
                  ) : (
                    <ExternalLink className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
