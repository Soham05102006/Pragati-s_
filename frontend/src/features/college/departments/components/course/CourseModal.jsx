
import React, { useEffect } from "react";
import CourseForm from "./CourseForm";

const CourseModal = ({
  isOpen,
  onClose,
  course,
  onSubmit,
  departments = [],
  darkMode = false,
}) => {
  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/50 flex items-start justify-center p-3 sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose?.();
        }
      }}
    >
      <div
        className={`w-full max-w-2xl max-h-[calc(100dvh-1.5rem)] flex flex-col rounded-xl shadow-xl overflow-hidden ${
          darkMode
            ? "bg-[#2D2D2D] border border-[#3D3D3D]"
            : "bg-white"
        }`}
      >
        <div
          className={`shrink-0 flex items-center justify-between px-5 sm:px-6 py-4 border-b ${
            darkMode
              ? "bg-[#2D2D2D] border-[#3D3D3D]"
              : "bg-white border-gray-200"
          }`}
        >
          <div>
            <h2
              className={`text-xl sm:text-2xl font-bold ${
                darkMode ? "text-white" : "text-gray-900"
              }`}
            >
              {course ? "Edit Course" : "Add New Course"}
            </h2>

            <p
              className={`text-sm mt-1 ${
                darkMode ? "text-gray-400" : "text-gray-500"
              }`}
            >
              {course
                ? "Update the course details below."
                : "Enter the details to create a new course."}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`text-2xl leading-none px-2 ${
              darkMode
                ? "text-gray-400 hover:text-white"
                : "text-gray-500 hover:text-red-500"
            }`}
            aria-label="Close modal"
          >
            ×
          </button>
        </div>

        <div
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 sm:p-6"
          style={{ WebkitOverflowScrolling: "touch" }}
        >
          <CourseForm
            key={course?.id || "new-course"}
            initialData={course}
            isEdit={Boolean(course)}
            departments={departments}
            darkMode={darkMode}
            onSubmit={onSubmit}
            onCancel={onClose}
          />
        </div>
      </div>
    </div>
  );
};

export default CourseModal;
