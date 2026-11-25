import { Users, UserCheck, Award, GraduationCap, UserX } from "lucide-react"

const StudentStatisticsCard = ({ students = [], darkMode }) => {
  const total = students.length
  const placed = students.filter((s) => s.placementStatus === "Placed").length
  const eligible = students.filter((s) => s.placementStatus === "Eligible").length
  const notEligible = students.filter((s) => s.placementStatus === "Not Eligible").length
  const validCgpas = students
    .map((s) => {
      if (s.cgpa === null || s.cgpa === undefined || s.cgpa === "") return null
      const n = typeof s.cgpa === "number" ? s.cgpa : parseFloat(s.cgpa)
      return Number.isFinite(n) ? n : null
    })
    .filter((n) => n !== null)
  const avgCgpa = validCgpas.length > 0
    ? (validCgpas.reduce((sum, n) => sum + n, 0) / validCgpas.length).toFixed(2)
    : "0.00"

  const stats = [
    { label: "Total Students", value: total, bg: darkMode ? "bg-[#ff6d34]/20" : "bg-orange-50", text: darkMode ? "text-[#ff6d34]" : "text-orange-700", icon: Users },
    { label: "Placed", value: placed, bg: darkMode ? "bg-[#00bea3]/20" : "bg-teal-50", text: darkMode ? "text-[#00bea3]" : "text-teal-700", icon: Award },
    { label: "Eligible", value: eligible, bg: darkMode ? "bg-[#ff6d34]/20" : "bg-amber-50", text: darkMode ? "text-[#ff6d34]" : "text-amber-700", icon: UserCheck },
    { label: "Not Eligible", value: notEligible, bg: darkMode ? "bg-red-500/20" : "bg-red-50", text: darkMode ? "text-red-400" : "text-red-700", icon: UserX },
    { label: "Avg CGPA", value: avgCgpa, bg: darkMode ? "bg-[#00bea3]/20" : "bg-violet-50", text: darkMode ? "text-[#00bea3]" : "text-violet-700", icon: GraduationCap },
  ]

  return (
    <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
      {stats.map((s, i) => (
        <div key={i} className={`${s.bg} rounded-2xl p-4 ${darkMode ? 'border border-[#3D3D3D]' : ''}`}>
          <div className="flex items-center justify-between mb-1">
            <p className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-400'}`}>{s.label}</p>
            <s.icon className="w-5 h-5" />
          </div>
          <p className={`text-2xl font-bold ${s.text}`}>{s.value}</p>
        </div>
      ))}
    </div>
  )
}

export default StudentStatisticsCard