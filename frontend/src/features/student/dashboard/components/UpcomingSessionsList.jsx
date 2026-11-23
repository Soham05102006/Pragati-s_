import React from "react";
import { Link } from "react-router-dom";
import { Video, Clock } from "lucide-react";

export default function UpcomingSessionsList({ sessions = [] }) {
  const normalizedSessions = Array.isArray(sessions) ? sessions : [];

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 shadow-xs">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Video className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          <h3 className="font-bold text-slate-900 dark:text-white">Upcoming Sessions</h3>
        </div>
        <Link
          to="/student/sessions"
          className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
        >
          View All →
        </Link>
      </div>

      {!normalizedSessions.length ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">No upcoming live sessions scheduled.</p>
      ) : (
        <div className="space-y-2.5">
          {normalizedSessions.map((session, index) => {
            const identity = session?.sessionId ?? session?.id ?? session?.scheduledAt ?? "session";
            const key = `${identity}-${index}`;
            const scheduledAt = session?.scheduledAt ? new Date(session.scheduledAt) : null;
            const validDate = scheduledAt && !Number.isNaN(scheduledAt.getTime());

            return (
              <div
                key={key}
                className="flex items-center justify-between rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-3.5 transition-all hover:bg-slate-100/70 dark:hover:bg-slate-800/50"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                    {session?.title || "Live Session"}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Clock className="h-3 w-3 shrink-0" />
                    <span>{validDate ? scheduledAt.toLocaleString() : "Schedule unavailable"}</span>
                    {session?.mentorName ? <span>• {session.mentorName}</span> : ""}
                  </p>
                </div>
                <Link
                  to={
                    session?.sessionId || session?.id
                      ? `/student/sessions?sessionId=${session.sessionId || session.id}`
                      : "/student/sessions"
                  }
                  className="ml-4 shrink-0 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700"
                >
                  Join
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
