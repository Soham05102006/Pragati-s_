import {
  BriefcaseBusiness,
  Building2,
  MapPin,
  CalendarDays,
  GraduationCap,
  Pencil,
  Trash2,
  RefreshCw,
  Layers,
  Users,
  IndianRupee,
  FileText,
  ClipboardList,
} from "lucide-react";

import JobStatusBadge from "./JobStatusBadge";

const JobPostingCard = ({
  job,
  onEdit,
  onDelete,
  onToggleStatus,
  darkMode,
}) => {
  return (
    <div className={`min-w-0 border border-l-4 border-l-purple-500 rounded-2xl p-4 sm:p-6 hover:shadow-lg transition-all ${darkMode ? 'border-slate-800 bg-[#151d30]' : 'bg-white'}`}>

      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3">

        <div>

          <div className="flex min-w-0 items-start gap-2">

            <BriefcaseBusiness
              className={darkMode ? 'text-blue-500' : 'text-blue-600'}
              size={22}
            />

            <h3 className={`text-xl font-semibold ${darkMode ? 'text-white' : 'text-slate-800'}`}>
              {job.role}
            </h3>

          </div>

          <div className={`mt-4 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 ${darkMode ? 'text-gray-300' : 'text-slate-600'}`}>

            <div className="flex min-w-0 items-start gap-2">
              <Building2 size={18} className={darkMode ? 'text-gray-500' : 'text-slate-400'} />
              <span className="min-w-0 break-words">{job.company}</span>
            </div>

            {job.location && (
              <div className="flex min-w-0 items-start gap-2">
                <MapPin size={18} className="text-red-500" />
                <span className="min-w-0 break-words">{job.location}</span>
              </div>
            )}

            <div className="flex min-w-0 items-start gap-2">
              <Layers size={18} className={darkMode ? 'text-gray-500' : 'text-slate-400'} />
              <span>
                Department: {Array.isArray(job.departments) && job.departments.length
                  ? job.departments.map((department) => department.name || department).join(", ")
                  : job.department || "N/A"}
              </span>
            </div>

            <div className="flex min-w-0 items-start gap-2">
              <Users size={18} className={darkMode ? 'text-gray-500' : 'text-slate-400'} />
              <span>Batch: {job.batch || "N/A"}</span>
            </div>

            <div className="flex min-w-0 items-start gap-2">
              <GraduationCap size={18} className={darkMode ? 'text-gray-500' : 'text-slate-400'} />
              <span>CGPA: {job.cgpa}</span>
            </div>

            <div className="flex min-w-0 items-start gap-2">
              <CalendarDays size={18} className={darkMode ? 'text-gray-500' : 'text-slate-400'} />
              <span>Deadline: {
  new Date(job.deadline)
    .toLocaleDateString("en-GB")
    .replaceAll("/", "-")
}</span>
            </div>

            {job.package && (
              <div className="flex items-center gap-2 col-span-1 sm:col-span-2">
                <IndianRupee size={18} className={darkMode ? 'text-blue-500' : 'text-green-600'} />
                <span className={`font-semibold ${darkMode ? 'text-blue-500' : 'text-green-600'}`}>Package: {job.package}</span>
              </div>
            )}

          </div>

        </div>

        <JobStatusBadge status={job.status} darkMode={darkMode} />

      </div>

      {/* Detailed Info Section */}
      {(job.jobDescription || job.hiringProcess) && (
        <div className={`mt-6 pt-4 border-t space-y-4 ${darkMode ? 'border-slate-800' : 'border-slate-100'}`}>
          {job.jobDescription && (
            <div>
              <h4 className={`text-sm font-semibold flex items-center gap-1.5 mb-1 ${darkMode ? 'text-gray-200' : 'text-slate-700'}`}>
                <FileText size={16} className={darkMode ? 'text-gray-400' : 'text-slate-500'} />
                Job Description
              </h4>
              <p className={`text-sm leading-relaxed whitespace-pre-line p-3 rounded-lg border ${darkMode ? 'text-gray-300 bg-[#0b1220] border-slate-800' : 'text-slate-600 bg-slate-50 border-slate-100'}`}>
                {job.jobDescription}
              </p>
            </div>
          )}

          {job.hiringProcess && (
            <div>
              <h4 className={`text-sm font-semibold flex items-center gap-1.5 mb-1 ${darkMode ? 'text-gray-200' : 'text-slate-700'}`}>
                <ClipboardList size={16} className={darkMode ? 'text-gray-400' : 'text-slate-500'} />
                Hiring Process
              </h4>
              <p className={`text-sm leading-relaxed whitespace-pre-line p-3 rounded-lg border ${darkMode ? 'text-gray-300 bg-[#0b1220] border-slate-800' : 'text-slate-600 bg-slate-50 border-slate-100'}`}>
                {job.hiringProcess}
              </p>
            </div>
          )}
        </div>
      )}

      <div className={`flex flex-wrap gap-2 sm:gap-3 mt-6 border-t pt-4 ${darkMode ? 'border-slate-800' : 'border-slate-100'}`}>

        <button
          onClick={() => onEdit(job)}
          className="flex items-center gap-2 bg-gradient-to-r from-[#080D1B] to-[#2563EB] hover:from-[#050914] hover:to-[#1D4ED8] text-white px-3 sm:px-4 py-2 rounded-xl shadow-sm transition"
        >
          <Pencil size={18} />
          Edit
        </button>

        <button
          onClick={() => onDelete(job.id)}
          className="flex items-center gap-2 bg-gradient-to-r from-[#7F1D1D] to-[#DC2626] hover:from-[#991B1B] hover:to-[#B91C1C] text-white px-3 sm:px-4 py-2 rounded-xl shadow-sm transition"
        >
          <Trash2 size={18} />
          Delete
        </button>

        <button
          onClick={async () => {
            try {
              await onToggleStatus(job.id);
            } catch {
              // The hook displays the API error in the page banner.
            }
          }}
          className="flex items-center gap-2 bg-gradient-to-r from-[#080D1B] to-[#2563EB] hover:from-[#050914] hover:to-[#1D4ED8] text-white px-3 sm:px-4 py-2 rounded-xl shadow-sm transition sm:ml-auto"
        >
          <RefreshCw size={18} />
          Toggle Status
        </button>

      </div>

    </div>
  );
};

export default JobPostingCard;





