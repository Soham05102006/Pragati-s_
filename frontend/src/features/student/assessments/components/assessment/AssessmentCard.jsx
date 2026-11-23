import React from "react";
import { Clock, HelpCircle, Target } from "lucide-react";

export default function AssessmentCard({ item, onSelect }) {
  const attemptsRemaining = Number(item?.attemptsRemaining ?? 0);
  const status = item?.studentStatus || "pending";
  const disabled = status === "expired" || attemptsRemaining <= 0;

  return (
    <div className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 shadow-xs transition-all duration-200 hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-md">
      <div>
        <div className="flex items-center justify-between gap-3">
          <span className="rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-800/60 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
            {item?.category || item?.type || "General"}
          </span>
          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide border ${
            status === "in_progress"
              ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-400 dark:border-amber-800/60"
              : status === "expired"
              ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-400 dark:border-rose-800/60"
              : status === "attempted"
              ? "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700"
              : "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-400 dark:border-emerald-800/60"
          }`}>
            {status.replace("_", " ")}
          </span>
        </div>

        <h2 className="mt-3.5 text-lg font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
          {item?.title}
        </h2>
        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {item?.description}
        </p>

        <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 dark:bg-slate-900/50 p-2.5 text-xs font-medium text-slate-600 dark:text-slate-400 border border-slate-100 dark:border-slate-800/80">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            {item?.durationMinutes ?? 0} mins
          </span>
          <span className="inline-flex items-center gap-1.5" aria-label="Total questions">
            <HelpCircle className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            {item?.totalQuestions ?? 0} Qs
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Target className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            {item?.totalMarks ?? 0} Marks
          </span>
        </div>

        <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
          <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5">
            Attempts: {item?.attemptsUsed ?? 0}/{item?.maxAttempts ?? 1}
          </span>
          <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5">
            Pass: {item?.passingPercentage ?? 40}%
          </span>
          {item?.reviewEnabled && (
            <span className="rounded-md bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 text-indigo-700 dark:text-indigo-400">
              Review enabled
            </span>
          )}
        </div>
      </div>

      <button
        type="button"
        disabled={disabled}
        onClick={() => onSelect?.(item?.id)}
        className="mt-5 w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white shadow-xs transition-all hover:bg-indigo-700 hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
      >
        {status === "in_progress" ? "Continue Assessment" : disabled ? "No Attempts Remaining" : "View Assessment"}
      </button>
    </div>
  );
}
