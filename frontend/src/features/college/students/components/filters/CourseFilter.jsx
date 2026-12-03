import { COURSES } from "../../constants/studentConstants"

const CourseFilter = ({ value, onChange, darkMode }) => (
  <select
    value={value}
    onChange={(e) => onChange(e.target.value)}
    className={`h-10 px-3 rounded-xl text-sm outline-none cursor-pointer ${
      darkMode
        ? 'bg-[#080B12] border border-[#1E3A5F] text-gray-300 focus:border-[#005BFF]'
        : 'bg-white border border-gray-200 text-gray-600 focus:border-blue-400'
    }`}
  >
    {COURSES.map((c) => <option key={c} value={c}>{c === "All" ? "All Courses" : c}</option>)}
  </select>
)

export default CourseFilter