const DeleteDepartmentModal = ({
  isOpen,
  department,
  onConfirm,
  onCancel,
  darkMode,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/40 flex justify-center items-center z-50 p-3 sm:p-4 overflow-y-auto">
      <div className={`rounded-xl border p-5 sm:p-6 w-full max-w-md max-h-[calc(100dvh-1.5rem)] overflow-y-auto ${darkMode ? 'bg-[#111827] border-[#1E3A5F]' : 'bg-white border-gray-200'}`}>
        <h2 className={`text-xl font-semibold mb-3 ${darkMode ? 'text-white' : ''}`}>
          Delete Department
        </h2>

        <p className={`break-words ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
          Are you sure you want to delete{" "}
          <strong>{department?.name}</strong>?
        </p>

        <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 mt-6">
          <button
            type="button"
            onClick={onCancel}
            className={`w-full sm:w-auto border px-4 py-2 rounded-lg ${darkMode ? 'border-[#1E3A5F] text-gray-300 hover:bg-[#1E3A5F]' : ''}`}
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={onConfirm}
            className="w-full sm:w-auto bg-red-600 text-white px-4 py-2 rounded-lg"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
};

export default DeleteDepartmentModal;