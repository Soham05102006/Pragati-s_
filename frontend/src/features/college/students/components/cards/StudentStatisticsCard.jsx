
import {
  Users,
  UserCheck,
  Award,
  GraduationCap,
  UserX,
} from "lucide-react"

const StudentStatisticsCard = ({ students, darkMode }) => {
  const totalStudents = students.length

  const placed = students.filter(
    (s) => s.placementStatus?.toLowerCase() === "placed"
  ).length

  const eligible = students.filter(
    (s) => s.placementStatus?.toLowerCase() === "eligible"
  ).length

  const notEligible = students.filter(
    (s) => s.placementStatus?.toLowerCase() === "not eligible"
  ).length

  const avgCGPA =
    totalStudents > 0
      ? (
          students.reduce(
            (sum, s) => sum + Number(s.cgpa || 0),
            0
          ) / totalStudents
        ).toFixed(2)
      : "0.00"

  const stats = [
    {
      title: "Total Students",
      value: totalStudents,
      icon: Users,
      description: "Registered students",
    },
    {
      title: "Placed",
      value: placed,
      icon: UserCheck,
      description: "Successfully placed",
    },
    {
      title: "Eligible",
      value: eligible,
      icon: Award,
      description: "Ready for placement",
    },
    {
      title: "Not Eligible",
      value: notEligible,
      icon: UserX,
      description: "Need improvement",
    },
    {
      title: "Avg CGPA",
      value: avgCGPA,
      icon: GraduationCap,
      description: "Academic performance",
    },
  ]

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 mb-6">

      {stats.map((stat) => {
        const Icon = stat.icon

        return (
          <div
            key={stat.title}
            className={`
              group relative overflow-hidden
              rounded-2xl p-5
              border
              transition-all duration-300 ease-out
              hover:-translate-y-1.5
              hover:shadow-xl
              ${
                darkMode
                  ? "bg-[#111827] border-[#25364D] hover:border-[#008CFF] hover:shadow-blue-500/10"
                  : "bg-white border-gray-200 hover:border-blue-400 hover:shadow-blue-500/10"
              }
            `}
          >
            {/* Subtle background glow */}
            <div
              className="
                absolute -top-12 -right-12
                w-32 h-32 rounded-full
                bg-blue-500/10 blur-3xl
                opacity-0
                group-hover:opacity-100
                transition-opacity duration-500
                pointer-events-none
              "
            />

            <div className="relative z-10">

              {/* Card Header */}
              <div className="flex items-center justify-between mb-5">

                <p
                  className={`text-sm font-medium ${
                    darkMode ? "text-gray-400" : "text-gray-500"
                  }`}
                >
                  {stat.title}
                </p>

                {/* Icon */}
                <div
                  className="
                    w-11 h-11
                    flex items-center justify-center
                    rounded-xl
                    bg-blue-500/10
                    border border-blue-500/20
                    transition-all duration-300
                    group-hover:bg-[#008CFF]/20
                    group-hover:border-[#008CFF]/50
                    group-hover:scale-110
                    group-hover:rotate-3
                  "
                >
                  <Icon
                    size={21}
                    strokeWidth={1.8}
                    className="
                      text-[#008CFF]
                      transition-transform duration-300
                      group-hover:scale-110
                    "
                  />
                </div>

              </div>

              {/* Statistic Value */}
              <h2
                className={`
                  text-3xl font-bold tracking-tight
                  transition-colors duration-300
                  ${
                    darkMode
                      ? "text-white group-hover:text-[#38BDF8]"
                      : "text-gray-900 group-hover:text-[#007BFF]"
                  }
                `}
              >
                {stat.value}
              </h2>

              {/* Description */}
              <p
                className={`text-xs mt-2 ${
                  darkMode ? "text-gray-500" : "text-gray-400"
                }`}
              >
                {stat.description}
              </p>

            </div>

            {/* Bottom Blue Accent */}
            <div
              className="
                absolute bottom-0 left-0
                h-0.5 w-0
                bg-linear-to-r from-[#005BFF] to-[#00C2FF]
                group-hover:w-full
                transition-all duration-500 ease-out
              "
            />

          </div>
        )
      })}

    </div>
  )
}

export default StudentStatisticsCard
