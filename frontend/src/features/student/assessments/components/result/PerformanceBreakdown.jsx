export default function PerformanceBreakdown({ correctCount, incorrectCount, unansweredCount }) {
  const rows = [
    { label: "Correct Answers", value: correctCount, color: "bg-gradient-to-r from-emerald-400 to-teal-500", text: "text-emerald-700" },
    { label: "Incorrect Answers", value: incorrectCount, color: "bg-gradient-to-r from-red-400 to-rose-500", text: "text-red-700" },
    { label: "Unanswered", value: unansweredCount, color: "bg-gradient-to-r from-gray-300 to-gray-400", text: "text-gray-600" },
  ];

  const total = correctCount + incorrectCount + unansweredCount || 1;

  return (
    <div className="border border-gray-200 rounded-2xl p-5 bg-white shadow-sm">
      <h3 className="text-base font-semibold text-gray-900 mb-4">Performance Breakdown</h3>
      <div className="space-y-4">
        {rows.map((row) => (
          <div key={row.label}>
            <div className="flex items-center justify-between text-sm mb-1">
              <span className="text-gray-600">{row.label}</span>
              <span className={`font-bold ${row.text}`}>{row.value}</span>
            </div>
            <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
              <div
                className={`h-full ${row.color} rounded-full transition-all`}
                style={{ width: `${(row.value / total) * 100}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
