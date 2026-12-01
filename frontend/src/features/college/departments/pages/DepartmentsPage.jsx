import { useOutletContext } from "react-router-dom";
import { useDepartmentData } from "../hooks/useDepartmentData";

import DepartmentOverview from "../components/department/DepartmentOverview";
import DepartmentTable from "../components/department/DepartmentTable";
import DepartmentGrid from "../components/department/DepartmentGrid";
import DepartmentDetails from "../components/department/DepartmentDetails";
import DepartmentSkeleton from "../components/department/DepartmentSkeleton";

import CourseOverview from "../components/course/CourseOverview";
import CourseTable from "../components/course/CourseTable";
import CourseGrid from "../components/course/CourseGrid";
import CourseModal from "../components/course/CourseModal";

import DepartmentForm from "../components/forms/DepartmentForm";
import EditDepartmentForm from "../components/forms/EditDepartmentForm";
import DeleteDepartmentModal from "../components/forms/DeleteDepartmentModal";

import SearchFilter from "../components/filters/SearchFilter";
import DepartmentFilter from "../components/filters/DepartmentFilter";
import CourseFilter from "../components/filters/CourseFilter";

import {
  SEARCH_PLACEHOLDER,
  DEPARTMENT_PAGE,
  COURSE_SECTION,
  COURSE_DETAILS,
  BUTTON_LABELS,
  DELETE_COURSE,
} from "../constants/departmentConstants";

const DepartmentsPage = () => {
  const { darkMode } = useOutletContext();

  const {
    departments,
    filteredDepartments,
    courses,
    totalCourses,
    totalStudents,
    loading,

    search,
    setSearch,
    filter,
    setFilter,
    courseFilter,
    setCourseFilter,

    selectedDepartment,
    departmentToDelete,
    selectedCourse,
    courseToDelete,

    showDepartmentForm,
    showEditForm,
    showDeleteModal,
    showCourseModal,
    showCourseDeleteModal,

    handleViewDepartment,
    handleCloseDepartment,
    openDepartmentForm,
    closeDepartmentForm,
    openEditDepartment,
    closeEditDepartment,
    openDeleteDepartment,
    closeDeleteDepartment,

    handleViewCourse,
    closeCourseView,
    openCourseForm,
    closeCourseForm,
    openCourseDelete,
    closeCourseDelete,

    handleAddDepartment,
    handleEditDepartment,
    handleDeleteDepartment,
    handleCourseSubmit,
    handleDeleteCourse,
  } = useDepartmentData();

  return (
    <div
      className={`min-h-screen w-full max-w-full min-w-0 overflow-x-hidden p-2 sm:p-4 lg:p-6 ${
        darkMode ? "bg-[#1A1A1A]" : "bg-gray-50"
      }`}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6 sm:mb-8">
        <div className="min-w-0">
          <h1
            className={`text-2xl sm:text-3xl font-bold break-words ${
              darkMode ? "text-white" : "text-gray-900"
            }`}
          >
            {DEPARTMENT_PAGE.TITLE}
          </h1>

          <p
            className={`mt-1 text-sm sm:text-base ${
              darkMode ? "text-gray-400" : "text-gray-500"
            }`}
          >
            {DEPARTMENT_PAGE.SUBTITLE}
          </p>
        </div>

        <button
          type="button"
          onClick={openDepartmentForm}
          className="w-full sm:w-auto shrink-0 bg-[#0047FF] hover:bg-[#2962FF] text-white px-5 py-3 rounded-lg font-semibold transition whitespace-nowrap"
        >
          {DEPARTMENT_PAGE.ADD_BUTTON}
        </button>
      </div>

      {/* Overview */}
      <DepartmentOverview
        departments={departments}
        totalStudents={totalStudents}
        totalCourses={totalCourses}
        darkMode={darkMode}
      />

      {/* Search & Filters */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 my-6 sm:my-8">
        <SearchFilter
          value={search}
          onChange={setSearch}
          placeholder={SEARCH_PLACEHOLDER}
          darkMode={darkMode}
        />

        <DepartmentFilter
          value={filter}
          onChange={setFilter}
          options={departments}
          darkMode={darkMode}
        />

        <CourseFilter
          value={courseFilter}
          onChange={setCourseFilter}
          options={courses}
          darkMode={darkMode}
        />
      </div>

      {/* Loading / Department List */}
      {loading ? (
        <DepartmentSkeleton darkMode={darkMode} />
      ) : (
        <>
          <DepartmentTable
            departments={filteredDepartments}
            onView={handleViewDepartment}
            onEdit={openEditDepartment}
            onDelete={openDeleteDepartment}
            darkMode={darkMode}
          />

          <DepartmentGrid
            departments={filteredDepartments}
            onView={handleViewDepartment}
            onEdit={openEditDepartment}
            onDelete={openDeleteDepartment}
            darkMode={darkMode}
          />
        </>
      )}

      {/* Department Details */}
      {selectedDepartment && !showDeleteModal && !showEditForm && (
        <DepartmentDetails
          department={selectedDepartment}
          onClose={handleCloseDepartment}
          darkMode={darkMode}
        />
      )}

      {/* Courses */}
      <div className="mt-10 sm:mt-14">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div className="min-w-0">
            <h2
              className={`text-xl sm:text-2xl font-bold break-words ${
                darkMode ? "text-white" : "text-gray-900"
              }`}
            >
              {COURSE_SECTION.TITLE}
            </h2>

            <p
              className={`mt-1 text-sm sm:text-base ${
                darkMode ? "text-gray-400" : "text-gray-500"
              }`}
            >
              {COURSE_SECTION.SUBTITLE}
            </p>
          </div>

          <button
            type="button"
            onClick={() => openCourseForm()}
            className="w-full sm:w-auto shrink-0 bg-[#0047FF] hover:bg-[#2962FF] text-white px-5 py-3 rounded-lg font-semibold transition whitespace-nowrap"
          >
            {COURSE_SECTION.ADD_BUTTON}
          </button>
        </div>

        <CourseOverview
          courses={courses}
          totalCourses={totalCourses}
          darkMode={darkMode}
        />

        {loading ? (
          <DepartmentSkeleton darkMode={darkMode} />
        ) : (
          <>
            <CourseTable
              courses={courses}
              onView={handleViewCourse}
              onEdit={openCourseForm}
              onDelete={openCourseDelete}
              darkMode={darkMode}
            />

            <CourseGrid
              courses={courses}
              onView={handleViewCourse}
              onEdit={openCourseForm}
              onDelete={openCourseDelete}
              darkMode={darkMode}
            />
          </>
        )}
      </div>

      {/* Course Details */}
      {selectedCourse && !showCourseModal && !showCourseDeleteModal && (
        <div className="fixed inset-0 bg-black/40 flex items-start sm:items-center justify-center z-50 overflow-y-auto p-3 sm:p-4">
          <div
            className={`rounded-xl shadow-lg w-full max-w-2xl max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain ${
              darkMode
                ? "bg-[#2D2D2D] border border-[#3D3D3D]"
                : "bg-white"
            }`}
          >
            <div
              className={`flex justify-between items-center gap-3 border-b px-4 sm:px-6 py-4 sticky top-0 z-10 ${
                darkMode
                  ? "border-[#3D3D3D] bg-[#2D2D2D]"
                  : "bg-white"
              }`}
            >
              <div className="min-w-0">
                <h2
                  className={`text-xl sm:text-2xl font-bold break-words ${
                    darkMode ? "text-white" : "text-gray-900"
                  }`}
                >
                  {COURSE_DETAILS.TITLE}
                </h2>

                <p
                  className={`text-xs sm:text-sm mt-1 ${
                    darkMode ? "text-gray-400" : "text-gray-500"
                  }`}
                >
                  {COURSE_DETAILS.SUBTITLE}
                </p>
              </div>

              <button
                type="button"
                onClick={closeCourseView}
                aria-label="Close modal"
                className="shrink-0 text-2xl leading-none text-gray-500 hover:text-red-500 px-1"
              >
                ×
              </button>
            </div>

            <div className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
              <div
                className={`border rounded-lg p-4 min-w-0 ${
                  darkMode
                    ? "bg-[#1A1A1A] border-[#3D3D3D]"
                    : "bg-gray-50"
                }`}
              >
                <p className={`text-sm mb-1 ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
                  {COURSE_DETAILS.NAME_LABEL}
                </p>

                <p className={`font-semibold break-words ${darkMode ? "text-white" : ""}`}>
                  {selectedCourse.courseName}
                </p>
              </div>

              <div
                className={`border rounded-lg p-4 min-w-0 ${
                  darkMode
                    ? "bg-[#1A1A1A] border-[#3D3D3D]"
                    : "bg-gray-50"
                }`}
              >
                <p className={`text-sm mb-1 ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
                  {COURSE_DETAILS.CODE_LABEL}
                </p>

                <p className={`font-semibold break-words ${darkMode ? "text-white" : ""}`}>
                  {selectedCourse.courseCode}
                </p>
              </div>

              <div
                className={`border rounded-lg p-4 min-w-0 ${
                  darkMode
                    ? "bg-[#1A1A1A] border-[#3D3D3D]"
                    : "bg-gray-50"
                }`}
              >
                <p className={`text-sm mb-1 ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
                  {COURSE_DETAILS.SEMESTER_LABEL}
                </p>

                <p className={`font-semibold break-words ${darkMode ? "text-white" : ""}`}>
                  {selectedCourse.semester}
                </p>
              </div>

              <div
                className={`border rounded-lg p-4 min-w-0 ${
                  darkMode
                    ? "bg-[#1A1A1A] border-[#3D3D3D]"
                    : "bg-gray-50"
                }`}
              >
                <p className={`text-sm mb-1 ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
                  {COURSE_DETAILS.CREDITS_LABEL}
                </p>

                <p className={`font-semibold break-words ${darkMode ? "text-white" : ""}`}>
                  {selectedCourse.credits}
                </p>
              </div>
            </div>

            <div
              className={`flex justify-end border-t px-4 sm:px-6 py-4 sticky bottom-0 ${
                darkMode
                  ? "border-[#3D3D3D] bg-[#2D2D2D]"
                  : "bg-white"
              }`}
            >
              <button
                type="button"
                onClick={closeCourseView}
                className="w-full sm:w-auto px-6 py-2 bg-[#0047FF] hover:bg-[#2962FF] text-white rounded-lg"
              >
                {BUTTON_LABELS.CLOSE}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Department */}
      {showDepartmentForm && (
        <div
          className="fixed inset-0 bg-black/50 z-[100] flex items-start sm:items-center justify-center p-2 sm:p-4 overflow-y-auto overscroll-contain"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeDepartmentForm();
            }
          }}
        >
          <div
            className={`rounded-xl w-full max-w-3xl max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain ${
              darkMode
                ? "bg-[#2D2D2D] border border-[#3D3D3D]"
                : "bg-white"
            }`}
          >
            <DepartmentForm
              onSubmit={handleAddDepartment}
              onCancel={closeDepartmentForm}
              darkMode={darkMode}
            />
          </div>
        </div>
      )}

      {/* Edit Department */}
      {showEditForm && selectedDepartment && (
        <div
          className="fixed inset-0 bg-black/50 z-[100] flex items-start sm:items-center justify-center p-2 sm:p-4 overflow-y-auto overscroll-contain"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeEditDepartment();
            }
          }}
        >
          <div
            className={`rounded-xl w-full max-w-3xl max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain ${
              darkMode
                ? "bg-[#2D2D2D] border border-[#3D3D3D]"
                : "bg-white"
            }`}
          >
            <EditDepartmentForm
              department={selectedDepartment}
              onSubmit={handleEditDepartment}
              onCancel={closeEditDepartment}
              darkMode={darkMode}
            />
          </div>
        </div>
      )}

      {/* Delete Department */}
      <DeleteDepartmentModal
        isOpen={showDeleteModal}
        department={departmentToDelete}
        onConfirm={handleDeleteDepartment}
        onCancel={closeDeleteDepartment}
        darkMode={darkMode}
      />

      {/* Course Modal */}
      <CourseModal
        isOpen={showCourseModal}
        course={selectedCourse}
        departments={departments}
        onSubmit={handleCourseSubmit}
        onClose={closeCourseForm}
        darkMode={darkMode}
      />

      {/* Delete Course */}
      {showCourseDeleteModal && (
        <div className="fixed inset-0 bg-black/40 flex justify-center items-center z-50 p-3 sm:p-4 overflow-y-auto">
          <div
            className={`rounded-xl p-5 sm:p-6 w-full max-w-md max-h-[calc(100dvh-1.5rem)] overflow-y-auto ${
              darkMode
                ? "bg-[#2D2D2D] border border-[#3D3D3D]"
                : "bg-white"
            }`}
          >
            <h2
              className={`text-xl font-semibold mb-3 ${
                darkMode ? "text-white" : ""
              }`}
            >
              {DELETE_COURSE.TITLE}
            </h2>

            <p className={`break-words ${darkMode ? "text-gray-400" : "text-gray-600"}`}>
              {DELETE_COURSE.MESSAGE}{" "}
              <strong>{courseToDelete?.courseName}</strong>?
            </p>

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 mt-6">
              <button
                type="button"
                onClick={closeCourseDelete}
                className={`w-full sm:w-auto border px-4 py-2 rounded-lg ${
                  darkMode
                    ? "border-[#3D3D3D] text-gray-300 hover:bg-[#3D3D3D]"
                    : ""
                }`}
              >
                {BUTTON_LABELS.CANCEL}
              </button>

              <button
                type="button"
                onClick={handleDeleteCourse}
                className="w-full sm:w-auto bg-red-600 text-white px-4 py-2 rounded-lg"
              >
                {BUTTON_LABELS.DELETE}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DepartmentsPage;