export default function CompanyStatsRow({ company, darkMode = false }) {
  const stats = [
    {
      label: "Total Jobs",
      value: company.totalJobs || 0,
    },
    {
      label: "Total Hires",
      value: company.totalHires || 0,
    },
    {
      label: "Acceptance Rate",
      value: `${company.acceptanceRate || 0}%`,
    },
    {
      label: "Engagement Score",
      value: company.engagementScore || 0,
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className={`border rounded-2xl p-5 shadow-sm transition-all duration-200 ${
            darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"
          }`}
        >
          <p className={`text-xs uppercase font-semibold tracking-wider ${
            darkMode ? "text-gray-400" : "text-gray-500"
          }`}>
            {stat.label}
          </p>

          <h3 className={`text-2xl sm:text-3xl font-bold mt-2 ${
            darkMode ? "text-white" : "text-gray-900"
          }`}>
            {stat.value}
          </h3>
        </div>
      ))}
    </div>
  );
}
