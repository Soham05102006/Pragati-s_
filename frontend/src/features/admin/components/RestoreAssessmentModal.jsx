const RestoreAssessmentModal = ({
  isOpen,
  onClose,
  assessment,
  onRestore,
}) => {
  if (!isOpen || !assessment) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-xl border border-gray-200 bg-white p-4 shadow-2xl transition-colors duration-300 md:p-6 dark:border-slate-700 dark:bg-slate-900">
        {/* Header */}
        <h2 className="mb-4 text-xl md:text-2xl font-bold text-gray-900 dark:text-white">
          Restore Assessment
        </h2>

        {/* Message */}
       <p className="mb-6 break-words text-sm md:text-base text-gray-600 dark:text-slate-300">
          Are you sure you want to restore
          <span className="font-semibold text-gray-900 dark:text-white">
            {" "}
            "{assessment.title}"
          </span>
          ?
        </p>

        {/* Info Box */}
        <div className="mb-6 rounded-lg border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-800 dark:bg-emerald-900/20">
          <p className="text-sm md:text-base text-emerald-700 dark:text-emerald-300">
            This assessment will be moved out of the <strong>Archived</strong> section
            and will be available for editing again.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm md:px-4 md:text-base font-medium text-gray-700 transition hover:bg-gray-100 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={() => {
              onRestore(assessment.id);
              onClose();
            }}
            className="rounded-lg bg-emerald-600 px-3 py-2 text-sm md:px-4 md:text-base font-medium text-white transition hover:bg-emerald-700"
          >
            Restore
          </button>
        </div>
      </div>
    </div>
  );
};

export default RestoreAssessmentModal;
