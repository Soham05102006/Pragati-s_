
import { useState } from "react"
import { generateStudentCode } from "../../services/studentService"
import { validateStudent } from "../../validations/studentValidation"
import {
  DEPARTMENTS,
  COURSES,
  BATCHES,
  SEMESTERS,
  PLACEMENT_STATUSES,
  RESUME_STATUSES,
} from "../../constants/studentConstants"

const EMPTY_FORM = {
  name: "",
  enrollmentNo: "",
  email: "",
  phone: "",
  department: "",
  course: "",
  batch: "",
  semester: "",
  cgpa: "",
  placementStatus: "Eligible",
  resumeStatus: "Not Uploaded",
  skills: "",
  address: "",
  linkedin: "",
  github: "",
  placedAt: "",
  package: "",
}

const inp = (darkMode) =>
  `w-full rounded-lg px-4 h-10 outline-none text-sm border transition-colors duration-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 ${
    darkMode
      ? "bg-[#0B1220] text-gray-300 border-[#263449] placeholder:text-gray-600"
      : "bg-gray-50 text-gray-700 border-gray-200 placeholder:text-gray-400"
  }`

const sel = (darkMode) =>
  `w-full rounded-lg px-4 h-10 outline-none text-sm border cursor-pointer transition-colors duration-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 ${
    darkMode
      ? "bg-[#0B1220] text-gray-300 border-[#263449]"
      : "bg-gray-50 text-gray-700 border-gray-200"
  }`

const lbl = (darkMode) =>
  `text-xs font-medium mb-1.5 block ${
    darkMode ? "text-gray-400" : "text-gray-600"
  }`

const StudentForm = ({
  onSubmit,
  onCancel,
  loading,
  darkMode,
}) => {
  const [form, setForm] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState("")

  const set = (f) => (e) => {
    setForm({ ...form, [f]: e.target.value })
    setErrors((prev) => ({ ...prev, [f]: "" }))
  }

  const handleSubmit = async () => {
    setServerError("")

    const skillsArray = form.skills
      ? form.skills.split(",").map((s) => s.trim()).filter(Boolean)
      : []

    const parsedCgpa =
      form.cgpa !== "" ? parseFloat(form.cgpa) : null

    const parsedSemester =
      form.semester !== "" ? parseInt(form.semester) : null

    const cleanedPhone = form.phone
      ? String(form.phone).replace(/[\s\-\(\)\+]/g, "")
      : ""

    const normalizedPhone =
      cleanedPhone.startsWith("91") && cleanedPhone.length === 12
        ? cleanedPhone.slice(2)
        : cleanedPhone

    const data = {
      ...form,
      phone: normalizedPhone || form.phone,
      skills: skillsArray,
      cgpa: parsedCgpa,
      semester: parsedSemester,
    }

    const { isValid, errors: err } = validateStudent(data)

    if (!isValid) {
      setErrors(err)
      return
    }

    setErrors({})

    const res = await onSubmit(data)

    if (res && !res.success) {
      const msg = res.errors?.length
        ? res.errors.join(", ")
        : res.message || "Failed to add student."

      setServerError(msg)

      if (res.conflictField) {
        setErrors((prev) => ({
          ...prev,
          [res.conflictField]: res.message,
        }))
      }
    }
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 px-4 py-5">

      <div
        className={`rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl border ${
          darkMode
            ? "bg-[#080B12] border-[#263449]"
            : "bg-white border-gray-200"
        }`}
      >
        {/* Header */}
        <div
          className={`sticky top-0 z-10 flex items-center justify-between p-5 border-b ${
            darkMode
              ? "bg-[#111827] border-[#263449]"
              : "bg-white border-gray-200"
          }`}
        >
          <div>
            <h2
              className={`text-base font-semibold ${
                darkMode ? "text-gray-100" : "text-gray-800"
              }`}
            >
              Add New Student
            </h2>

            <p
              className={`text-xs mt-1 ${
                darkMode ? "text-gray-500" : "text-gray-400"
              }`}
            >
              Enter student and academic information
            </p>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Close form"
            className={`text-lg px-2 cursor-pointer transition-colors ${
              darkMode
                ? "text-gray-500 hover:text-gray-200"
                : "text-gray-400 hover:text-gray-700"
            }`}
          >
            ✕
          </button>
        </div>

        {/* Form Fields */}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            handleSubmit()
          }}
          className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          {[
            {
              label: "Full Name *",
              field: "name",
              placeholder: "Rahul Sharma",
              autoComplete: "off",
            },
            {
              label: "Student ID / Enrollment No *",
              field: "enrollmentNo",
              placeholder: "2023CS001",
              autoComplete: "off",
            },
            {
              label: "Email *",
              field: "email",
              placeholder: "rahul@college.edu",
              type: "email",
              autoComplete: "email",
            },
            {
              label: "Phone *",
              field: "phone",
              placeholder: "9876543210",
              autoComplete: "tel",
            },
            {
              label: "Address",
              field: "address",
              placeholder: "123 MG Road, Delhi",
              autoComplete: "street-address",
            },
            {
              label: "CGPA *",
              field: "cgpa",
              placeholder: "8.65",
              type: "number",
              autoComplete: "off",
            },
          ].map(
            ({
              label,
              field,
              placeholder,
              type = "text",
              autoComplete = "off",
            }) => (
              <div key={field}>
                <label className={lbl(darkMode)}>
                  {label}
                </label>

                <input
                  type={type}
                  name={field}
                  autoComplete={autoComplete}
                  className={inp(darkMode)}
                  value={form[field]}
                  onChange={set(field)}
                  placeholder={placeholder}
                />
                {field === "enrollmentNo" && (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const res = await generateStudentCode()
                        if (res?.studentCode) {
                          setForm((prev) => ({ ...prev, enrollmentNo: res.studentCode }))
                          setErrors((prev) => ({ ...prev, enrollmentNo: "" }))
                        }
                      } catch {}
                    }}
                    className="mt-1.5 text-xs font-semibold text-blue-500 hover:text-blue-400 cursor-pointer"
                  >
                    + Auto-generate Student ID
                  </button>
                )}

                {errors[field] && (
                  <p className="text-red-400 text-xs mt-1">
                    {errors[field]}
                  </p>
                )}
              </div>
            )
          )}

          {/* Department */}
          <div>
            <label className={lbl(darkMode)}>Department *</label>

            <select
              name="department"
              className={sel(darkMode)}
              value={form.department}
              onChange={set("department")}
            >
              <option value="">Select Department</option>
              {DEPARTMENTS.filter((d) => d !== "All").map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>

            {errors.department && (
              <p className="text-red-400 text-xs mt-1">
                {errors.department}
              </p>
            )}
          </div>

          {/* Course */}
          <div>
            <label className={lbl(darkMode)}>Course *</label>

            <select
              name="course"
              className={sel(darkMode)}
              value={form.course}
              onChange={set("course")}
            >
              <option value="">Select Course</option>
              {COURSES.filter((c) => c !== "All").map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            {errors.course && (
              <p className="text-red-400 text-xs mt-1">
                {errors.course}
              </p>
            )}
          </div>

          {/* Batch */}
          <div>
            <label className={lbl(darkMode)}>Batch *</label>

            <select
              name="batch"
              className={sel(darkMode)}
              value={form.batch}
              onChange={set("batch")}
            >
              <option value="">Select Batch</option>
              {BATCHES.filter((b) => b !== "All").map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>

            {errors.batch && (
              <p className="text-red-400 text-xs mt-1">
                {errors.batch}
              </p>
            )}
          </div>

          {/* Semester */}
          <div>
            <label className={lbl(darkMode)}>Semester *</label>

            <select
              name="semester"
              className={sel(darkMode)}
              value={form.semester}
              onChange={set("semester")}
            >
              <option value="">Select Semester</option>
              {SEMESTERS.filter((s) => s !== "All").map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>

            {errors.semester && (
              <p className="text-red-400 text-xs mt-1">
                {errors.semester}
              </p>
            )}
          </div>

          {/* Placement Status */}
          <div>
            <label className={lbl(darkMode)}>
              Placement Status *
            </label>

            <select
              name="placementStatus"
              className={sel(darkMode)}
              value={form.placementStatus}
              onChange={set("placementStatus")}
            >
              {PLACEMENT_STATUSES.filter((s) => s !== "All").map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          {/* Resume Status */}
          <div>
            <label className={lbl(darkMode)}>Resume Status</label>

            <select
              name="resumeStatus"
              className={sel(darkMode)}
              value={form.resumeStatus}
              onChange={set("resumeStatus")}
            >
              {RESUME_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          {/* Placement Information */}
          {form.placementStatus === "Placed" && (
            <>
              <div>
                <label className={lbl(darkMode)}>Placed At</label>

                <input
                  name="placedAt"
                  autoComplete="off"
                  className={inp(darkMode)}
                  value={form.placedAt}
                  onChange={set("placedAt")}
                  placeholder="TCS, Infosys..."
                />
              </div>

              <div>
                <label className={lbl(darkMode)}>Package</label>

                <input
                  name="package"
                  autoComplete="off"
                  className={inp(darkMode)}
                  value={form.package}
                  onChange={set("package")}
                  placeholder="7.5 LPA"
                />
              </div>
            </>
          )}

          {/* Skills */}
          <div className="sm:col-span-2">
            <label className={lbl(darkMode)}>
              Skills (comma separated)
            </label>

            <input
              name="skills"
              autoComplete="off"
              className={inp(darkMode)}
              value={form.skills}
              onChange={set("skills")}
              placeholder="React, Node.js, Python"
            />
          </div>

          {/* LinkedIn */}
          <div>
            <label className={lbl(darkMode)}>LinkedIn</label>

            <input
              name="linkedin"
              autoComplete="off"
              className={inp(darkMode)}
              value={form.linkedin}
              onChange={set("linkedin")}
              placeholder="linkedin.com/in/..."
            />
          </div>

          {/* GitHub */}
          <div>
            <label className={lbl(darkMode)}>GitHub</label>

            <input
              name="github"
              autoComplete="off"
              className={inp(darkMode)}
              value={form.github}
              onChange={set("github")}
              placeholder="github.com/..."
            />
          </div>
        </form>

        {/* Footer */}
        <div
          className={`p-5 border-t ${
            darkMode ? "border-[#263449]" : "border-gray-200"
          }`}
        >
          {serverError && (
            <div className="p-3 mb-3 bg-red-500/10 border border-red-500/30 rounded-lg">
              <p className="text-red-400 text-xs font-medium">
                {serverError}
              </p>
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row gap-3">

            {/* Add Student */}
            <button
              type="button"
              onClick={handleSubmit}
              disabled={loading}
              className="flex-1 bg-blue-600 text-white rounded-lg h-10 text-sm font-semibold hover:bg-blue-500 transition-colors duration-200 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              {loading ? "Adding..." : "Add Student"}
            </button>

            {/* Cancel */}
            <button
              type="button"
              onClick={onCancel}
              className={`flex-1 rounded-lg h-10 text-sm font-semibold cursor-pointer transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                darkMode
                  ? "bg-[#1E293B] text-gray-300 hover:bg-[#263449]"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              Cancel
            </button>

          </div>
        </div>
      </div>
    </div>
  )
}

export default StudentForm
