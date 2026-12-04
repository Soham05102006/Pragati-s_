
import { useEffect, useState } from "react"
import api from "../../../../services/api"
import { useOutletContext } from "react-router-dom"
import toast from "react-hot-toast"

import useStudentData from "../hooks/useStudentData"
import useStudentFilters from "../hooks/useStudentFilters"
import usePagination from "../hooks/usePagination"
import { getStudentById } from "../services/studentService"

import StudentStatisticsCard from "../components/cards/StudentStatisticsCard"
import StudentTable from "../components/table/StudentTable"
import StudentCard from "../components/cards/StudentCard"
import StudentPagination from "../components/table/StudentPagination"
import SearchStudent from "../components/filters/SearchStudent"
import DepartmentFilter from "../components/filters/DepartmentFilter"
import CourseFilter from "../components/filters/CourseFilter"
import BatchFilter from "../components/filters/BatchFilter"
import StatusFilter from "../components/filters/StatusFilter"
import StudentProfilePreview from "../components/profile/StudentProfilePreview"
import StudentForm from "../components/forms/StudentForm"
import EditStudentForm from "../components/forms/EditStudentForm"
import DeleteStudentModal from "../components/forms/DeleteStudentModal"
import LoadingSpinner from "../components/common/LoadingSpinner"
import ErrorState from "../components/common/ErrorState"

const StudentDatabasePage = () => {
  const { darkMode } = useOutletContext()

  const {
    students,
    loading,
    error,
    fetchStudents,
    addStudent,
    editStudent,
    removeStudent
  } = useStudentData()

  const filters = useStudentFilters(students)
  const pagination = usePagination(filters.filteredStudents)

  const [view, setView] = useState("table")
  const [selectedStudent, setSelectedStudent] = useState(null)
  const [showProfile, setShowProfile] = useState(false)
  const [showAddForm, setShowAddForm] = useState(false)
  const [showEditForm, setShowEditForm] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [formLoading, setFormLoading] = useState(false)
  const [collegeCode, setCollegeCode] = useState("")

  useEffect(() => {
    api.get("/college/profile")
      .then((res) => {
        const code = res.data?.profile?.profile_code || res.data?.profile_code || res.data?.profileCode || ""
        if (code) setCollegeCode(code)
      })
      .catch(() => {})
  }, [])

  // View Student
  const handleView = async (student) => {
    setSelectedStudent(student)
    setShowProfile(true)

    try {
      const res = await getStudentById(student.id)

      if (res?.success && res.data) {
        setSelectedStudent(res.data)
      }
    } catch {
      // Keep list data if detail fetch fails
    }
  }

  // Edit Student
  const handleEdit = (student) => {
    setSelectedStudent(student)
    setShowProfile(false)
    setShowEditForm(true)
  }

  // Delete Student
  const handleDelete = (student) => {
    setSelectedStudent(student)
    setShowDeleteModal(true)
  }

  // Add Student
  const handleAddSubmit = async (data) => {
    setFormLoading(true)

    const res = await addStudent(data)

    setFormLoading(false)

    if (res?.success) {
      const createdCode = res.data?.studentCode || res.data?.enrollmentNo || data.enrollmentNo
      toast.success(
        createdCode
          ? `Student added! Student ID: ${createdCode}${collegeCode ? ` • College ID: ${collegeCode}` : ""}`
          : res.message || "Student added successfully!"
      )
      setShowAddForm(false)
      await fetchStudents()
    } else {
      toast.error(res?.message || "Failed to add student.")
    }

    return res
  }

  // Update Student
  const handleEditSubmit = async (data) => {
    setFormLoading(true)

    const res = await editStudent(selectedStudent.id, data)

    setFormLoading(false)

    if (res?.success) {
      toast.success(res.message || "Student updated successfully!")

      if (res.data) {
        setSelectedStudent(res.data)
      }

      setShowEditForm(false)
      await fetchStudents()
    } else {
      toast.error(res?.message || "Failed to update student.")
    }

    return res
  }

  // Confirm Delete
  const handleDeleteConfirm = async () => {
    await removeStudent(selectedStudent.id)
    setShowDeleteModal(false)
  }

  if (loading) {
    return (
      <LoadingSpinner
        message="Loading students..."
        darkMode={darkMode}
      />
    )
  }

  if (error) {
    return (
      <ErrorState
        message={error}
        onRetry={fetchStudents}
        darkMode={darkMode}
      />
    )
  }

  return (
    <div
      className={`p-6 min-h-screen transition-colors duration-300 ${darkMode ? "bg-[#080B12]" : "bg-gray-50"
        }`}
    >

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">

        <div>
          <h1
            className={`text-2xl font-bold ${darkMode ? "text-white" : "text-gray-800"
              }`}
          >
            Student Database
          </h1>

          <p
            className={`text-sm mt-1 ${darkMode ? "text-gray-400" : "text-gray-500"
              }`}
          >
          <div className={`text-sm mt-1 flex flex-wrap items-center gap-2 ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
            <span>Manage and track all student records</span>
            {collegeCode && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-md font-mono text-xs font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/20">
                College ID: {collegeCode}
              </span>
            )}
          </div>
          </p>
        </div>

        {/* Add Student Button */}
        <button
          onClick={() => setShowAddForm(true)}
          className="flex items-center gap-2 bg-linear-to-r from-[#005BFF] to-[#00A3FF] text-white rounded-xl px-5 py-2.5 text-sm font-semibold hover:from-[#0047CC] hover:to-[#0080FF] shadow-lg shadow-blue-500/20 hover:shadow-blue-500/40 transition-all duration-300 cursor-pointer"
        >
          <span className="text-lg">+</span>
          Add Student
        </button>

      </div>

      {/* Statistics */}
      <StudentStatisticsCard
        students={students}
        darkMode={darkMode}
      />

      {/* Filters Container */}
      <div
        className={`rounded-2xl p-4 mb-4 transition-colors duration-300 ${darkMode
            ? "bg-[#111827] border border-[#1E3A5F]"
            : "bg-white border border-gray-100"
          }`}
      >

        <div className="flex flex-wrap gap-3 items-center">

          {/* Search */}
          <SearchStudent
            value={filters.search}
            onChange={filters.setSearch}
            darkMode={darkMode}
          />

          {/* Department */}
          <DepartmentFilter
            value={filters.department}
            onChange={filters.setDepartment}
            darkMode={darkMode}
          />

          {/* Course */}
          <CourseFilter
            value={filters.course}
            onChange={filters.setCourse}
            darkMode={darkMode}
          />

          {/* Batch */}
          <BatchFilter
            value={filters.batch}
            onChange={filters.setBatch}
            darkMode={darkMode}
          />

          {/* Status */}
          <StatusFilter
            value={filters.placementStatus}
            onChange={filters.setPlacementStatus}
            darkMode={darkMode}
          />

          {/* Registration Status Filter */}
          <select
            value={filters.registrationStatus}
            onChange={(e) => filters.setRegistrationStatus(e.target.value)}
            className={`h-10 px-3 rounded-xl text-sm outline-none cursor-pointer transition-all ${darkMode
                ? "bg-[#080B12] border border-[#26364D] text-gray-300 focus:border-[#00A3FF] focus:ring-1 focus:ring-[#00A3FF]/30"
                : "bg-gray-50 border border-gray-200 text-gray-700 focus:border-[#005BFF] focus:ring-1 focus:ring-[#005BFF]/20"
              }`}
          >
            <option value="All">All Registration</option>
            <option value="Not Registered">Not Registered</option>
            <option value="Registration Pending">Registration Pending</option>
            <option value="Registered">Registered</option>
            <option value="Account Active">Account Active</option>
            <option value="Disabled">Disabled</option>
          </select>

          {/* Semester Filter */}
          <select
            value={filters.semester}
            onChange={(e) => filters.setSemester(e.target.value)}
            className={`h-10 px-3 rounded-xl text-sm outline-none cursor-pointer transition-all ${darkMode
                ? "bg-[#080B12] border border-[#26364D] text-gray-300 focus:border-[#00A3FF] focus:ring-1 focus:ring-[#00A3FF]/30"
                : "bg-white border border-gray-200 text-gray-600 focus:border-blue-500"
              }`}
          >
            {["All", "1", "2", "3", "4", "5", "6", "7", "8"].map((s) => (
              <option key={s} value={s}>
                {s === "All" ? "All Semesters" : `Sem ${s}`}
              </option>
            ))}
          </select>

          {/* Reset Filters */}
          <button
            onClick={filters.resetFilters}
            className={`h-10 px-4 text-sm rounded-xl cursor-pointer transition-all ${darkMode
                ? "text-gray-400 border border-[#26364D] hover:bg-[#1E293B] hover:text-[#00A3FF] hover:border-[#00A3FF]"
                : "text-gray-500 border border-gray-200 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200"
              }`}
          >
            Reset
          </button>

          {/* View Toggle */}
          <div
            className={`ml-auto flex rounded-xl p-1 gap-1 ${darkMode ? "bg-[#080B12]" : "bg-gray-100"
              }`}
          >

            {/* Table View */}
            <button
              onClick={() => setView("table")}
              className={`px-4 py-2 rounded-lg text-sm font-medium cursor-pointer transition-all duration-200 ${view === "table"
                  ? darkMode
                    ? "bg-[#1E293B] text-[#00A3FF] shadow-sm border border-[#1E3A5F]"
                    : "bg-white text-blue-600 shadow-sm border border-gray-200"
                  : darkMode
                    ? "text-gray-400 hover:text-[#00A3FF] border border-transparent"
                    : "text-gray-500 hover:text-blue-600 border border-transparent"
              }`}
            >
              Table
            </button>

            {/* Card View */}
            <button
              onClick={() => setView("card")}
              className={`px-4 py-2 rounded-lg text-sm font-medium cursor-pointer transition-all duration-200 ${view === "card"
                  ? darkMode
                    ? "bg-[#1E293B] text-[#00A3FF] shadow-sm border border-[#1E3A5F]"
                    : "bg-white text-blue-600 shadow-sm border border-gray-200"
                  : darkMode
                    ? "text-gray-400 hover:text-[#00A3FF] border border-transparent"
                    : "text-gray-500 hover:text-blue-600 border border-transparent"
              }`}
            >
              Cards
            </button>

          </div>

        </div>
      </div>

      {/* Results Count */}
      <p
        className={`text-xs mb-3 ${darkMode ? "text-gray-400" : "text-gray-500"
          }`}
      >
        Showing{" "}
        <span className={darkMode ? "text-[#00A3FF] font-semibold" : "text-blue-600 font-semibold"}>
          {filters.filteredStudents.length}
        </span>{" "}
        of {students.length} students
      </p>

      {/* Table or Card View */}
      {view === "table" ? (

        <StudentTable
          students={pagination.paginatedData}
          onView={handleView}
          onEdit={handleEdit}
          onDelete={handleDelete}
          darkMode={darkMode}
        />

      ) : (

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">

          {pagination.paginatedData.map((s) => (
            <StudentCard
              key={s.id}
              student={s}
              onView={handleView}
              onEdit={handleEdit}
              onDelete={handleDelete}
              darkMode={darkMode}
            />
          ))}

        </div>

      )}

      {/* Pagination */}
      <StudentPagination
        currentPage={pagination.currentPage}
        totalPages={pagination.totalPages}
        totalItems={pagination.totalItems}
        pageSize={pagination.pageSize}
        onPageChange={pagination.goToPage}
        onPageSizeChange={pagination.handlePageSizeChange}
        darkMode={darkMode}
      />

      {/* Student Profile Modal */}
      {showProfile && selectedStudent && (
        <StudentProfilePreview
          student={selectedStudent}
          onClose={() => setShowProfile(false)}
          onEdit={() => handleEdit(selectedStudent)}
          darkMode={darkMode}
        />
      )}

      {/* Add Student Modal */}
      {showAddForm && (
        <StudentForm
          onSubmit={handleAddSubmit}
          onCancel={() => setShowAddForm(false)}
          loading={formLoading}
          darkMode={darkMode}
        />
      )}

      {/* Edit Student Modal */}
      {showEditForm && selectedStudent && (
        <EditStudentForm
          student={selectedStudent}
          onSubmit={handleEditSubmit}
          onCancel={() => setShowEditForm(false)}
          loading={formLoading}
          darkMode={darkMode}
        />
      )}

      {/* Delete Student Modal */}
      {showDeleteModal && selectedStudent && (
        <DeleteStudentModal
          student={selectedStudent}
          onConfirm={handleDeleteConfirm}
          onCancel={() => setShowDeleteModal(false)}
          darkMode={darkMode}
        />
      )}

    </div>
  )
}

export default StudentDatabasePage
