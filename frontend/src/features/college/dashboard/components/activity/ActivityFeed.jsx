import ActivityCard from "./ActivityCard";

const ActivityFeed = ({ darkMode, activities = [], loading = false, error = null }) => {
  return (
    <div className={`rounded-xl border p-5 ${
      darkMode
        ? "bg-[#172B4D] border-[#315783]"
        : "bg-[#F4F8FF] border-blue-200 shadow"
    }`}>
      <h2 className={`text-lg font-semibold mb-5 ${
        darkMode ? "text-white" : "text-[#2D3436]"
      }`}>
        Recent Activities
      </h2>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((key) => (
            <div
              key={key}
              className={`h-16 rounded-xl animate-pulse ${
                darkMode ? "bg-[#10213B]" : "bg-gray-100"
              }`}
            />
          ))}
        </div>
      ) : error ? (
        <p className={`text-sm ${darkMode ? "text-red-400" : "text-red-500"}`}>
          {error}
        </p>
      ) : activities.length ? (
        <div className="space-y-4">
          {activities.map((item) => (
            <ActivityCard key={item.id} darkMode={darkMode} {...item} />
          ))}
        </div>
      ) : (
        <p className={`text-sm ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
          No recent activities yet. New student, nomination, and drive events will appear here.
        </p>
      )}
    </div>
  );
};

export default ActivityFeed;
