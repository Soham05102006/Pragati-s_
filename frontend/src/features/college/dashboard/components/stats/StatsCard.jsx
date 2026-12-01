import { TrendingUp, TrendingDown, Minus } from "lucide-react";

const StatsCard = ({
  darkMode,
  title,
  value,
  change,
  trend = "up",
  icon: Icon,
  iconBg,
}) => {
  const isUp = trend === "up";
  const isDown = trend === "down";

  const trendClass = isUp
    ? darkMode
      ? "bg-emerald-400/10 text-emerald-300"
      : "bg-emerald-50 text-emerald-700"
    : isDown
      ? darkMode
        ? "bg-rose-400/10 text-rose-300"
        : "bg-rose-50 text-rose-700"
      : darkMode
        ? "bg-slate-400/10 text-slate-300"
        : "bg-slate-100 text-slate-600";

  return (
    <article className={`group relative isolate min-h-[145px] overflow-hidden rounded-2xl border p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${
      darkMode
        ? "border-white/10 bg-white/[0.055] shadow-[0_8px_28px_rgba(0,0,0,0.16)] backdrop-blur-xl hover:border-blue-300/25 hover:bg-white/[0.085]"
        : "border-blue-100 bg-white shadow-[0_8px_24px_rgba(37,99,235,0.06)] hover:border-blue-200 hover:shadow-blue-200/40"
    }`}>
      <div className={`pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full blur-2xl transition-opacity duration-300 ${
        darkMode
          ? "bg-blue-400/10 opacity-50 group-hover:opacity-100"
          : "bg-blue-300/20 opacity-50 group-hover:opacity-100"
      }`} />

      <div className="relative z-10 flex h-full items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`text-[11px] font-bold uppercase tracking-[0.13em] ${
            darkMode ? "text-blue-100/65" : "text-slate-500"
          }`}>
            {title}
          </p>

          <h3 className={`mt-2 text-3xl font-extrabold tracking-tight ${
            darkMode ? "text-white" : "text-slate-800"
          }`}>
            {value}
          </h3>

          {change !== null && change !== undefined && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-bold ${trendClass}`}>
                {isUp ? <TrendingUp className="h-3 w-3" /> : isDown ? <TrendingDown className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
                {change}
              </span>
              <span className={`text-[10px] ${
                darkMode ? "text-blue-100/45" : "text-slate-400"
              }`}>
                from last month
              </span>
            </div>
          )}
        </div>

        {Icon && (
          <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl shadow-sm transition-all duration-300 group-hover:scale-110 group-hover:-rotate-3 ${iconBg}`}>
            <Icon className="h-6 w-6" strokeWidth={2.2} />
          </div>
        )}
      </div>
    </article>
  );
};

export default StatsCard;
