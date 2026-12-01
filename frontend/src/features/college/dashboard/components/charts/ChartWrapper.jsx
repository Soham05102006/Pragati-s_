const ChartWrapper = ({ title, subtitle, children, badge, darkMode }) => {
  return (
    <section className={`h-full overflow-hidden rounded-2xl border transition-all duration-300 ${
      darkMode
        ? "border-blue-300/15 bg-gradient-to-br from-[#1A3153] to-[#172B49] shadow-[0_10px_30px_rgba(0,0,0,0.14)] hover:border-blue-300/30"
        : "border-blue-100 bg-white shadow-[0_10px_30px_rgba(37,99,235,0.06)] hover:border-blue-200"
    }`}>
      <header className="flex items-center justify-between gap-3 px-5 py-4 sm:px-6">
        <div className="min-w-0">
          <h2 className={`text-base font-bold tracking-tight ${
            darkMode ? "text-white" : "text-slate-800"
          }`}>
            {title}
          </h2>
          {subtitle && (
            <p className={`mt-1 text-xs ${
              darkMode ? "text-blue-100/50" : "text-slate-500"
            }`}>
              {subtitle}
            </p>
          )}
        </div>

        {badge && (
          <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold ${
            darkMode
              ? "border-blue-300/15 bg-blue-300/10 text-blue-200"
              : "border-blue-100 bg-blue-50 text-blue-700"
          }`}>
            <span className={`h-1.5 w-1.5 rounded-full ${
              badge === "Live data" ? "bg-emerald-400" : "bg-slate-400"
            }`} />
            {badge}
          </span>
        )}
      </header>

      <div className={`border-t ${
        darkMode ? "border-blue-300/10" : "border-slate-100"
      }`} />

      <div className="w-full min-w-0 p-3 sm:p-4">
        <div className={`h-[280px] min-h-[260px] w-full min-w-0 rounded-xl p-3 sm:h-[310px] sm:p-4 ${
          darkMode
            ? "bg-[#10213B]/75"
            : "bg-gradient-to-br from-[#F7FAFF] to-[#EFF6FF]"
        }`}>
          {children}
        </div>
      </div>
    </section>
  );
};

export default ChartWrapper;
