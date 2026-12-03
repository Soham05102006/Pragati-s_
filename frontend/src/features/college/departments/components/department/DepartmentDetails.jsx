import React from "react";

const DepartmentDetails = ({
  department,
  onClose,
  darkMode,
}) => {
  if (!department) return null;

  return (
    <div className="fixed inset-0 bg-black/40 flex items-start sm:items-center justify-center z-50 overflow-y-auto p-3 sm:p-4">
      <div className={`rounded-xl border shadow-lg w-full max-w-2xl max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain ${darkMode ? 'bg-[#2D2D2D] border-[#3D3D3D]' : 'bg-white border-gray-200'}`}>

        {/* Header */}
        <div className={`flex justify-between items-center gap-3 border-b px-4 sm:px-6 py-4 sticky top-0 z-10 ${darkMode ? 'border-[#3D3D3D] bg-[#2D2D2D]' : 'border-gray-200 bg-white'}`}>
          <div className="min-w-0">
            <h2 className={`text-xl sm:text-2xl font-bold break-words ${darkMode ? 'text-white' : 'text-gray-900'}`}>
              Department Details
            </h2>

            <p className={`text-xs sm:text-sm mt-1 ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
              Complete department information
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className={`shrink-0 text-2xl leading-none px-1 ${darkMode ? 'text-gray-400 hover:text-red-400' : 'text-gray-500 hover:text-red-500'}`}
          >
            ×
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">

          <DetailItem title="Department Name" value={department.name} darkMode={darkMode} />

          <DetailItem title="Department Code" value={department.code} darkMode={darkMode} />

          <DetailItem title="Head of Department" value={department.hod} darkMode={darkMode} />

          <DetailItem title="Total Students" value={department.totalStudents} darkMode={darkMode} />

          <DetailItem title="Total Courses" value={department.totalCourses} darkMode={darkMode} />

          <DetailItem title="Department ID" value={department.id} darkMode={darkMode} />

        </div>

        {/* Footer */}
        <div className={`flex justify-end border-t px-4 sm:px-6 py-4 sticky bottom-0 ${darkMode ? 'border-[#3D3D3D] bg-[#2D2D2D]' : 'bg-white'}`}>
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-6 py-2 bg-[#0047FF] hover:bg-[#2962FF] text-white rounded-lg"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};

const DetailItem = ({ title, value, darkMode }) => (
  <div className={`border rounded-lg p-4 min-w-0 ${darkMode ? 'bg-[#1A1A1A] border-[#3D3D3D]' : 'bg-gray-50'}`}>
    <p className={`text-sm mb-1 ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
      {title}
    </p>

    <p className={`font-semibold break-words ${darkMode ? 'text-white' : 'text-gray-900'}`}>
      {value ?? "—"}
    </p>
  </div>
);

export default DepartmentDetails;