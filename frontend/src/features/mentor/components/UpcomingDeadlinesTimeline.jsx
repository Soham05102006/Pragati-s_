export default function UpcomingDeadlinesTimeline({ projects = [] }) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const deadlines = projects
    .filter((project) => !["completed", "archived"].includes(project.status))
    .map((project) => ({ ...project, deadlineDate: new Date(project.deadline) }))
    .filter((project) => Number.isFinite(project.deadlineDate.getTime()) && project.deadlineDate >= today)
    .sort((a, b) => a.deadlineDate - b.deadlineDate)
    .slice(0, 4)
    .map((project) => {
      const daysRemaining = Math.ceil((project.deadlineDate - today) / (24 * 60 * 60 * 1000));
      return {
        id: project.id,
        title: project.title,
        label: daysRemaining === 0 ? "TODAY" : daysRemaining === 1 ? "TOMORROW" : `IN ${daysRemaining} DAYS`,
        deadline: project.deadlineDate.toLocaleDateString(),
        color: daysRemaining <= 1 ? "red" : daysRemaining <= 3 ? "blue" : "gray",
      };
    });

  return (
    <div className="bg-white rounded-2xl border p-6 shadow-sm">
      <h2 className="text-2xl font-semibold mb-6">
        Upcoming Deadlines
      </h2>

      <div className="relative pl-6 border-l-2 border-gray-200 space-y-6">
        {deadlines.map((item) => (
          <div key={item.id} className="relative">
            <span
              className={`absolute -left-[33px] top-1 w-4 h-4 rounded-full border-4
                ${
                  item.color === "red"
                    ? "bg-red-500 border-red-200"
                    : item.color === "blue"
                    ? "bg-[#004ac6] border-blue-200"
                    : "bg-gray-400 border-gray-200"
                }`}
            />

            <div
              className={`rounded-xl p-5
                ${
                  item.color === "red"
                    ? "bg-red-50"
                    : item.color === "blue"
                    ? "bg-blue-50"
                    : "bg-gray-100"
                }`}
            >
              <p
                className={`text-xs font-bold mb-2
                  ${
                    item.color === "red"
                      ? "text-red-600"
                      : item.color === "blue"
                      ? "text-[#004ac6]"
                      : "text-gray-600"
                  }`}
              >
                {item.label}
              </p>

              <h3 className="font-semibold">
                {item.title}
              </h3>

              <p className="text-gray-500 text-sm">
                Due {item.deadline}
              </p>
            </div>
          </div>
        ))}
        {deadlines.length === 0 && (
          <p className="text-sm text-gray-500">No upcoming deadlines have been set.</p>
        )}
      </div>
    </div>
  );
}