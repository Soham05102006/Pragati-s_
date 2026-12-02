import { formatRelativeTime } from "../../utils/dashboardHelpers";

const RecentUpdates = ({ darkMode, updates = [], loading = false, error = null }) => {
  return (
    <div className={`rounded-xl border p-5 ${
      darkMode
        ? "bg-[#172B4D] border-[#315783]"
        : "bg-[#F4F8FF] border-blue-200 shadow"
    }`}>
      <h2 className={`text-lg font-semibold mb-5 ${
        darkMode ? "text-white" : "text-[#2D3436]"
      }`}>
        Recent Updates
      </h2>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((key) => (
            <div
              key={key}
              className={`h-10 rounded-lg animate-pulse ${
                darkMode ? "bg-[#10213B]" : "bg-gray-100"
              }`}
            />
          ))}
        </div>
      ) : error ? (
        <p className={`text-sm ${darkMode ? "text-red-400" : "text-red-500"}`}>
          {error}
        </p>
      ) : updates.length ? (
        <ul className="space-y-3">
          {updates.map((item) => (
            <li
              key={item.id}
              className={`border-b pb-2 ${
                darkMode ? "border-[#315783] text-gray-400" : "border-gray-100 text-gray-600"
              }`}
            >
              <div className="flex items-start gap-2">
                <span className="text-[#60A5FA] mt-0.5">&#9656;</span>
                <div className="min-w-0">
                  <p className={`text-sm ${darkMode ? "text-gray-300" : "text-gray-700"}`}>
                    {item.description || item.title}
                  </p>
                  {item.timestamp ? (
                    <p className={`text-xs mt-1 ${darkMode ? "text-gray-500" : "text-gray-400"}`}>
                      {formatRelativeTime(item.timestamp)}
                    </p>
                  ) : null}
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className={`text-sm ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
          No recent updates available.
        </p>
      )}
    </div>
  );
};

export default RecentUpdates;
