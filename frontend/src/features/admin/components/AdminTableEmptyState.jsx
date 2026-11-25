import React from "react";
import { Inbox } from "lucide-react";

export default function AdminTableEmptyState({
  icon: Icon = Inbox,
  title = "No records found",
  description = "No items available to display.",
  colSpan = 8,
  darkMode = false,
}) {
  return (
    <tr>
      <td colSpan={colSpan} className="py-12 px-4 text-center">
        <div className="flex flex-col items-center justify-center max-w-sm mx-auto">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-3 border ${darkMode
                ? "bg-[#2A2A2A] border-[#383838] text-gray-400"
                : "bg-gray-50 border-gray-200 text-gray-400"
              }`}
          >
            <Icon className="w-6 h-6 stroke-[1.5]" />
          </div>
          <h3
            className={`text-sm font-semibold mb-1 ${darkMode ? "text-gray-200" : "text-gray-900"
              }`}
          >
            {title}
          </h3>
          <p
            className={`text-xs ${darkMode ? "text-gray-400" : "text-gray-500"
              }`}
          >
            {description}
          </p>
        </div>
      </td>
    </tr>
  );
}

export function AdminEmptyCard({
  icon: Icon = Inbox,
  title = "No records found",
  description = "No items available to display.",
  darkMode = false,
}) {
  return (
    <div
      className={`rounded-2xl border p-10 text-center max-w-md mx-auto ${darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-200 shadow-sm"
        }`}
    >
      <div
        className={`w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-3 border ${darkMode
            ? "bg-[#2A2A2A] border-[#383838] text-gray-400"
            : "bg-gray-50 border-gray-200 text-gray-400"
          }`}
      >
        <Icon className="w-6 h-6 stroke-[1.5]" />
      </div>
      <h3
        className={`text-sm font-semibold mb-1 ${darkMode ? "text-gray-200" : "text-gray-900"
          }`}
      >
        {title}
      </h3>
      <p
        className={`text-xs ${darkMode ? "text-gray-400" : "text-gray-500"
          }`}
      >
        {description}
      </p>
    </div>
  );
}

