import StatusBadge from "../common/StatusBadge"
import RegistrationStatusBadge from "../../../../../components/common/RegistrationStatusBadge"
import {
  getInitials,
  getCgpaColor,
  formatCgpa,
} from "../../utils/studentHelpers"

import { Eye, Pencil, Trash2 } from "lucide-react"

const StudentRow = ({
  student,
  onView,
  onEdit,
  onDelete,
  darkMode,
}) => (
  <tr
    className={`border-b transition-colors duration-200 ${
      darkMode
        ? "border-[#263449] hover:bg-[#1A2638]"
        : "border-gray-100 hover:bg-blue-50/40"
    }`}
  >
    {/* Student */}
    <td className="py-3 px-5">
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={`w-9 h-9 rounded-lg flex items-center justify-center font-semibold text-xs shrink-0 ${
            darkMode
              ? "bg-blue-500/10 text-blue-400"
              : "bg-blue-50 text-blue-600"
          }`}
        >
          {getInitials(student.name)}
        </div>

        <div className="min-w-0">
          <p
            className={`text-sm font-medium truncate ${
              darkMode ? "text-gray-100" : "text-gray-800"
            }`}
          >
            {student.name}
          </p>
          <p
            className={`text-xs mt-0.5 font-mono ${
              darkMode ? "text-gray-500" : "text-gray-400"
            }`}
          >
            {student.studentCode || student.enrollmentNo || "N/A"}
          </p>
        </div>
      </div>
    </td>

    {/* Department */}
    <td className={`py-3 px-5 text-sm whitespace-nowrap ${
      darkMode ? "text-gray-300" : "text-gray-600"
    }`}>
      {student.department || "N/A"}
    </td>

    {/* Course */}
    <td className={`py-3 px-5 text-sm whitespace-nowrap ${
      darkMode ? "text-gray-300" : "text-gray-600"
    }`}>
      {student.course || "N/A"}
    </td>

    {/* Batch */}
    <td className={`py-3 px-5 text-sm whitespace-nowrap ${
      darkMode ? "text-gray-300" : "text-gray-600"
    }`}>
      {student.batch || "N/A"}
    </td>

    {/* Semester */}
    <td className={`py-3 px-5 text-sm whitespace-nowrap ${
      darkMode ? "text-gray-300" : "text-gray-600"
    }`}>
      Sem {student.semester ?? "N/A"}
    </td>

    {/* CGPA */}
    <td className={`py-3 px-5 text-sm font-medium whitespace-nowrap ${
      getCgpaColor(student.cgpa)
    }`}>
      {formatCgpa(student.cgpa)}
    </td>

    {/* Placement Status */}
    <td className="py-3 px-5">
      <StatusBadge
        status={student.placementStatus}
        darkMode={darkMode}
      />
    </td>

    {/* Registration Status */}
    <td className="py-3 px-5">
      <RegistrationStatusBadge status={student.registrationStatus || "Not Registered"} />
    </td>

    {/* Actions */}
    <td className="py-3 px-5">
      <div className="flex items-center gap-2">
        {/* View */}
        <button
          type="button"
          onClick={() => onView(student)}
          title="View student details"
          aria-label={`View ${student.name}`}
          className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
            darkMode
              ? "bg-blue-500/10 text-blue-400 hover:bg-blue-500/20"
              : "bg-blue-50 text-blue-600 hover:bg-blue-100"
          }`}
        >
          <Eye size={14} />
          View
        </button>

        {/* Edit */}
        <button
          type="button"
          onClick={() => onEdit(student)}
          title="Edit student details"
          aria-label={`Edit ${student.name}`}
          className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
            darkMode
              ? "bg-[#1E293B] text-gray-300 hover:bg-blue-500/15 hover:text-blue-400"
              : "bg-gray-100 text-gray-600 hover:bg-blue-50 hover:text-blue-600"
          }`}
        >
          <Pencil size={14} />
          Edit
        </button>

        {/* Delete */}
        <button
          type="button"
          onClick={() => onDelete(student)}
          title="Delete student"
          aria-label={`Delete ${student.name}`}
          className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${
            darkMode
              ? "bg-red-500/10 text-red-400 hover:bg-red-500/20"
              : "bg-red-50 text-red-500 hover:bg-red-100"
          }`}
        >
          <Trash2 size={14} />
          Delete
        </button>
      </div>
    </td>
  </tr>
)

export default StudentRow
