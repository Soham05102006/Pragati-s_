
import { Plus, BriefcaseBusiness } from "lucide-react";

export const DrivesHeader = ({ onCreateClick }) => {
  return (
    <section className="mb-6 w-full px-3 sm:px-4 lg:px-5">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">

        {/* Header content */}
        <div className="min-w-0">
          <div className="mb-2 flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
              <BriefcaseBusiness size={17} />
            </span>

            <span className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Recruitment Management
            </span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-3xl">
            Recruitment Drives
          </h1>

          <p className="mt-1.5 max-w-xl text-sm leading-6 text-gray-500 dark:text-gray-400">
            Create, manage, and track your recruitment campaigns from one place.
          </p>
        </div>

        {/* Create Drive button */}
        <button
          type="button"
          onClick={onCreateClick}
          className="
            group inline-flex w-full shrink-0 sm:w-auto
            items-center justify-center gap-2
            rounded-lg
            !border !border-blue-600
            !bg-blue-600 dark:!bg-blue-500
            px-5 py-3
            text-sm font-semibold !text-white
            shadow-md shadow-blue-600/15
            transition-all duration-200
            hover:!border-blue-700 hover:!bg-blue-700
            dark:hover:!border-blue-400 dark:hover:!bg-blue-400
            hover:shadow-lg hover:shadow-blue-600/20
            focus-visible:outline-none
            focus-visible:ring-2 focus-visible:ring-blue-500
            focus-visible:ring-offset-2
            active:scale-[0.98]
          "
        >
          <Plus
            size={18}
            strokeWidth={2.3}
            className="transition-transform duration-200 group-hover:rotate-90"
          />

          <span>Create Drive</span>
        </button>
      </div>

      {/* Divider */}
      <div className="mt-6 h-px w-full bg-gray-200 dark:bg-gray-700/70" />
    </section>
  );
};
