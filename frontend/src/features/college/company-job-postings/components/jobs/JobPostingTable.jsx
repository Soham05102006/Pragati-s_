import JobPostingCard from "./JobPostingCard";

const JobPostingTable = ({
  jobs,
  onEdit,
  onDelete,
  onToggleStatus,
  darkMode,
}) => {
  return (
    <div className={`rounded-2xl border shadow-sm overflow-hidden ${darkMode ? 'bg-[#151d30] border-slate-800' : 'bg-white border-slate-200'}`}>

      <div className={`border-b px-4 sm:px-6 py-4 ${darkMode ? 'border-slate-800' : 'border-slate-200'}`}>

        <h2 className={`text-xl font-semibold ${darkMode ? 'text-white' : 'text-slate-700'}`}>
          Job Postings
        </h2>

      </div>

      <div className="grid gap-4 sm:gap-5 p-3 sm:p-6">

        {jobs.map((job) => (
          <JobPostingCard
            key={job.id}
            job={job}
            onEdit={onEdit}
            onDelete={onDelete}
            onToggleStatus={onToggleStatus}
            darkMode={darkMode}
          />
        ))}

      </div>

    </div>
  );
};

export default JobPostingTable;


