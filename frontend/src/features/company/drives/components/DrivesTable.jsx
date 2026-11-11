
import { DriveRow } from "./DriveRow";
import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  BriefcaseBusiness,
} from "lucide-react";

export const DrivesTable = ({
  drives = [],
  onView,
  onEdit,
  onViewCandidates,
  onChangeStage,
  onDelete,
  sortColumn,
  sortDirection,
  onSort,
}) => {
  const columns = [
    { key: "driveName", label: "Drive Name", sortable: true },
    { key: "role", label: "Role", sortable: true },
    { key: "candidates", label: "Candidates", sortable: true },
    { key: "stage", label: "Status", sortable: false },
    { key: "deadline", label: "Deadline", sortable: true },
    { key: "actions", label: "Actions", sortable: false },
  ];

  const renderSortIcon = (column) => {
    if (sortColumn !== column) {
      return <ArrowUpDown size={13} className="text-gray-400 dark:text-gray-500" />;
    }

    return sortDirection === "asc" ? (
      <ArrowUp size={14} className="text-blue-600 dark:text-blue-400" />
    ) : (
      <ArrowDown size={14} className="text-blue-600 dark:text-blue-400" />
    );
  };

  return (
    <section className="w-full min-w-0 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">

      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-gray-100 px-4 py-4 sm:px-5 dark:border-gray-800">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400">
            <BriefcaseBusiness size={19} />
          </div>

          <div className="min-w-0">
            <h2 className="text-sm font-bold text-gray-900 dark:text-white sm:text-base">
              All Recruitment Drives
            </h2>
            <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
              Manage your recruitment campaigns
            </p>
          </div>
        </div>

        <span className="shrink-0 rounded-full border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs font-semibold text-gray-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300">
          {drives.length} {drives.length === 1 ? "Drive" : "Drives"}
        </span>
      </div>

      {/* Empty state */}
      {drives.length === 0 ? (
        <div className="flex flex-col items-center px-5 py-14 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gray-100 text-gray-400 dark:bg-gray-800 dark:text-gray-500">
            <BriefcaseBusiness size={25} />
          </div>

          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
            No recruitment drives found
          </h3>

          <p className="mt-1 max-w-sm text-sm text-gray-500 dark:text-gray-400">
            Your recruitment drives will appear here once available.
          </p>
        </div>
      ) : (
        <>
          {/* MOBILE CARD LAYOUT */}
          <div className="space-y-3 p-3 md:hidden">
            {drives.map((drive) => (
              <DriveRow
                key={drive.id}
                variant="mobile"
                drive={drive}
                onView={onView}
                onEdit={onEdit}
                onViewCandidates={onViewCandidates}
                onChangeStage={onChangeStage}
                onDelete={onDelete}
              />
            ))}
          </div>

          {/* TABLET / DESKTOP TABLE */}
          <div className="hidden w-full overflow-x-auto md:block">
            <table className="w-full min-w-[850px] border-collapse text-left">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50/80 dark:border-gray-800 dark:bg-gray-800/60">
                  {columns.map((column) => (
                    <th
                      key={column.key}
                      scope="col"
                      aria-sort={
                        column.sortable && sortColumn === column.key
                          ? sortDirection === "asc"
                            ? "ascending"
                            : "descending"
                          : column.sortable
                            ? "none"
                            : undefined
                      }
                      className="whitespace-nowrap px-5 py-4 text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400"
                    >
                      {column.sortable ? (
                        <button
                          type="button"
                          onClick={() => onSort?.(column.key)}
                          className="inline-flex items-center gap-2 rounded-md transition-colors hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:hover:text-blue-400"
                        >
                          {column.label}
                          {renderSortIcon(column.key)}
                        </button>
                      ) : (
                        column.label
                      )}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {drives.map((drive) => (
                  <DriveRow
                    key={drive.id}
                    variant="desktop"
                    drive={drive}
                    onView={onView}
                    onEdit={onEdit}
                    onViewCandidates={onViewCandidates}
                    onChangeStage={onChangeStage}
                    onDelete={onDelete}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
};
