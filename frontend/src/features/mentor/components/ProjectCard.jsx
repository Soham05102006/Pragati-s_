import { useState, useRef, useEffect } from "react";
import {
  MoreVertical,
  ClipboardList,
  AlarmClock,
  Pencil,
  Eye,
  BarChart2,
  RefreshCw,
  Trash2,
  AlertCircle,
} from "lucide-react";

export default function ProjectCard({
  project,
  title,
  status,
  progress,
  students,
  tasks,
  deadline,
  avatars = [],
  showIssuesButton = false,
  onView = () => {},
  onViewIssues = () => {},
  onAnalytics = () => {},
  onEdit = () => {},
  onToggleStatus = () => {},
  onDelete = () => {},
}) {
  // Support both passing full project object or individual props
  const p = project || {
    title,
    status: status || "active",
    progress: progress ?? 0,
    students: students ?? 0,
    tasks: tasks ?? 0,
    deadline: deadline || "N/A",
    avatars: avatars || [],
    showIssuesButton: showIssuesButton || status === "risk",
  };

  const currentStatus = p.status || status || "active";
  const isRisk = currentStatus === "risk";
  const isCompleted = currentStatus === "completed";

  const hasIssues = p.showIssuesButton || isRisk;

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const badgeConfig = isRisk
    ? { text: "AT RISK", bg: "bg-orange-100 text-orange-700" }
    : isCompleted
    ? { text: "COMPLETED", bg: "bg-blue-100 text-blue-700" }
    : currentStatus === "draft"
    ? { text: "DRAFT", bg: "bg-gray-100 text-gray-700" }
    : currentStatus === "published"
    ? { text: "PUBLISHED", bg: "bg-green-100 text-green-700" }
    : { text: "ACTIVE", bg: "bg-green-100 text-green-700" };

  const progressBarColor = isRisk
    ? "bg-orange-500"
    : isCompleted
    ? "bg-green-600"
    : "bg-[#004AC6]";

  return (
    <div
      className="
        bg-white
        rounded-3xl
        border
        p-6
        shadow-sm
        hover:shadow-xl
        hover:-translate-y-1
        transition-all
        duration-300
        relative
      "
    >
      {/* Header */}
      <div className="flex items-center justify-between relative">
        <span
          className={`px-3 py-1 rounded-full text-xs font-semibold ${badgeConfig.bg}`}
        >
          {badgeConfig.text}
        </span>

        {/* Three dots menu */}
        <div className="relative" ref={menuRef}>
          <button
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="More options"
            className="text-gray-500 hover:text-black p-1.5 rounded-full hover:bg-gray-100 transition"
          >
            <MoreVertical className="w-5 h-5" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-8 w-48 bg-white rounded-2xl shadow-xl border border-gray-100 py-1.5 z-20 animate-in fade-in zoom-in-95 duration-150">
              <button
                onClick={() => {
                  setMenuOpen(false);
                  onView(p);
                }}
                className="w-full text-left px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-2"
              >
                <Eye className="w-3.5 h-3.5 text-gray-500" />
                View Details
              </button>

              {hasIssues && (
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onViewIssues(p);
                  }}
                  className="w-full text-left px-4 py-2 text-xs font-medium text-red-600 hover:bg-red-50 flex items-center gap-2"
                >
                  <AlertCircle className="w-3.5 h-3.5 text-red-500" />
                  View Blockers & Issues
                </button>
              )}

              <button
                onClick={() => {
                  setMenuOpen(false);
                  onAnalytics(p);
                }}
                className="w-full text-left px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-2"
              >
                <BarChart2 className="w-3.5 h-3.5 text-gray-500" />
                Project Analytics
              </button>

              <button
                onClick={() => {
                  setMenuOpen(false);
                  onEdit(p);
                }}
                className="w-full text-left px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-2"
              >
                <Pencil className="w-3.5 h-3.5 text-gray-500" />
                Edit Project
              </button>

              <button
                onClick={() => {
                  setMenuOpen(false);
                  onToggleStatus(p);
                }}
                className="w-full text-left px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-2"
              >
                <RefreshCw className="w-3.5 h-3.5 text-gray-500" />
                Toggle Status
              </button>

              <div className="border-t my-1 border-gray-100"></div>

              <button
                onClick={() => {
                  setMenuOpen(false);
                  onDelete(p);
                }}
                className="w-full text-left px-4 py-2 text-xs font-medium text-red-600 hover:bg-red-50 flex items-center gap-2"
              >
                <Trash2 className="w-3.5 h-3.5 text-red-500" />
                Archive Project
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Title */}
      <h2 className="text-[20px] font-bold text-[#141b2b] mt-5 leading-snug">
        {p.title}
      </h2>

      {/* Students */}
      <div className="flex items-center gap-3 mt-5">
        <div className="flex -space-x-2">
          {(p.avatars || []).slice(0, 2).map((avatar, index) => (
            <img
              key={index}
              src={avatar}
              alt=""
              className="w-8 h-8 rounded-full border-2 border-white object-cover"
            />
          ))}

          {p.students > 2 && (
            <div
              className="
                w-8
                h-8
                rounded-full
                bg-[#E8ECFF]
                border-2
                border-white
                flex
                items-center
                justify-center
                text-xs
                font-semibold
                text-[#141b2b]
              "
            >
              +{p.students - 2}
            </div>
          )}
        </div>

        <p className="text-gray-500 text-[15px]">
          {p.students} Students Enrolled
        </p>
      </div>

      {/* Progress */}
      <div className="mt-6">
        <div className="flex items-center justify-between text-sm mb-2">
          <span className="font-medium tracking-wide">
            PROGRESS
          </span>

          <span className="font-semibold">
            {p.progress}%
          </span>
        </div>

        <div className="w-full h-2 bg-[#EDF1F7] rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${progressBarColor}`}
            style={{ width: `${Math.min(100, Math.max(0, p.progress))}%` }}
          />
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between mt-7 text-sm">
        <div
          className={`flex items-center gap-2 font-medium ${
            isRisk ? "text-red-600" : "text-gray-600"
          }`}
        >
          <ClipboardList className="w-4 h-4" />
          <span>{p.tasks} Tasks</span>
        </div>

        <div
          className={`flex items-center gap-2 font-medium ${
            isRisk ? "text-red-600" : "text-gray-600"
          }`}
        >
          <AlarmClock className="w-4 h-4" />
          <span>{p.deadline}</span>
        </div>
      </div>

      <hr className="my-6 border-gray-200" />

      {/* Buttons */}
      <div className="flex items-center gap-3">
        {hasIssues ? (
          <button
            onClick={() => onViewIssues(p)}
            className="flex-1 py-3 rounded-full font-medium transition bg-red-600 text-white hover:bg-red-700 shadow-sm"
          >
            View Issues
          </button>
        ) : (
          <button
            onClick={() => onView(p)}
            className="flex-1 py-3 rounded-full font-medium transition bg-[#F3F5FB] hover:bg-gray-200 text-[#141b2b]"
          >
            View
          </button>
        )}

        <button
          onClick={() => onAnalytics(p)}
          className="
            flex-1
            py-3
            rounded-full
            bg-[#F3F5FB]
            hover:bg-gray-200
            text-[#141b2b]
            font-medium
            transition
          "
        >
          Analytics
        </button>

        <button
          onClick={() => onEdit(p)}
          title="Edit project"
          className="
            w-12
            h-12
            rounded-full
            border
            border-gray-300
            flex
            items-center
            justify-center
            hover:bg-gray-100
            transition
            shrink-0
          "
        >
          <Pencil className="w-4 h-4 text-gray-700" />
        </button>
      </div>
    </div>
  );
}