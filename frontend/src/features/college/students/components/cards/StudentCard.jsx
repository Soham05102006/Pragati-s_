
import StatusBadge from "../common/StatusBadge"

import {
  getInitials,
  getCgpaColor,
  formatCgpa,
} from "../../utils/studentHelpers"

import {
  Eye,
  Pencil,
  Trash2,
  GraduationCap,
  Building2,
  CalendarDays,
} from "lucide-react"

const StudentCard = ({
  student,
  onView,
  onEdit,
  onDelete,
  darkMode,
}) => {
  return (
    <div
      className={`
        group relative flex flex-col
        min-w-0 rounded-xl border p-5
        transition-all duration-200 ease-in-out
        hover:-translate-y-1 hover:shadow-lg
        ${darkMode
          ? "bg-[#111827] border-[#263449] hover:border-blue-500/50 hover:shadow-black/20"
          : "bg-white border-gray-200 hover:border-blue-300 hover:shadow-gray-200/70"
        }
      `}
    >

      {/* Student Header */}
      <div className="flex items-center justify-between gap-3 mb-5">

        <div className="flex items-center gap-3 min-w-0">

          {/* Avatar */}
          <div
            className={`
              w-11 h-11 shrink-0 rounded-xl
              flex items-center justify-center
              text-sm font-bold
              transition-colors duration-200
              ${darkMode
                ? "bg-blue-500/10 text-blue-400"
                : "bg-blue-50 text-blue-600"
              }
            `}
          >
            {getInitials(student.name)}
          </div>

          {/* Student Name */}
          <div className="min-w-0">
            <h3
              className={`text-sm font-semibold truncate ${darkMode ? "text-gray-100" : "text-gray-800"
                }`}
              title={student.name}
            >
              {student.name}
            </h3>

            <p
              className={`text-xs mt-1 truncate ${darkMode ? "text-gray-500" : "text-gray-400"
                }`}
            >
              {student.enrollmentNo || "No enrollment number"}
            </p>
          </div>

        </div>

        {/* Placement Status */}
        <div className="shrink-0">
          <StatusBadge
            status={student.placementStatus}
            darkMode={darkMode}
          />
        </div>

      </div>

      {/* Divider */}
      <div
        className={`border-t mb-4 ${darkMode ? "border-[#263449]" : "border-gray-100"
          }`}
      />

      {/* Academic Information */}
      <div className="space-y-3 mb-5">

        {/* Department */}
        <div className="flex items-start gap-3">
          <Building2
            size={16}
            strokeWidth={1.8}
            className="text-blue-500 shrink-0 mt-0.5"
          />

          <div className="min-w-0 flex-1">
            <p
              className={`text-[10px] uppercase tracking-wide mb-1 ${darkMode ? "text-gray-500" : "text-gray-400"
                }`}
            >
              Department
            </p>

            <p
              className={`text-xs font-medium wrap-break-words ${darkMode ? "text-gray-300" : "text-gray-700"
                }`}
            >
              {student.department || "N/A"}
            </p>
          </div>
        </div>

        {/* Course */}
        <div className="flex items-start gap-3">
          <GraduationCap
            size={16}
            strokeWidth={1.8}
            className="text-blue-500 shrink-0 mt-0.5"
          />

          <div className="min-w-0 flex-1">
            <p
              className={`text-[10px] uppercase tracking-wide mb-1 ${darkMode ? "text-gray-500" : "text-gray-400"
                }`}
            >
              Course
            </p>

            <p
              className={`text-xs font-medium wrap-break-words ${darkMode ? "text-gray-300" : "text-gray-700"
                }`}
            >
              {student.course || "N/A"}
            </p>
          </div>
        </div>

        {/* Semester and Batch */}
        <div className="flex items-start gap-3">
          <CalendarDays
            size={16}
            strokeWidth={1.8}
            className="text-blue-500 shrink-0 mt-0.5"
          />

          <div className="min-w-0 flex-1">
            <p
              className={`text-[10px] uppercase tracking-wide mb-1 ${darkMode ? "text-gray-500" : "text-gray-400"
                }`}
            >
              Academic Details
            </p>

            <p
              className={`text-xs font-medium ${darkMode ? "text-gray-300" : "text-gray-700"
                }`}
            >
              Semester {student.semester ?? "N/A"}
              <span className="mx-1.5 text-gray-400">•</span>
              {student.batch || "N/A"}
            </p>
          </div>
        </div>

      </div>

      {/* CGPA Section */}
      {/* CGPA */}
      <div className="flex items-start gap-3">
        <GraduationCap
          size={16}
          strokeWidth={1.8}
          className="text-blue-500 shrink-0 mt-0.5"
        />

        <div className="min-w-0 flex-1">
          <p
            className={`text-[10px] uppercase tracking-wide mb-1 ${darkMode ? "text-gray-500" : "text-gray-400"
              }`}
          >
            CGPA
          </p>

          <p
            className={`text-xs font-medium ${darkMode ? "text-gray-300" : "text-gray-700"
              }`}
          >
            {formatCgpa(student.cgpa)}
          </p>
        </div>
      </div>

      {/* Action Buttons */}
      <div
        className={`grid grid-cols-3 gap-2 mt-auto pt-4 border-t ${darkMode ? "border-[#263449]" : "border-gray-100"
          }`}
      >

        {/* View */}
        <button
          type="button"
          onClick={() => onView(student)}
          title="View student details"
          aria-label={`View ${student.name}`}
          className={`
            flex items-center justify-center gap-1.5
            py-2 px-2 rounded-lg
            text-xs font-medium
            transition-colors duration-200
            focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500
            cursor-pointer
            ${darkMode
              ? "bg-blue-500/10 text-blue-400 hover:bg-blue-500/20"
              : "bg-blue-50 text-blue-600 hover:bg-blue-100"
            }
          `}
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
          className={`
            flex items-center justify-center gap-1.5
            py-2 px-2 rounded-lg
            text-xs font-medium
            transition-colors duration-200
            focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500
            cursor-pointer
            ${darkMode
              ? "bg-[#1E293B] text-gray-300 hover:bg-blue-500/15 hover:text-blue-400"
              : "bg-gray-100 text-gray-600 hover:bg-blue-50 hover:text-blue-600"
            }
          `}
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
          className={`
            flex items-center justify-center gap-1.5
            py-2 px-2 rounded-lg
            text-xs font-medium
            transition-colors duration-200
            focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500
            cursor-pointer
            ${darkMode
              ? "bg-red-500/10 text-red-400 hover:bg-red-500/20"
              : "bg-red-50 text-red-500 hover:bg-red-100"
            }
          `}
        >
          <Trash2 size={14} />
          Delete
        </button>

      </div>

    </div>
  )
}

export default StudentCard
