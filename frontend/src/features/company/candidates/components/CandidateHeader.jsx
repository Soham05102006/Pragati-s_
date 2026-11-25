import { Users } from "lucide-react";

export const CandidateHeader = ({ totalCandidates, shortlistedCount }) => {
  const hasStats =
    typeof totalCandidates === "number" || typeof shortlistedCount === "number";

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
            <Users size={14} className="text-white" />
            <span className="text-xs font-semibold text-white">
              Candidate pipeline
            </span>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Candidate Management
          </h1>

          <p className="mt-2 max-w-xl text-sm leading-6 text-white/85">
            View, track, and manage candidate applications throughout the
            recruitment process.
          </p>
        </div>

        {/* Right: stat boxes */}
        {hasStats && (
          <div className="flex shrink-0 gap-3">
            {typeof totalCandidates === "number" && (
              <div className="min-w-[130px] rounded-2xl border border-white/25 bg-white/15 px-5 py-4 text-center">
                <strong className="block text-3xl font-extrabold leading-tight text-white">
                  {totalCandidates}
                </strong>
                <span className="text-xs font-medium text-white/80">
                  Total candidates
                </span>
              </div>
            )}

            {typeof shortlistedCount === "number" && (
              <div className="min-w-[130px] rounded-2xl border border-white/25 bg-white/15 px-5 py-4 text-center">
                <strong className="block text-3xl font-extrabold leading-tight text-white">
                  {shortlistedCount}
                </strong>
                <span className="text-xs font-medium text-white/80">
                  Shortlisted
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};