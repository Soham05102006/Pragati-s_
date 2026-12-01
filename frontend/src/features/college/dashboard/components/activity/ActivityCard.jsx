import { formatRelativeTime, normalizeActivityStatus } from "../../utils/dashboardHelpers";

const ActivityCard = ({ darkMode, title, description, timestamp, time, status }) => {
  const displayStatus = normalizeActivityStatus(status);
  const displayTime = formatRelativeTime(timestamp || time);

  return (
    <div className={`flex items-start justify-between gap-3 p-4 rounded-xl border ${
      darkMode
        ? "bg-[#10213B] border-[#315783]"
        : "bg-[#F4F8FF] border-blue-100 shadow-sm"
    }`}>
      <div className="min-w-0">
        <h3 className={`font-medium ${darkMode ? "text-gray-200" : "text-gray-800"}`}>{title}</h3>
        {description ? (
          <p className={`text-sm mt-0.5 ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
            {description}
          </p>
        ) : null}
        {displayTime ? (
          <p className={`text-xs mt-1 ${darkMode ? "text-gray-500" : "text-gray-400"}`}>
            {displayTime}
          </p>
        ) : null}
      </div>

      {displayStatus ? (
        <span
          className={`shrink-0 px-3 py-1 rounded-full text-xs font-medium
          ${
            displayStatus === "Completed"
              ? "bg-green-100 text-green-700"
              : displayStatus === "Pending"
              ? "bg-yellow-100 text-yellow-700"
              : "bg-[#60A5FA]/10 text-[#60A5FA]"
          }`}
        >
          {displayStatus}
        </span>
      ) : null}
    </div>
  );
};

export default ActivityCard;
