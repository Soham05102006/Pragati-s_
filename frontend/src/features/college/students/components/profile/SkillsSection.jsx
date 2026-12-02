
const SkillsSection = ({ student, darkMode }) => (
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
      Skills
    </h3>

    {student.skills && student.skills.length > 0 ? (
      <div className="flex flex-wrap gap-2">
        {student.skills.map((skill) => (
          <span
            key={skill}
            className={`text-xs px-3 py-1.5 rounded-lg font-medium border ${
              darkMode
                ? "bg-blue-500/10 text-blue-400 border-blue-500/20"
                : "bg-blue-50 text-blue-600 border-blue-100"
            }`}
          >
            {skill}
          </span>
        ))}
      </div>
    ) : (
      <p
        className={`text-sm ${
          darkMode ? "text-gray-500" : "text-gray-400"
        }`}
      >
        No skills listed
      </p>
    )}

    {/* Social Profiles */}
    <div
      className={`mt-4 pt-4 space-y-3 border-t ${
        darkMode ? "border-[#263449]" : "border-gray-100"
      }`}
    >
      {student.linkedin && (
        <p
          className={`text-xs truncate ${
            darkMode ? "text-blue-400" : "text-blue-600"
          }`}
          title={student.linkedin}
        >
          🔗 {student.linkedin}
        </p>
      )}

      {student.github && (
        <p
          className={`text-xs truncate ${
            darkMode ? "text-gray-400" : "text-gray-600"
          }`}
          title={student.github}
        >
          💻 {student.github}
        </p>
      )}
    </div>
  </div>
)

export default SkillsSection
