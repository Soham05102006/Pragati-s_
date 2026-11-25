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
    { key: "workMode", label: "Work Mode", sortable: false },
    { key: "location", label: "Location", sortable: false },
    { key: "status", label: "Status", sortable: false },
    { key: "deadline", label: "Deadline", sortable: true },
    { key: "actions", label: "Actions", sortable: false },
  ];

  const renderSortIcon = (column) => {
    if (sortColumn !== column) {
      return <ArrowUpDown size={13} className="text-slate-400 dark:text-slate-500" />;
    }

    return sortDirection === "asc" ? (
      <ArrowUp size={14} className="text-indigo-600 dark:text-indigo-400" />
    ) : (
      <ArrowDown size={14} className="text-indigo-600 dark:text-indigo-400" />
    );
  };

  return (
    <section className="w-full min-w-0 overflow-hidden rounded-2xl border border-t-4 border-slate-200 border-t-indigo-500 bg-white shadow-sm dark:border-slate-700 dark:border-t-indigo-500 dark:bg-[#1e293b]">

      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:px-5 dark:border-slate-700">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-500 text-white">
            <BriefcaseBusiness size={20} />
          </div>

          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white sm:text-base">
              All Recruitment Drives
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Manage your recruitment campaigns
            </p>
          </div>
        </div>

        <span className="shrink-0 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 dark:border-indigo-500/40 dark:bg-indigo-500/15 dark:text-indigo-300">
          {drives.length} {drives.length === 1 ? "Drive" : "Drives"}
        </span>
      </div>

      {drives.length === 0 ? (
        <div className="flex flex-col items-center px-5 py-14 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-500 dark:bg-indigo-500/15 dark:text-indigo-300">
            <BriefcaseBusiness size={25} />
          </div>

          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            No recruitment drives found
          </h3>

          <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
            Your recruitment drives will appear here once available.
          </p>
        </div>
      ) : (
        <>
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

          <div className="hidden w-full overflow-x-auto md:block">
            <table className="w-full min-w-[1250px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-indigo-50/70 dark:border-slate-700 dark:bg-slate-800/70">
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
                      className="whitespace-nowrap px-5 py-4 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300"
                    >
                      {column.sortable ? (
                        <button
                          type="button"
                          onClick={() => onSort?.(column.key)}
                          className="inline-flex items-center gap-2 rounded-md transition-colors hover:text-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:hover:text-indigo-300"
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

              <tbody className="divide-y divide-slate-100 dark:divide-slate-700 [&>tr]:transition-colors [&>tr:hover]:bg-indigo-50/60 dark:[&>tr:hover]:bg-indigo-500/10">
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