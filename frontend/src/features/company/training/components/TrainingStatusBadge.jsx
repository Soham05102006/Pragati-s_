export const TrainingStatusBadge = ({ status, dark = false }) => {
  const statusStyles = {
    Active: dark ? 'bg-cyan-500/15 text-cyan-300' : 'bg-cyan-50 text-cyan-600',
    Completed: dark ? 'bg-green-500/15 text-green-300' : 'bg-green-50 text-green-600',
  };
  const fallbackStyles = dark ? 'bg-slate-700 text-slate-200' : 'bg-gray-50 text-gray-600';

  return (
    <span className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${statusStyles[status] || fallbackStyles}`}>
      {status}
    </span>
  );
};
