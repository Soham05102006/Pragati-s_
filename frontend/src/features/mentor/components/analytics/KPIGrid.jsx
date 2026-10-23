export default function KPIGrid({ data = {} }) {
  const cards = [
    {
      title: "Submission Rate",
      value: data?.submissionRate ?? "--",
      suffix: "%",
      change: data?.submissionRate ? (data.submissionRate >= 80 ? "+2%" : "-4%") : null,
      positive: (data?.submissionRate ?? 0) >= 80,
    },
    {
      title: "Avg Score",
      value: data?.avgScore ?? "--",
      suffix: "/100",
      change: data?.avgScore ? (data.avgScore >= 75 ? "+3 pts" : "-2 pts") : null,
      positive: (data?.avgScore ?? 0) >= 75,
    },
    {
      title: "Avg Review Time",
      value: data?.avgReviewTime ?? "--",
      change: "Turnaround",
      positive: true,
    },
    {
      title: "Late %",
      value: data?.lateRate ?? "--",
      suffix: "%",
      change: (data?.lateRate ?? 0) > 10 ? "Elevated" : "Normal",
      positive: (data?.lateRate ?? 0) <= 10,
    },
    {
      title: "Pass Rate",
      value: data?.passRate ?? "--",
      suffix: "%",
      change: (data?.passRate ?? 0) >= 80 ? "On Target" : "Review Needed",
      positive: (data?.passRate ?? 0) >= 80,
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4 lg:gap-6">
      {cards.map((card) => (
        <div
          key={card.title}
          className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs transition hover:shadow-sm"
        >
          <p className="text-xs uppercase tracking-wide text-gray-500 font-semibold">
            {card.title}
          </p>

          <div className="mt-3 flex items-end gap-2">
            <span className="text-3xl lg:text-4xl font-extrabold text-slate-800 tracking-tight">
              {card.value}
            </span>

            {card.suffix && (
              <span className="text-gray-400 font-medium mb-1">
                {card.suffix}
              </span>
            )}

            {card.change && (
              <span
                className={`text-xs mb-1 font-semibold ml-auto px-1.5 py-0.5 rounded ${
                  card.positive
                    ? "text-emerald-700 bg-emerald-50"
                    : "text-rose-700 bg-rose-50"
                }`}
              >
                {card.change}
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}