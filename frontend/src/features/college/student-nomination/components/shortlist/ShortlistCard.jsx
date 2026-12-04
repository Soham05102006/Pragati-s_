import { Building2, Briefcase, IndianRupee, CircleCheckBig } from "lucide-react";
import { useOutletContext } from "react-router-dom";
import { formatPackage, formatDate } from "../../utils/studentNominationHelpers";
import StatusBadge from "../common/StatusBadge";

const ShortlistCard = ({ student, variant = "dashboard" }) => {
  // Safe destructuring in case component is used outside an Outlet context
  const { darkMode = false } = useOutletContext() || {};

  /* =====================================
        FALLBACK & NORMALIZED VALUES
  ====================================== */
  const studentName =
    student?.student ||
    student?.student_name ||
    student?.name ||
    (`${student?.first_name || ""} ${student?.last_name || ""}`.trim()) ||
    "--";

  const company = student?.company || student?.company_name || "--";
  const role = student?.role || student?.job_title || student?.drive_title || "--";
  const driveTitle = student?.drive_title || null;
  const offerStatus = student?.offer_status ? String(student.offer_status).toUpperCase() : null;
  const packageValue = formatPackage(student?.package || student?.ctc);
  
  const rawDate =
    student?.shortlist_date ||
    student?.shortlistedDate ||
    student?.shortlisted_date ||
    student?.created_at;
  const shortlistedDate = rawDate ? formatDate(rawDate) : "--";

  const companyInitial = company !== "--" ? company.charAt(0).toUpperCase() : "?";
  
  const statusUpper = (student?.status || "").toUpperCase();
  const isSelected = student?.selected || student?.is_selected || statusUpper === "SELECTED";

  /* =====================================
        Compact Variant
  ====================================== */
  if (variant === "compact") {
    return (
      <div
        className={`relative group cursor-pointer rounded-2xl border p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg h-full flex flex-col justify-between ${
          darkMode
            ? "border-[#1F2A3D] bg-[#0D1119] hover:border-[#26364D]"
            : "border-slate-200 bg-white hover:border-[#1558C9]/30"
        }`}
      >
        <div>
          {/* Selected Badge */}
          {isSelected && (
            <div
              className={`absolute right-4 top-4 flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold ${
                darkMode
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                  : "border-emerald-200 bg-emerald-50 text-emerald-700"
              }`}
            >
              <CircleCheckBig size={14} strokeWidth={2.4} />
              <span>Selected</span>
            </div>
          )}

          {/* Student Name */}
          <h3 className={`truncate text-lg font-semibold pr-20 ${darkMode ? "group-hover:text-[#8FB4F5]" : "group-hover:text-[#1558C9]"}`}>
            {studentName}
          </h3>

          {/* Role */}
          <div className={`mt-4 flex items-center gap-2 text-sm ${darkMode ? "text-slate-400" : "text-slate-600"}`}>
            <Briefcase size={16} strokeWidth={2} className="shrink-0" />
            <span className="truncate">{role}</span>
          </div>

          {/* Package */}
          <div className={`mt-3 flex items-center gap-2 text-sm ${darkMode ? "text-slate-400" : "text-slate-600"}`}>
            <IndianRupee size={16} strokeWidth={2} className="shrink-0" />
            <span>{packageValue}</span>
          </div>
        </div>

        {/* Status */}
        <div className="mt-5 pt-2 flex items-center justify-between gap-2">
          <StatusBadge status={student?.status || "Shortlisted"} />
          {offerStatus && (
            <span className={`text-xs ${darkMode ? "text-slate-400" : "text-slate-500"}`}>
              Offer: {offerStatus}
            </span>
          )}
        </div>
      </div>
    );
  }

  /* =====================================
        Dashboard Variant
  ====================================== */
  return (
    <div
      className={`group flex h-full cursor-pointer flex-col rounded-2xl border px-5 py-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${
        darkMode
          ? "border-[#1F2A3D] bg-[#0D1119] hover:border-[#26364D] hover:shadow-black/25"
          : "border-slate-200 bg-white hover:border-[#1558C9]/30"
      }`}
    >
      <div className="flex items-center gap-4">
        <div
          className={`flex h-15 w-15 shrink-0 items-center justify-center rounded-2xl border text-2xl font-bold shadow-md transition-all group-hover:-translate-y-1 ${
            darkMode
              ? "border-slate-700 bg-slate-800/80 text-slate-200 group-hover:shadow-[#8FB4F5]/20"
              : "border-slate-200 bg-slate-100 text-slate-700 group-hover:shadow-[#1558C9]/40"
          }`}
        >
          {student?.logo ? (
            <img src={student.logo} alt={company} className="h-full w-full rounded-2xl object-cover" />
          ) : (
            companyInitial
          )}
        </div>

        <div className="min-w-0 flex-1">
          <h3 className={`truncate text-lg font-semibold transition-colors ${darkMode ? "group-hover:text-[#8FB4F5]" : "group-hover:text-[#1558C9]"}`}>
            {studentName}
          </h3>

          <p className={`mt-2 flex items-center gap-2 truncate text-sm ${darkMode ? "text-slate-400 group-hover:text-slate-300" : "text-slate-500 group-hover:text-slate-700"}`}>
            <Building2 size={16} strokeWidth={1.8} className={darkMode ? "text-slate-400" : "text-slate-600"} />
            <span className="truncate">{company}</span>
          </p>

          {(driveTitle || role !== "--") && (
            <p className={`mt-1 flex items-center gap-2 truncate text-xs ${darkMode ? "text-slate-400" : "text-slate-500"}`}>
              <Briefcase size={14} strokeWidth={1.8} className="shrink-0" />
              <span className="truncate">
                {driveTitle && role !== "--" && driveTitle !== role ? `${driveTitle} • ${role}` : (role !== "--" ? role : driveTitle)}
              </span>
            </p>
          )}
        </div>
      </div>

      <div className={`my-5 border-t ${darkMode ? "border-slate-700/40" : "border-slate-200"}`} />

      <div className="mt-auto flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <StatusBadge status={student?.status || "Shortlisted"} />
          {packageValue !== "--" && (
            <span className={darkMode ? "text-slate-400" : "text-slate-500"}>{packageValue}</span>
          )}
        </div>
        <span className={darkMode ? "text-slate-400" : "text-slate-500"}>{shortlistedDate}</span>
      </div>
    </div>
  );
};

export default ShortlistCard;