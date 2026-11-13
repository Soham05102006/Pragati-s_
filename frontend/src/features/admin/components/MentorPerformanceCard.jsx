export default function MentorPerformanceCard({
  performance,
  darkMode
}) {
  if (!performance) {
    return null;
  }

  return (
    <div
      className={`rounded-lg shadow p-6 ${
        darkMode
          ? "bg-[#242424] border border-[#383838]"
          : "bg-white"
      }`}
    >

      <h2 className="text-xl font-bold mb-6">
        Performance Metrics
      </h2>

      <div className="grid md:grid-cols-4 gap-4">

        <div
          className={`p-4 rounded-lg border ${
            darkMode
              ? "bg-[#1E1E1E] border-[#383838]"
              : "bg-gray-50 border-gray-100"
          }`}
        >
          <h3 className={`text-sm font-semibold mb-2 ${
            darkMode ? "text-green-400" : "text-green-700"
          }`}>
            Rating
          </h3>

          <p className="text-3xl font-bold">
            ⭐ {performance.rating}
          </p>
        </div>

        <div
          className={`p-4 rounded-lg border ${
            darkMode
              ? "bg-[#1E1E1E] border-[#383838]"
              : "bg-gray-50 border-gray-100"
          }`}
        >
          <h3 className={`text-sm font-semibold mb-2 ${
            darkMode ? "text-blue-400" : "text-blue-700"
          }`}>
            Total Reviews
          </h3>

          <p className="text-3xl font-bold">
            {performance.totalReviews}
          </p>
        </div>

        <div
          className={`p-4 rounded-lg border ${
            darkMode
              ? "bg-[#1E1E1E] border-[#383838]"
              : "bg-gray-50 border-gray-100"
          }`}
        >
          <h3 className={`text-sm font-semibold mb-2 ${
            darkMode ? "text-yellow-400" : "text-yellow-700"
          }`}>
            Completion Rate
          </h3>

          <p className="text-3xl font-bold">
            {performance.completionRate}
          </p>
        </div>

        <div
          className={`p-4 rounded-lg border ${
            darkMode
              ? "bg-[#1E1E1E] border-[#383838]"
              : "bg-gray-50 border-gray-100"
          }`}
        >
          <h3 className={`text-sm font-semibold mb-2 ${
            darkMode ? "text-purple-400" : "text-purple-700"
          }`}>
            Avg Score
          </h3>

          <p className="text-3xl font-bold">
            {performance.avgAssignmentScore}
          </p>
        </div>

      </div>

    </div>
  );
}