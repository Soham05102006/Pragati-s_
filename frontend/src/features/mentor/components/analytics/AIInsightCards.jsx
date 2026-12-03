export default function AIInsightCards({ data = [], totalSubmissions = 0 }) {
  const insights = Array.isArray(data) ? data : [];

  const borderColors = {
    red: "border-rose-500 bg-rose-50/30",
    purple: "border-purple-500 bg-purple-50/30",
    teal: "border-teal-500 bg-teal-50/30",
    blue: "border-blue-500 bg-blue-50/30",
  };

  const titleColors = {
    red: "text-rose-700",
    purple: "text-purple-700",
    teal: "text-teal-700",
    blue: "text-blue-700",
  };

  return (
    <div className="bg-white border rounded-xl p-6 h-full flex flex-col justify-between">
      <div>
        <h2 className="font-semibold text-lg text-slate-800 mb-1">
          Automated Insights & Rubrics
        </h2>
        <p className="text-xs text-slate-400 mb-5">AI-assisted diagnosis & recommendations</p>

        {insights.length === 0 ? (
          <div className="py-8 text-center text-slate-400 text-xs">
            {totalSubmissions === 0
              ? "Insufficient submission data for this scope and timeframe to generate insights."
              : "No specific anomalies or warnings detected for this entity scope."}
          </div>
        ) : (
          <div className="space-y-4">
            {insights.map((item, idx) => (
              <div
                key={item.title || idx}
                className={`border-l-4 p-3.5 rounded-r-xl ${
                  borderColors[item.color] || "border-slate-400 bg-slate-50"
                }`}
              >
                <h3 className={`font-bold text-xs uppercase tracking-wide ${titleColors[item.color] || "text-slate-700"}`}>
                  {item.title}
                </h3>

                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed font-medium">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}