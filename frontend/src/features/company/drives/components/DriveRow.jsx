import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import {
  MoreVertical,
  Eye,
  Pencil,
  Users,
  RefreshCw,
  Trash2,
  UserRound,
  CalendarDays,
  BriefcaseBusiness,
  MapPin,
} from "lucide-react";
import { StageBadge } from "./StageBadge";

export const DriveRow = ({
  drive,
  onView,
  onEdit,
  onViewCandidates,
  onChangeStage,
  onDelete,
  variant = "desktop",
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0 });

  const menuRef = useRef(null);
  const buttonRef = useRef(null);

  const updateMenuPosition = () => {
    if (!buttonRef.current) return;

    const rect = buttonRef.current.getBoundingClientRect();
    const menuHeight = 220;
    const menuWidth = 192;

    const top =
      rect.bottom + 8 + menuHeight > window.innerHeight
        ? Math.max(8, rect.top - menuHeight - 8)
        : rect.bottom + 8;

    const left = Math.max(
      8,
      Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8)
    );

    setMenuPosition({ top, left });
  };

  useEffect(() => {
    if (!isMenuOpen) return;

    const handleOutsideClick = (event) => {
      if (
        !menuRef.current?.contains(event.target) &&
        !buttonRef.current?.contains(event.target)
      ) {
        setIsMenuOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") setIsMenuOpen(false);
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    window.addEventListener("scroll", updateMenuPosition, true);
    window.addEventListener("resize", updateMenuPosition);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
      window.removeEventListener("scroll", updateMenuPosition, true);
      window.removeEventListener("resize", updateMenuPosition);
    };
  }, [isMenuOpen]);

  const handleAction = (callback) => {
    setIsMenuOpen(false);
    callback?.(drive);
  };

  const actions = [
    { label: "View Drive", icon: Eye, callback: onView },
    { label: "Edit Drive", icon: Pencil, callback: onEdit },
    { label: "View Candidates", icon: Users, callback: onViewCandidates },
    { label: "Change Status", icon: RefreshCw, callback: onChangeStage },
    { label: "Delete Drive", icon: Trash2, callback: onDelete, danger: true },
  ];

  const ActionMenu = () => (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => {
          if (!isMenuOpen) updateMenuPosition();
          setIsMenuOpen((previous) => !previous);
        }}
        aria-label="Drive actions"
        aria-expanded={isMenuOpen}
        className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-500 transition hover:border-gray-300 hover:bg-gray-50 hover:text-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-white"
      >
        <MoreVertical size={18} />
      </button>

      {isMenuOpen &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            style={{
              position: "fixed",
              top: menuPosition.top,
              left: menuPosition.left,
              width: 192,
              zIndex: 9999,
            }}
            className="overflow-hidden rounded-xl border border-indigo-700 bg-[#1e1b4b] py-1.5 shadow-xl"
          >
            {actions.map((action) => {
              const Icon = action.icon;

              return (
                <div key={action.label}>
                  {action.danger && (
                    <div className="my-1 border-t border-indigo-800" />
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleAction(action.callback)}
                    className={`flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm font-medium transition ${
                      action.danger
                        ? "text-red-400 hover:bg-red-500/10"
                        : "text-white hover:bg-indigo-900"
                    }`}
                  >
                    <Icon size={15} />
                    {action.label}
                  </button>
                </div>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );

  if (variant === "mobile") {
    return (
      <article className="relative rounded-xl border border-gray-200 bg-white p-4 shadow-sm transition-colors dark:border-gray-700 dark:bg-gray-800/70">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400">
              <BriefcaseBusiness size={18} />
            </div>

            <div className="min-w-0">
              <h3 className="break-words text-sm font-bold leading-5 text-gray-900 dark:text-white">
                {drive.driveName || "Untitled Drive"}
              </h3>
              <p className="mt-1 break-words text-xs text-gray-500 dark:text-gray-400">
                {drive.role || "Role not specified"}
              </p>
            </div>
          </div>

          <div className="shrink-0">
            <ActionMenu />
          </div>
        </div>

        <div className="my-4 border-t border-gray-100 dark:border-gray-700" />

        <div className="grid grid-cols-2 gap-x-3 gap-y-4">
          <div className="min-w-0">
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
              Candidates
            </p>
            <div className="flex items-center gap-2 text-sm font-semibold text-gray-700 dark:text-gray-200">
              <UserRound size={15} className="shrink-0 text-gray-400" />
              {drive.candidates ?? 0}
            </div>
          </div>

          <div className="min-w-0">
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
              Work Mode
            </p>
            <div className="text-sm font-medium text-gray-700 dark:text-gray-200">
              {drive.workMode || "Not specified"}
            </div>
          </div>

          <div className="min-w-0">
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
              Location
            </p>
            <div className="flex items-center gap-2 break-words text-sm font-medium text-gray-700 dark:text-gray-200">
              <MapPin size={15} className="shrink-0 text-gray-400" />
              <span>{drive.location || "Not specified"}</span>
            </div>
          </div>

          <div className="min-w-0">
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
              Deadline
            </p>
            <div className="flex items-center gap-2 break-words text-sm font-medium text-gray-700 dark:text-gray-200">
              <CalendarDays size={15} className="shrink-0 text-gray-400" />
              <span>{drive.deadline || "Not specified"}</span>
            </div>
          </div>

          <div className="col-span-2 min-w-0">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
              Drive Status
            </p>
            <StageBadge stage={drive.status} />
          </div>
        </div>
      </article>
    );
  }

  return (
    <tr className="transition-colors hover:bg-gray-50 dark:hover:bg-gray-800/60">
      <td className="whitespace-nowrap px-5 py-4">
        <div className="font-semibold text-gray-900 dark:text-white">
          {drive.driveName || "Untitled Drive"}
        </div>
      </td>

      <td className="px-5 py-4">
        <span className="text-sm text-gray-600 dark:text-gray-300">
          {drive.role || "Role not specified"}
        </span>
      </td>

      <td className="px-5 py-4">
        <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
          <UserRound size={15} className="text-gray-400" />
          {drive.candidates ?? 0}
        </div>
      </td>

      <td className="whitespace-nowrap px-5 py-4">
        <span className="text-sm text-gray-600 dark:text-gray-300">
          {drive.workMode || "Not specified"}
        </span>
      </td>

      <td className="px-5 py-4">
        <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
          <MapPin size={14} className="shrink-0 text-gray-400" />
          {drive.location || "Not specified"}
        </div>
      </td>

      <td className="px-5 py-4">
        <StageBadge stage={drive.status} />
      </td>

      <td className="whitespace-nowrap px-5 py-4">
        <div className="text-sm text-gray-600 dark:text-gray-300">
          {drive.deadline || "Not specified"}
        </div>
      </td>

      <td className="px-5 py-4">
        <ActionMenu />
      </td>
    </tr>
  );
};