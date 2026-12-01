
import StatusBadge from "../common/StatusBadge"

const PlacementDetails = ({ student, darkMode }) => (
  <div
    className={`rounded-xl border p-5 ${
      darkMode
        ? "bg-[#111827] border-[#263449]"
        : "bg-white border-gray-200"
    }`}
  >
    <h3
      className={`text-sm font-semibold mb-4 ${
        darkMode ? "text-gray-200" : "text-gray-800"
      }`}
    >
      Placement Details
    </h3>

    <div className="space-y-4">

      {/* Status */}
      <div className="flex justify-between items-center gap-3">
        <p
          className={`text-xs ${
            darkMode ? "text-gray-500" : "text-gray-400"
          }`}
        >
          Status
        </p>

        <StatusBadge
          status={student.placementStatus}
          darkMode={darkMode}
        />
      </div>

      {/* Placed At */}
      <div className="flex justify-between items-center gap-3">
        <p
          className={`text-xs ${
            darkMode ? "text-gray-500" : "text-gray-400"
          }`}
        >
          Placed At
        </p>

        <p
          className={`text-sm font-medium text-right ${
            darkMode ? "text-gray-300" : "text-gray-700"
          }`}
        >
          {student.placedAt || "—"}
        </p>
      </div>

      {/* Package */}
      <div className="flex justify-between items-center gap-3">
        <p
          className={`text-xs ${
            darkMode ? "text-gray-500" : "text-gray-400"
          }`}
        >
          Package
        </p>

        <p
          className={`text-sm font-medium text-right ${
            darkMode ? "text-gray-300" : "text-gray-700"
          }`}
        >
          {student.package || "—"}
        </p>
      </div>

      {/* Resume */}
      <div className="flex justify-between items-center gap-3">
        <p
          className={`text-xs ${
            darkMode ? "text-gray-500" : "text-gray-400"
          }`}
        >
          Resume
        </p>

        <p
          className={`text-sm font-medium text-right ${
            darkMode ? "text-gray-300" : "text-gray-700"
          }`}
        >
          {student.resumeStatus || "—"}
        </p>
      </div>

    </div>
  </div>
)

export default PlacementDetails
