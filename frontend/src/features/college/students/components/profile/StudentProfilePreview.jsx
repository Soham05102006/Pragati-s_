
import StudentProfileCard from "../cards/StudentProfileCard"
import AcademicDetails from "./AcademicDetails"
import PlacementDetails from "./PlacementDetails"
import SkillsSection from "./SkillsSection"

const StudentProfilePreview = ({
  student,
  onClose,
  onEdit,
  darkMode,
}) => (
  <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 px-4 py-5">

    <div
      className={`rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl border ${
        darkMode
          ? "bg-[#080B12] border-[#263449]"
          : "bg-gray-50 border-gray-200"
      }`}
    >
      {/* Header */}
      <div
        className={`sticky top-0 z-10 flex items-center justify-between gap-3 p-5 border-b rounded-t-2xl ${
          darkMode
            ? "border-[#263449] bg-[#111827]"
            : "border-gray-200 bg-white"
        }`}
      >
        <div>
          <h2
            className={`text-base font-semibold ${
              darkMode ? "text-gray-100" : "text-gray-800"
            }`}
          >
            Student Profile
          </h2>

          <p
            className={`text-xs mt-1 ${
              darkMode ? "text-gray-500" : "text-gray-400"
            }`}
          >
            Student information and academic details
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Edit */}
          <button
            type="button"
            onClick={onEdit}
            className={`text-sm font-medium rounded-lg px-4 py-2 border transition-colors duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
              darkMode
                ? "text-blue-400 border-blue-500/30 bg-blue-500/10 hover:bg-blue-500/20"
                : "text-blue-600 border-blue-200 bg-blue-50 hover:bg-blue-100"
            }`}
          >
            Edit
          </button>

          {/* Close */}
          <button
            type="button"
            onClick={onClose}
            className={`text-sm font-medium rounded-lg px-4 py-2 border transition-colors duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
              darkMode
                ? "text-gray-400 border-[#263449] hover:bg-[#1E293B] hover:text-gray-200"
                : "text-gray-500 border-gray-200 hover:bg-gray-100 hover:text-gray-700"
            }`}
          >
            Close
          </button>
        </div>
      </div>

      {/* Profile Content */}
      <div className="p-5 flex flex-col gap-4">

        <StudentProfileCard
          student={student}
          darkMode={darkMode}
        />

        {/* Academic and Placement Details */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <AcademicDetails
            student={student}
            darkMode={darkMode}
          />

          <PlacementDetails
            student={student}
            darkMode={darkMode}
          />
        </div>

        {/* Skills */}
        <SkillsSection
          student={student}
          darkMode={darkMode}
        />

        {/* Contact Information */}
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
            Contact Information
          </h3>

          <div className="space-y-3">
            <p
              className={`text-sm wrap-break-words ${
                darkMode ? "text-gray-400" : "text-gray-600"
              }`}
            >
              <span className="text-blue-500 mr-2">✉</span>
              {student.email || "N/A"}
            </p>

            <p
              className={`text-sm ${
                darkMode ? "text-gray-400" : "text-gray-600"
              }`}
            >
              <span className="text-blue-500 mr-2">☎</span>
              {student.phone || "N/A"}
            </p>

            <p
              className={`text-sm wrap-break-words ${
                darkMode ? "text-gray-400" : "text-gray-600"
              }`}
            >
              <span className="text-blue-500 mr-2">⌖</span>
              {student.address || "—"}
            </p>
          </div>
        </div>

      </div>
    </div>
  </div>
)

export default StudentProfilePreview
