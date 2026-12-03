export default function KPIGrid({ data = {} }) {
  const cards = [
    {
      title: "Submission Rate",
      value: data?.submissionRate ?? "--",
      suffix: "%",
    },
    {
      title: "Avg Score",
      value: data?.avgScore ?? "--",
      suffix: "/100",
    },
    {
      title: "Avg Review Time",
      value: data?.avgReviewTime ?? "--",
    },
    {
      title: "Late %",
      value: data?.lateRate ?? "--",
      suffix: "%",
    },
    {
      title: "Pass Rate",
      value: data?.passRate ?? "--",
      suffix: "%",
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

            {card.suffix && card.value !== "--" && card.value !== null && card.value !== undefined && (
              <span className="text-gray-400 font-medium mb-1">
                {card.suffix}
              </span>
            )}

          </div>
        </div>
      ))}
    </div>
  );
}