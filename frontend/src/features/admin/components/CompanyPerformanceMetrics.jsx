export default function CompanyPerformanceMetrics({ company, darkMode = false }) {
  const metrics = [
    {
      title: "Offer Acceptance Rate",
      value: `${company.offerAcceptanceRate || 0}%`,
    },
    {
      title: "Interview-To-Hire",
      value: `${company.interviewToHireConversion || 0}%`,
    },
    {
      title: "Average Response Time",
      value: company.averageResponseTime || "N/A",
    },
  ];

  return (
    <div className="grid md:grid-cols-3 gap-4 mt-6">
      {metrics.map((metric) => (
        <div
          key={metric.title}
          className={`rounded-2xl border p-5 shadow-sm transition-all duration-200 ${
            darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"
          }`}
        >
          <p className={`text-xs uppercase font-semibold tracking-wider ${
            darkMode ? "text-gray-400" : "text-gray-500"
          }`}>
            {metric.title}
          </p>

          <h3 className={`text-2xl sm:text-3xl font-bold mt-2 ${
            darkMode ? "text-white" : "text-gray-900"
          }`}>
            {metric.value}
          </h3>
        </div>
      ))}
    </div>
  );
}
