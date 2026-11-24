import { useState } from "react"
import { validateStudent } from "../../validations/studentValidation"
import { DEPARTMENTS, COURSES, BATCHES, SEMESTERS, PLACEMENT_STATUSES, RESUME_STATUSES } from "../../constants/studentConstants"

const EMPTY_FORM = {
  name: "", enrollmentNo: "", email: "", phone: "", department: "",
  course: "", batch: "", semester: "", cgpa: "", placementStatus: "Eligible",
  resumeStatus: "Not Uploaded", skills: "", address: "", linkedin: "",
  github: "", placedAt: "", package: "",
}

const inp = (darkMode) => darkMode
  ? "w-full bg-[#1A1A1A] rounded-xl px-4 h-10 outline-none text-gray-300 text-sm border border-[#3D3D3D] focus:border-[#ff6d34]"
  : "w-full bg-gray-50 rounded-xl px-4 h-10 outline-none text-gray-600 text-sm border border-gray-200 focus:border-blue-400"
const sel = (darkMode) => darkMode
  ? "w-full bg-[#1A1A1A] rounded-xl px-4 h-10 outline-none text-gray-300 text-sm border border-[#3D3D3D] cursor-pointer focus:border-[#ff6d34]"
  : "w-full bg-gray-50 rounded-xl px-4 h-10 outline-none text-gray-600 text-sm border border-gray-200 cursor-pointer focus:border-blue-400"
const lbl = (darkMode) => darkMode ? "text-xs text-gray-500 mb-1 block" : "text-xs text-gray-400 mb-1 block"

const StudentForm = ({ onSubmit, onCancel, loading, darkMode }) => {
  const [form, setForm] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState("")

  const set = (f) => (e) => setForm({ ...form, [f]: e.target.value })

  const handleSubmit = async () => {
    setServerError("")
    const skillsArray = form.skills ? form.skills.split(",").map((s) => s.trim()).filter(Boolean) : []

    const parsedCgpa = form.cgpa !== "" ? parseFloat(form.cgpa) : null
    const parsedSemester = form.semester !== "" ? parseInt(form.semester) : null
    const cleanedPhone = form.phone ? String(form.phone).replace(/[\s\-\(\)\+]/g, "") : ""
    const normalizedPhone = cleanedPhone.startsWith("91") && cleanedPhone.length === 12 ? cleanedPhone.slice(2) : cleanedPhone

    const data = {
      ...form,
      phone: normalizedPhone || form.phone,
      skills: skillsArray,
      cgpa: parsedCgpa,
      semester: parsedSemester,
    }

    const { isValid, errors: err } = validateStudent(data)
    if (!isValid) { setErrors(err); return }

    const res = await onSubmit(data)
    if (res && !res.success) {
      const msg = res.errors?.length
        ? res.errors.join(", ")
        : res.message || "Failed to add student."
      setServerError(msg)
      if (res.conflictField) {
        setErrors((prev) => ({ ...prev, [res.conflictField]: res.message }))
      }
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
      <div className={`rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl ${darkMode ? 'bg-[#2D2D2D] border border-[#3D3D3D]' : 'bg-white'}`}>
        <div className={`flex items-center justify-between p-5 border-b ${darkMode ? 'border-[#3D3D3D]' : 'border-gray-100'}`}>
          <h2 className={`text-base font-bold ${darkMode ? 'text-white' : 'text-gray-800'}`}>Add New Student</h2>
          <button onClick={onCancel} className={`cursor-pointer text-xl ${darkMode ? 'text-gray-400 hover:text-gray-300' : 'text-gray-400 hover:text-gray-600'}`}>✕</button>
        </div>
        <form
  onSubmit={(e) => e.preventDefault()}
  className="p-5 gap-4"
  style={{
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))"
  }}
>
          {[
            { label: "Full Name *", field: "name", placeholder: "Rahul Sharma", autoComplete: "off" },
            { label: "Enrollment No *", field: "enrollmentNo", placeholder: "2023CS001", autoComplete: "off" },
            { label: "Email *", field: "email", placeholder: "rahul@college.edu", type: "email", autoComplete: "email" },
            { label: "Phone *", field: "phone", placeholder: "9876543210", autoComplete: "tel" },
            { label: "Address", field: "address", placeholder: "123 MG Road, Delhi", autoComplete: "street-address" },
            { label: "CGPA *", field: "cgpa", placeholder: "8.65", type: "number", autoComplete: "off" },
          ].map(({ label, field, placeholder, type = "text", autoComplete = "off" }) => (
            <div key={field}>
              <label className={lbl(darkMode)}>{label}</label>
              <input type={type} name={field} autoComplete={autoComplete} className={inp(darkMode)} value={form[field]} onChange={set(field)} placeholder={placeholder} />
              {errors[field] && <p className="text-red-400 text-xs mt-1">{errors[field]}</p>}
            </div>
          ))}

          <div>
            <label className={lbl(darkMode)}>Department *</label>
            <select name="department" className={sel(darkMode)} value={form.department} onChange={set("department")}>
              <option value="">Select Department</option>
              {DEPARTMENTS.filter((d) => d !== "All").map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            {errors.department && <p className="text-red-400 text-xs mt-1">{errors.department}</p>}
          </div>

          <div>
            <label className={lbl(darkMode)}>Course *</label>
            <select name="course" className={sel(darkMode)} value={form.course} onChange={set("course")}>
              <option value="">Select Course</option>
              {COURSES.filter((c) => c !== "All").map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            {errors.course && <p className="text-red-400 text-xs mt-1">{errors.course}</p>}
          </div>

          <div>
            <label className={lbl(darkMode)}>Batch *</label>
            <select name="batch" className={sel(darkMode)} value={form.batch} onChange={set("batch")}>
              <option value="">Select Batch</option>
              {BATCHES.filter((b) => b !== "All").map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
            {errors.batch && <p className="text-red-400 text-xs mt-1">{errors.batch}</p>}
          </div>

          <div>
            <label className={lbl(darkMode)}>Semester *</label>
            <select name="semester" className={sel(darkMode)} value={form.semester} onChange={set("semester")}>
              <option value="">Select Semester</option>
              {SEMESTERS.filter((s) => s !== "All").map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            {errors.semester && <p className="text-red-400 text-xs mt-1">{errors.semester}</p>}
          </div>

          <div>
            <label className={lbl(darkMode)}>Placement Status *</label>
            <select name="placementStatus" className={sel(darkMode)} value={form.placementStatus} onChange={set("placementStatus")}>
              {PLACEMENT_STATUSES.filter((s) => s !== "All").map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          <div>
            <label className={lbl(darkMode)}>Resume Status</label>
            <select name="resumeStatus" className={sel(darkMode)} value={form.resumeStatus} onChange={set("resumeStatus")}>
              {RESUME_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          {form.placementStatus === "Placed" && (
            <>
              <div>
                <label className={lbl(darkMode)}>Placed At</label>
                <input name="placedAt" autoComplete="off" className={inp(darkMode)} value={form.placedAt} onChange={set("placedAt")} placeholder="TCS, Infosys..." />
              </div>
              <div>
                <label className={lbl(darkMode)}>Package</label>
                <input name="package" autoComplete="off" className={inp(darkMode)} value={form.package} onChange={set("package")} placeholder="7.5 LPA" />
              </div>
            </>
          )}

          <div className="md:col-span-2">
            <label className={lbl(darkMode)}>Skills (comma separated)</label>
            <input name="skills" autoComplete="off" className={inp(darkMode)} value={form.skills} onChange={set("skills")} placeholder="React, Node.js, Python" />
          </div>

          <div>
            <label className={lbl(darkMode)}>LinkedIn</label>
            <input name="linkedin" autoComplete="off" className={inp(darkMode)} value={form.linkedin} onChange={set("linkedin")} placeholder="linkedin.com/in/..." />
          </div>

          <div>
            <label className={lbl(darkMode)}>GitHub</label>
            <input name="github" autoComplete="off" className={inp(darkMode)} value={form.github} onChange={set("github")} placeholder="github.com/..." />
          </div>
        </form>

        <div className={`p-5 border-t ${darkMode ? 'border-[#3D3D3D]' : 'border-gray-100'}`}>
          {serverError && (
            <div className="p-3 mb-3 bg-red-500/10 border border-red-500/30 rounded-xl">
              <p className="text-red-400 text-xs font-semibold">{serverError}</p>
            </div>
          )}
          <div className="flex gap-3">
            <button
              onClick={handleSubmit}
              disabled={loading}
              className="flex-1 bg-[#ff6d34] text-white rounded-xl h-10 text-sm font-semibold hover:bg-[#e85d2b] cursor-pointer disabled:opacity-60"
            >
              {loading ? "Adding..." : "Add Student"}
            </button>
            <button
              onClick={onCancel}
              className={`flex-1 rounded-xl h-10 text-sm font-semibold cursor-pointer ${darkMode ? 'bg-[#1A1A1A] text-gray-300 hover:bg-[#3D3D3D]' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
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