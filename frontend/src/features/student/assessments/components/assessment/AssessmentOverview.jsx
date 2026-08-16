export default function AssessmentOverview({ durationMinutes, totalQuestions, passingPercentage }) {
  const stats = [
    { label: "Duration", value: `${durationMinutes} mins`, gradient: "from-sky-400 to-blue-500" },
    { label: "Questions", value: totalQuestions, gradient: "from-violet-400 to-purple-500" },
    { label: "Passing Criteria", value: `${passingPercentage}%`, gradient: "from-emerald-400 to-teal-500" },
  ];

  return (
    <div className="grid grid-cols-3 gap-3">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className={`rounded-xl p-4 text-center bg-gradient-to-br ${stat.gradient} text-white shadow-sm`}
        >
          <p className="text-lg font-bold">{stat.value}</p>
          <p className="text-xs text-white/80 mt-1">{stat.label}</p>
        </div>
      ))}
    </div>
  );
}
