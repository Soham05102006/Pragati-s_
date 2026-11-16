import { Plus, BriefcaseBusiness } from "lucide-react";

export const DrivesHeader = ({ onCreateClick, totalDrives, activeDrives }) => {
  const hasStats =
    typeof totalDrives === "number" || typeof activeDrives === "number";

  return (
    <section className="mb-6 w-full">
      <div
        className="
          relative overflow-hidden rounded-3xl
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
          className="pointer-events-none absolute inset-0 opacity-100 dark:opacity-60"
          style={{
            backgroundImage:
              "radial-gradient(rgba(255,255,255,0.16) 1.5px, transparent 1.5px)",
            backgroundSize: "22px 22px",
          }}
        />

        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          {/* Header content */}
          <div className="min-w-0">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/15 px-3 py-1.5">
              <BriefcaseBusiness size={14} className="text-white" />
              <span className="text-xs font-semibold text-white">
                Recruitment management
              </span>
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Recruitment Drives
            </h1>

            <p className="mt-2 max-w-xl text-sm leading-6 text-white/85">
              Create, manage, and track your recruitment campaigns from one place.
            </p>

            {hasStats && (
              <div className="mt-5 flex flex-wrap gap-3">
                {typeof totalDrives === "number" && (
                  <div className="min-w-[110px] rounded-2xl border border-white/20 bg-white/15 px-4 py-3">
                    <strong className="block text-xl font-extrabold leading-tight text-white">
                      {totalDrives}
                    </strong>
                    <span className="text-xs text-white/75">Total drives</span>
                  </div>
                )}
                {typeof activeDrives === "number" && (
                  <div className="min-w-[110px] rounded-2xl border border-white/20 bg-white/15 px-4 py-3">
                    <strong className="block text-xl font-extrabold leading-tight text-white">
                      {activeDrives}
                    </strong>
                    <span className="text-xs text-white/75">Active</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Create Drive button */}
          <button
            type="button"
            onClick={onCreateClick}
            className="
              group inline-flex w-full shrink-0 sm:w-auto
              items-center justify-center gap-2
              rounded-xl
              !border !border-white
              !bg-white
              px-6 py-3
              text-sm font-bold !text-indigo-700
              shadow-md shadow-black/10
              transition-all duration-200
              hover:-translate-y-0.5 hover:!bg-indigo-50
              focus-visible:outline-none
              focus-visible:ring-2 focus-visible:ring-white
              focus-visible:ring-offset-2 focus-visible:ring-offset-indigo-600
              active:scale-[0.98]
            "
          >
            <Plus
              size={18}
              strokeWidth={2.4}
              className="transition-transform duration-200 group-hover:rotate-90"
            />
            <span>Create Drive</span>
          </button>
        </div>
      </div>
    </section>
  );
};