import ActivityCard from "./ActivityCard";

const ActivityFeed = ({ darkMode, activities = [] }) => {
  return (
    <div className={`rounded-xl border p-5 ${
      darkMode
        ? "bg-[#2D2D2D] border-[#3D3D3D]"
        : "bg-white border-gray-200 shadow"
    }`}>
      <h2 className={`text-lg font-semibold mb-5 ${
        darkMode ? "text-white" : "text-[#2D3436]"
      }`}>
        Recent Activities
      </h2>

      {activities.length ? (
        <div className="space-y-4">
          {activities.map((item) => (
            <ActivityCard key={item.id} darkMode={darkMode} {...item} />
          ))}
        </div>
      ) : (
        <p className={`text-sm ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
          No recent student activity is available.
        </p>
      )}
    </div>
  );
};

export default ActivityFeed;