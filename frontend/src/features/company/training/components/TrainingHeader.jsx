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
        px-4 py-6 sm:px-8 sm:py-8
        shadow-lg shadow-indigo-600/20
        dark:border dark:border-indigo-900
        dark:from-[#1e1b4b] dark:via-[#2e2a7a] dark:to-[#3b1d6e]
        dark:shadow-black/30
      "
    >
      <style>{`
        .tr-stats {
          display: grid !important;
          grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
          gap: 8px !important;
          width: 100% !important;
        }
        .tr-stat {
          display: flex !important;
          flex-direction: column !important;
          align-items: center !important;
          justify-content: center !important;
          min-width: 0 !important;
          min-height: 82px !important;
          padding: 12px 4px !important;
          text-align: center !important;
          border-radius: 16px !important;
          border: 1px solid rgba(255,255,255,0.25) !important;
          background: rgba(255,255,255,0.15) !important;
        }
        /* side-by-side only on laptop / desktop */
        @media (min-width: 1024px) {
          .tr-stats {
            display: flex !important;
            width: auto !important;
            flex-shrink: 0 !important;
            gap: 12px !important;
          }
          .tr-stat {
            min-width: 110px !important;
            min-height: 0 !important;
            padding: 16px 20px !important;
          }
        }
      `}</style>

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

      <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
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
          <div
            className="tr-stats"
            style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}
          >
            {stats.map((item) => (
              <div key={item.label} className="tr-stat">
                <strong className="block whitespace-nowrap text-[22px] font-extrabold leading-tight text-white sm:text-3xl">
                  {item.value}
                </strong>
                <span className="mt-1 text-[10px] font-medium leading-tight text-white/80 sm:text-xs">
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