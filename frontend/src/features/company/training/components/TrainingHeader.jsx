import { GraduationCap } from "lucide-react";

export const TrainingHeader = ({ totalPrograms, activePrograms, totalStudents }) => {
  const stats = [
    { label: "Total programs", value: totalPrograms },
    { label: "Active", value: activePrograms },
    { label: "Students enrolled", value: totalStudents },
  ].filter((item) => typeof item.value === "number");

  return (
    <div
      className="
        relative mb-6 overflow-hidden rounded-3xl
        bg-gradient-to-r from-indigo-600 via-[#6d5df0] to-violet-600
        px-5 py-7 sm:px-8 sm:py-8
        shadow-lg shadow-indigo-600/20
        dark:border dark:border-indigo-900
        dark:from-[#1e1b4b] dark:via-[#2e2a7a] dark:to-[#3b1d6e]
        dark:shadow-black/30
      "
    >
      {/* dotted pattern */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 dark:opacity-60"
        style={{
          backgroundImage:
            "radial-gradient(rgba(255,255,255,0.16) 1.5px, transparent 1.5px)",
          backgroundSize: "22px 22px",
        }}
      />

      <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        {/* Left: title */}
        <div className="min-w-0">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/15 px-3 py-1.5">
            <GraduationCap size={14} className="text-white" />
            <span className="text-xs font-semibold text-white">
              Training center
            </span>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Training Coordination
          </h1>

          <p className="mt-2 max-w-xl text-sm leading-6 text-white/85">
            Manage training programs and track student progress
          </p>
        </div>

        {/* Right: stat boxes */}
        {stats.length > 0 && (
          <div className="flex shrink-0 gap-3">
            {stats.map((item) => (
              <div
                key={item.label}
                className="min-w-[110px] flex-1 rounded-2xl border border-white/25 bg-white/15 px-4 py-4 text-center sm:flex-none sm:px-5"
              >
                <strong className="block text-3xl font-extrabold leading-tight text-white">
                  {item.value}
                </strong>
                <span className="text-xs font-medium text-white/80">
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};