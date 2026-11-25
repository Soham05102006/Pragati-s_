import {
  CalendarDays,
  ClipboardList,
  BarChart3,
  Building2,
  Award,
  Video,
  UserCheck,
  Megaphone,
  Bell,
  ArrowRight,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { markNotificationRead } from "../../../../services/notification.service";

const notificationIcons = {
  session_scheduled: CalendarDays,
  assignment_published: ClipboardList,
  grade_released: Award,
  interview_invited: Video,
  interview_outcome: UserCheck,
  shortlisted: Building2,
  platform_announcement: Megaphone,
  certificate_issued: Award,
  quiz: BarChart3,
  drive: Building2,
  session: CalendarDays,
  assignment: ClipboardList,
  general: Bell,
};

const relativeTime = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const diff = Math.max(0, Date.now() - date.getTime());
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  return days < 7
    ? `${days} day${days === 1 ? "" : "s"} ago`
    : date.toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
};

const NotificationItem = ({ notification, onRead }) => {
  const navigate = useNavigate();
  const Icon = notificationIcons[notification.type] || Bell;
  const isRead = Boolean(notification.isRead ?? notification.read);
  const notificationId = notification.id ?? notification.notificationId;

  const handleOpen = async () => {
    if (!isRead && notificationId) {
      onRead?.(notificationId);
      try {
        await markNotificationRead(notificationId);
      } catch (err) {
        console.error("Failed to mark notification as read:", err);
      }
    }

    const targetUrl = notification.linkUrl || notification.link_url || notification.url;
    if (targetUrl) {
      if (/^https?:\/\//i.test(targetUrl)) {
        window.location.assign(targetUrl);
      } else {
        navigate(targetUrl);
      }
    }
  };

  return (
    <article
      className={`relative flex items-start justify-between gap-4 rounded-2xl border px-5 py-4 transition-all duration-200 bg-white dark:bg-[#111827] hover:bg-slate-50/80 dark:hover:bg-[#161f33] ${
        isRead
          ? "border-slate-200 dark:border-slate-800/80 opacity-80 hover:opacity-100"
          : "border-slate-200 dark:border-slate-800 border-l-4 border-l-[#4F46E5] dark:border-l-[#4F46E5] shadow-sm"
      }`}
    >
      <button
        type="button"
        onClick={handleOpen}
        className="flex min-w-0 flex-1 items-start gap-4 text-left cursor-pointer"
      >
        <div
          className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
            isRead
              ? "bg-slate-100 dark:bg-slate-800/70 text-slate-400 dark:text-slate-500"
              : "bg-indigo-50 dark:bg-indigo-950/50 text-[#4F46E5] dark:text-indigo-400 ring-1 ring-indigo-100 dark:ring-indigo-800/40"
          }`}
        >
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3
              className={`truncate text-sm ${
                isRead
                  ? "font-medium text-slate-700 dark:text-slate-300"
                  : "font-bold text-slate-900 dark:text-white"
              }`}
            >
              {notification.title}
            </h3>
            {!isRead && (
              <span
                className="h-2 w-2 shrink-0 rounded-full bg-[#4F46E5]"
                aria-label="Unread"
              />
            )}
          </div>
          <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-400">
            {notification.message || notification.body}
          </p>
          <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#4F46E5] dark:text-indigo-400 hover:underline">
            {notification.linkUrl || notification.link_url || notification.url ? "View details" : "View notification"}{" "}
            <ArrowRight size={13} />
          </span>
        </div>
      </button>
      <time
        dateTime={notification.createdAt}
        className="shrink-0 pt-1 text-xs font-medium text-slate-400 dark:text-slate-500"
      >
        {relativeTime(notification.createdAt)}
      </time>
    </article>
  );
};

export default NotificationItem;
