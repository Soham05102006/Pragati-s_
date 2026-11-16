export const StageBadge = ({ stage }) => {
  const normalizedStage = (stage || '').toUpperCase();

  const stageConfig = {
    ACTIVE: { label: 'Active', color: 'bg-blue-100 text-blue-700' },
    FROZEN: { label: 'Paused', color: 'bg-amber-100 text-amber-700' },
    PAUSED: { label: 'Paused', color: 'bg-amber-100 text-amber-700' },
    CLOSED: { label: 'Closed', color: 'bg-red-100 text-red-700' },
    COMPLETED: { label: 'Completed', color: 'bg-indigo-100 text-indigo-700' },
    CANCELLED: { label: 'Cancelled', color: 'bg-red-100 text-red-700' },
    ASSESSMENT: { label: 'Assessment', color: 'bg-blue-100 text-blue-600' },
    INTERVIEW: { label: 'Interview', color: 'bg-purple-100 text-purple-700' },
    SCREENING: { label: 'Screening', color: 'bg-cyan-100 text-cyan-700' },
    OPEN: { label: 'Open', color: 'bg-emerald-100 text-emerald-700' },
    UPCOMING: { label: 'Upcoming', color: 'bg-amber-100 text-amber-700' },
  };

  const config = stageConfig[normalizedStage] || {
    label: stage || 'Unknown',
    color: 'bg-gray-100 text-gray-700',
  };

  return (
    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${config.color}`}>
      {config.label}
    </span>
  );
};
