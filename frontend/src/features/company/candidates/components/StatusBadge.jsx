export const StatusBadge = ({ status }) => {
  if (!status) return null;

  const statusStyles = {
    nominated:   'bg-sky-50 text-sky-600 border border-sky-200',
    applied:     '!bg-white text-teal-600 border border-teal-200',
    shortlisted: 'bg-blue-100 text-blue-600',
    assessment:  'bg-blue-50 text-blue-600 dark:!bg-white dark:text-blue-600',
    interview:   'bg-purple-50 text-purple-600',
    rejected:    '!bg-white text-red-600 border border-red-200',
    offered:     'bg-green-50 text-green-600',
    training:    '!bg-white text-cyan-600 border border-cyan-200',
    selection:   '!bg-white text-indigo-600 border border-indigo-200',
  };

  const key = String(status).trim().toLowerCase();
  const styles = statusStyles[key] || 'bg-gray-100 text-gray-600';

  return (
    <span
      className={`inline-flex items-center px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${styles}`}
    >
      {status}
    </span>
  );
};