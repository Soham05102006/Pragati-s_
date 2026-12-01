import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate, useSearchParams, useOutletContext } from "react-router-dom";
import { Search, RotateCcw, LayoutGrid, Table as TableIcon, ArrowRight, UserCheck, Award, GraduationCap, Users } from "lucide-react";
import { getStudents } from "../../students/services/studentService.js";
import { formatCgpa, getCgpaColor, getInitials } from "../../students/utils/studentHelpers.js";
import StatusBadge from "../../students/components/common/StatusBadge.jsx";
import LoadingSpinner from "../components/common/LoadingSpinner.jsx";
import ErrorState from "../components/common/ErrorState.jsx";

export const StudentPerformanceListPage = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { darkMode } = useOutletContext();

  // Read URL query params so state is preserved on back navigation & refresh
  const search = searchParams.get("search") || "";
  const department = searchParams.get("department") || "All";
  const course = searchParams.get("course") || "All";
  const batch = searchParams.get("batch") || "All";
  const semester = searchParams.get("semester") || "All";
  const placementStatus = searchParams.get("status") || "All";
  const viewMode = searchParams.get("view") || "table"; // "table" | "card"
  const currentPage = parseInt(searchParams.get("page") || "1", 10);
  const pageSize = parseInt(searchParams.get("pageSize") || "10", 10);

  const [students, setStudents] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1, page: 1, pageSize: 10 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Available filter options extracted from loaded or reference students
  const [filterOptions, setFilterOptions] = useState({
    departments: [],
    courses: [],
    batches: [],
    semesters: ["1", "2", "3", "4", "5", "6", "7", "8"],
    statuses: ["Eligible", "Placed", "Not Eligible", "Pending"]
  });

  // Update URL params helper
  const updateParams = useCallback((updates) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, val]) => {
      if (val === undefined || val === null || val === "" || val === "All") {
        next.delete(key);
      } else {
        next.set(key, String(val));
      }
    });
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  // Fetch students with server-side query parameters
  const loadStudents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        page: currentPage,
        pageSize: pageSize,
      };
      if (search.trim()) params.search = search.trim();
      if (department !== "All") params.department = department;
      if (course !== "All") params.course = course;
      if (batch !== "All") params.batch = batch;
      if (semester !== "All") params.semester = semester;
      if (placementStatus !== "All") params.placementStatus = placementStatus;

      const res = await getStudents(params);
      if (res.success) {
        const studentList = res.data || [];
        setStudents(studentList);
        if (res.pagination) {
          setPagination({
            total: res.pagination.total ?? studentList.length,
            totalPages: res.pagination.totalPages ?? Math.max(1, Math.ceil(studentList.length / pageSize)),
            page: res.pagination.page ?? currentPage,
            pageSize: res.pagination.pageSize ?? pageSize
          });
        } else {
          setPagination({
            total: studentList.length,
            totalPages: Math.max(1, Math.ceil(studentList.length / pageSize)),
            page: currentPage,
            pageSize: pageSize
          });
        }

        // Dynamically populate available filters if not yet populated
        setFilterOptions((prev) => {
          const depts = new Set(prev.departments);
          const crss = new Set(prev.courses);
          const btchs = new Set(prev.batches);
          studentList.forEach((s) => {
            if (s.department) depts.add(s.department);
            if (s.course) crss.add(s.course);
            if (s.batch) btchs.add(String(s.batch));
          });
          return {
            ...prev,
            departments: Array.from(depts).filter(Boolean),
            courses: Array.from(crss).filter(Boolean),
            batches: Array.from(btchs).filter(Boolean).sort().reverse()
          };
        });
      } else {
        setError(res.message || "Failed to load students");
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Something went wrong fetching students");
    } finally {
      setLoading(false);
    }
  }, [currentPage, pageSize, search, department, course, batch, semester, placementStatus]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  // Quick stats computed live
  const summaryStats = useMemo(() => {
    const total = pagination.total || students.length;
    const placed = students.filter((s) => s.placementStatus === "Placed").length;
    const eligible = students.filter((s) => s.placementStatus === "Eligible").length;
    const totalCgpa = students.reduce((sum, s) => sum + (parseFloat(s.cgpa) || 0), 0);
    const avgCgpa = students.length > 0 ? (totalCgpa / students.length).toFixed(2) : "0.00";
    return { total, placed, eligible, avgCgpa };
  }, [students, pagination.total]);

  const handleResetFilters = () => {
    setSearchParams(new URLSearchParams(), { replace: true });
  };

  const handleOpenStudent = (studentId) => {
    navigate(`/college/student-performance/${studentId}`);
  };

  return (
    <div className={`p-6 min-h-screen flex flex-col gap-6 ${darkMode ? "bg-[#080B12]" : "bg-gray-50"}`}>
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className={`text-2xl font-bold ${darkMode ? "text-white" : "text-gray-900"}`}>
            Student Performance
          </h1>
          <p className={`text-xs mt-1 ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
            Select a candidate to review academic trajectory, placement records, and skill evaluations
          </p>
        </div>

        {/* View Mode Switcher */}
        <div className={`flex rounded-xl p-1 gap-1 w-fit border ${darkMode ? "bg-[#111827] border-[#1E3A5F]" : "bg-white border-gray-200 shadow-sm"}`}>
          <button
            onClick={() => updateParams({ view: "table" })}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              viewMode === "table"
                ? darkMode ? "bg-[#1E3A5F] text-[#00A3FF]" : "bg-blue-50 text-[#00A3FF]"
                : darkMode ? "text-gray-400 hover:text-white" : "text-gray-500 hover:text-gray-900"
            }`}
          >
            <TableIcon className="w-3.5 h-3.5" />
            Table
          </button>
          <button
            onClick={() => updateParams({ view: "card" })}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              viewMode === "card"
                ? darkMode ? "bg-[#1E3A5F] text-[#00A3FF]" : "bg-blue-50 text-[#00A3FF]"
                : darkMode ? "text-gray-400 hover:text-white" : "text-gray-500 hover:text-gray-900"
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            Cards
          </button>
        </div>
      </div>

      {/* KPI Overview Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`p-4 rounded-2xl border flex items-center justify-between transition-all duration-200 ${darkMode ? "bg-[#111827] border-[#1E3A5F] hover:border-[#4568F5] hover:bg-[#4568F5]/10 hover:shadow-[0_0_0_1px_#4568F5]" : "bg-white border-gray-100 shadow-sm hover:border-[#4568F5] hover:bg-[#4568F5]/5 hover:shadow-[0_0_0_1px_#4568F5]"}`}>
          <div>
            <span className="text-[10px] uppercase font-bold text-gray-400 tracking-wider block">Total Enrolled</span>
            <span className={`text-2xl font-black ${darkMode ? "text-white" : "text-gray-800"}`}>{summaryStats.total}</span>
          </div>
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${darkMode ? "bg-[#00A3FF]/10 text-[#00A3FF]" : "bg-blue-50 text-[#00A3FF]"}`}>
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className={`p-4 rounded-2xl border flex items-center justify-between transition-all duration-200 ${darkMode ? "bg-[#111827] border-[#1E3A5F] hover:border-[#4568F5] hover:bg-[#4568F5]/10 hover:shadow-[0_0_0_1px_#4568F5]" : "bg-white border-gray-100 shadow-sm hover:border-[#4568F5] hover:bg-[#4568F5]/5 hover:shadow-[0_0_0_1px_#4568F5]"}`}>
          <div>
            <span className="text-[10px] uppercase font-bold text-gray-400 tracking-wider block">Eligible Pool</span>
            <span className={`text-2xl font-black ${darkMode ? "text-[#00bea3]" : "text-teal-600"}`}>{summaryStats.eligible}</span>
          </div>
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${darkMode ? "bg-[#00bea3]/10 text-[#00bea3]" : "bg-teal-50 text-[#00bea3]"}`}>
            <UserCheck className="w-5 h-5" />
          </div>
        </div>

        <div className={`p-4 rounded-2xl border flex items-center justify-between transition-all duration-200 ${darkMode ? "bg-[#111827] border-[#1E3A5F] hover:border-[#4568F5] hover:bg-[#4568F5]/10 hover:shadow-[0_0_0_1px_#4568F5]" : "bg-white border-gray-100 shadow-sm hover:border-[#4568F5] hover:bg-[#4568F5]/5 hover:shadow-[0_0_0_1px_#4568F5]"}`}>
          <div>
            <span className="text-[10px] uppercase font-bold text-gray-400 tracking-wider block">Placed Offers</span>
            <span className={`text-2xl font-black ${darkMode ? "text-[#00A3FF]" : "text-blue-600"}`}>{summaryStats.placed}</span>
          </div>
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${darkMode ? "bg-[#00A3FF]/10 text-[#00A3FF]" : "bg-indigo-50 text-blue-600"}`}>
            <Award className="w-5 h-5" />
          </div>
        </div>

        <div className={`p-4 rounded-2xl border flex items-center justify-between transition-all duration-200 ${darkMode ? "bg-[#111827] border-[#1E3A5F] hover:border-[#4568F5] hover:bg-[#4568F5]/10 hover:shadow-[0_0_0_1px_#4568F5]" : "bg-white border-gray-100 shadow-sm hover:border-[#4568F5] hover:bg-[#4568F5]/5 hover:shadow-[0_0_0_1px_#4568F5]"}`}>
          <div>
            <span className="text-[10px] uppercase font-bold text-gray-400 tracking-wider block">Average CGPA</span>
            <span className={`text-2xl font-black ${darkMode ? "text-emerald-400" : "text-emerald-600"}`}>{summaryStats.avgCgpa}</span>
          </div>
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${darkMode ? "bg-emerald-500/10 text-emerald-400" : "bg-emerald-50 text-emerald-600"}`}>
            <GraduationCap className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className={`rounded-2xl p-4 border flex flex-wrap gap-3 items-center ${darkMode ? "bg-[#111827] border-[#1E3A5F]" : "bg-white border-gray-100 shadow-sm"}`}>
        {/* Search */}
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => updateParams({ search: e.target.value, page: 1 })}
            placeholder="Search by student name, enrollment no. or email..."
            className={`w-full pl-9 pr-3 py-2 rounded-xl text-xs outline-none border transition-colors ${
              darkMode
                ? "bg-[#080B12] border-[#1E3A5F] text-white focus:border-[#00A3FF]"
                : "bg-gray-50 border-gray-200 text-gray-800 focus:border-[#00A3FF]"
            }`}
          />
        </div>

        {/* Department Filter */}
        <select
          value={department}
          onChange={(e) => updateParams({ department: e.target.value, page: 1 })}
          className={`h-9 px-3 rounded-xl text-xs outline-none border cursor-pointer ${
            darkMode
              ? "bg-[#080B12] border-[#1E3A5F] text-gray-200 focus:border-[#00A3FF]"
              : "bg-gray-50 border-gray-200 text-gray-700 focus:border-[#00A3FF]"
          }`}
        >
          <option value="All">All Departments</option>
          {filterOptions.departments.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>

        {/* Course Filter */}
        <select
          value={course}
          onChange={(e) => updateParams({ course: e.target.value, page: 1 })}
          className={`h-9 px-3 rounded-xl text-xs outline-none border cursor-pointer ${
            darkMode
              ? "bg-[#080B12] border-[#1E3A5F] text-gray-200 focus:border-[#00A3FF]"
              : "bg-gray-50 border-gray-200 text-gray-700 focus:border-[#00A3FF]"
          }`}
        >
          <option value="All">All Courses</option>
          {filterOptions.courses.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>

        {/* Batch Filter */}
        <select
          value={batch}
          onChange={(e) => updateParams({ batch: e.target.value, page: 1 })}
          className={`h-9 px-3 rounded-xl text-xs outline-none border cursor-pointer ${
            darkMode
              ? "bg-[#080B12] border-[#1E3A5F] text-gray-200 focus:border-[#00A3FF]"
              : "bg-gray-50 border-gray-200 text-gray-700 focus:border-[#00A3FF]"
          }`}
        >
          <option value="All">All Batches</option>
          {filterOptions.batches.map((b) => (
            <option key={b} value={b}>Batch {b}</option>
          ))}
        </select>

        {/* Semester Filter */}
        <select
          value={semester}
          onChange={(e) => updateParams({ semester: e.target.value, page: 1 })}
          className={`h-9 px-3 rounded-xl text-xs outline-none border cursor-pointer ${
            darkMode
              ? "bg-[#080B12] border-[#1E3A5F] text-gray-200 focus:border-[#00A3FF]"
              : "bg-gray-50 border-gray-200 text-gray-700 focus:border-[#00A3FF]"
          }`}
        >
          <option value="All">All Semesters</option>
          {filterOptions.semesters.map((s) => (
            <option key={s} value={s}>Semester {s}</option>
          ))}
        </select>

        {/* Placement Status Filter */}
        <select
          value={placementStatus}
          onChange={(e) => updateParams({ status: e.target.value, page: 1 })}
          className={`h-9 px-3 rounded-xl text-xs outline-none border cursor-pointer ${
            darkMode
              ? "bg-[#080B12] border-[#1E3A5F] text-gray-200 focus:border-[#00A3FF]"
              : "bg-gray-50 border-gray-200 text-gray-700 focus:border-[#00A3FF]"
          }`}
        >
          <option value="All">All Statuses</option>
          {filterOptions.statuses.map((st) => (
            <option key={st} value={st}>{st}</option>
          ))}
        </select>

        {/* Reset Filter Button */}
        <button
          onClick={handleResetFilters}
          className={`h-9 px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer ${
            darkMode
              ? "border-[#1E3A5F] text-gray-300 hover:bg-[#1E3A5F]"
              : "border-gray-200 text-gray-600 hover:bg-gray-100"
          }`}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset
        </button>
      </div>

      {/* Main Student Listing Section */}
      {loading ? (
        <div className="py-24 flex items-center justify-center">
          <LoadingSpinner darkMode={darkMode} />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={loadStudents} darkMode={darkMode} />
      ) : students.length === 0 ? (
        <div className={`p-12 text-center rounded-2xl border ${darkMode ? "bg-[#111827] border-[#1E3A5F]" : "bg-white border-gray-200"}`}>
          <div className="w-12 h-12 mx-auto rounded-full bg-gray-100 dark:bg-[#080B12] flex items-center justify-center mb-3 text-gray-400">
            <Users className="w-6 h-6" />
          </div>
          <h3 className={`text-base font-bold ${darkMode ? "text-white" : "text-gray-800"}`}>No Students Found</h3>
          <p className="text-xs text-gray-400 mt-1 max-w-sm mx-auto">
            No candidates matched your search criteria. Try modifying your filters or clear all search terms.
          </p>
          <button
            onClick={handleResetFilters}
            className="mt-4 px-4 py-2 bg-[#00A3FF] text-white text-xs font-semibold rounded-xl hover:bg-[#e85d2b] transition-colors cursor-pointer"
          >
            Clear Filters
          </button>
        </div>
      ) : viewMode === "table" ? (
        /* Table View */
        <div className={`rounded-2xl border overflow-hidden shadow-sm ${darkMode ? "bg-[#111827] border-[#1E3A5F]" : "bg-white border-gray-100"}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className={`border-b text-[10px] font-bold text-gray-400 uppercase tracking-wider ${darkMode ? "bg-[#080B12] border-[#1E3A5F]" : "bg-gray-50/70 border-gray-100"}`}>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Course</th>
                  <th className="py-3 px-4">Batch</th>
                  <th className="py-3 px-4">Semester</th>
                  <th className="py-3 px-4">CGPA</th>
                  <th className="py-3 px-4">Placement Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className={`divide-y text-xs ${darkMode ? "divide-[#1E3A5F] text-gray-300" : "divide-gray-50 text-gray-600"}`}>
                {students.map((student) => (
                  <tr
                    key={student.id}
                    onClick={() => handleOpenStudent(student.id)}
                    className={`transition-all duration-200 cursor-pointer ${darkMode ? "hover:bg-[#4568F5]/15 hover:shadow-[inset_3px_0_0_#4568F5]" : "hover:bg-[#4568F5]/10 hover:shadow-[inset_3px_0_0_#4568F5]"}`}
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${darkMode ? "bg-[#00A3FF]/20 text-[#00A3FF]" : "bg-blue-100 text-[#00A3FF]"}`}>
                          {getInitials(student.name)}
                        </div>
                        <div>
                          <p className={`font-semibold text-sm ${darkMode ? "text-white" : "text-gray-900"}`}>{student.name}</p>
                          <p className="text-[11px] text-gray-400">{student.enrollmentNo || "—"}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-medium">{student.department || "—"}</td>
                    <td className="py-3 px-4">{student.course || "—"}</td>
                    <td className="py-3 px-4">{student.batch ? `Batch ${student.batch}` : "—"}</td>
                    <td className="py-3 px-4">{student.semester ? `Sem ${student.semester}` : "—"}</td>
                    <td className={`py-3 px-4 font-extrabold ${getCgpaColor(student.cgpa)}`}>
                      {formatCgpa(student.cgpa)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={student.placementStatus} darkMode={darkMode} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenStudent(student.id);
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                          darkMode
                            ? "bg-[#080B12] hover:bg-[#00A3FF] text-[#00A3FF] hover:text-white border border-[#1E3A5F]"
                            : "bg-blue-50 hover:bg-[#00A3FF] text-[#00A3FF] hover:text-white border border-blue-200/50"
                        }`}
                      >
                        View Performance
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Card View */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {students.map((student) => (
            <div
              key={student.id}
              onClick={() => handleOpenStudent(student.id)}
              className={`rounded-2xl border p-5 transition-all duration-200 cursor-pointer flex flex-col justify-between gap-4 ${
                darkMode
                  ? "bg-[#111827] border-[#1E3A5F] hover:border-[#4568F5] hover:bg-[#4568F5]/10 hover:shadow-[0_0_0_1px_#4568F5]"
                  : "bg-white border-gray-100 hover:border-[#4568F5] hover:bg-[#4568F5]/5 hover:shadow-[0_0_0_1px_#4568F5]"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3">
                    <div className={`w-11 h-11 rounded-2xl flex items-center justify-center font-bold text-sm shrink-0 ${darkMode ? "bg-[#00A3FF]/20 text-[#00A3FF]" : "bg-blue-100 text-[#00A3FF]"}`}>
                      {getInitials(student.name)}
                    </div>
                    <div>
                      <h3 className={`text-sm font-bold leading-tight ${darkMode ? "text-white" : "text-gray-900"}`}>{student.name}</h3>
                      <p className="text-xs text-gray-400 mt-0.5">{student.enrollmentNo || "—"}</p>
                    </div>
                  </div>
                  <StatusBadge status={student.placementStatus} darkMode={darkMode} />
                </div>

                <div className="space-y-1 text-xs pt-2 border-t dark:border-[#1E3A5F] border-gray-50">
                  <p className="text-gray-400">📚 <span className={`font-semibold ${darkMode ? "text-gray-200" : "text-gray-700"}`}>{student.department || "—"}</span></p>
                  <p className="text-gray-400">🎓 <span className={`font-semibold ${darkMode ? "text-gray-200" : "text-gray-700"}`}>{student.course || "—"} • Sem {student.semester || "—"} • Batch {student.batch || "—"}</span></p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t dark:border-[#1E3A5F] border-gray-50">
                <div>
                  <span className="text-[10px] uppercase font-bold text-gray-400 block tracking-wider">CGPA</span>
                  <span className={`text-base font-black ${getCgpaColor(student.cgpa)}`}>
                    {formatCgpa(student.cgpa)}
                  </span>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenStudent(student.id);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    darkMode
                      ? "bg-[#080B12] hover:bg-[#00A3FF] text-[#00A3FF] hover:text-white border border-[#1E3A5F]"
                      : "bg-blue-50 hover:bg-[#00A3FF] text-[#00A3FF] hover:text-white border border-blue-200/50"
                  }`}
                >
                  View Performance
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination Footer */}
      {pagination.totalPages > 1 && (
        <div className={`p-4 rounded-2xl border flex items-center justify-between gap-4 text-xs ${darkMode ? "bg-[#111827] border-[#1E3A5F] text-gray-400" : "bg-white border-gray-100 text-gray-600 shadow-sm"}`}>
          <span>
            Showing <strong className={darkMode ? "text-white" : "text-gray-900"}>{((currentPage - 1) * pageSize) + 1}</strong> to <strong className={darkMode ? "text-white" : "text-gray-900"}>{Math.min(currentPage * pageSize, pagination.total)}</strong> of <strong className={darkMode ? "text-white" : "text-gray-900"}>{pagination.total}</strong> candidates
          </span>
          <div className="flex items-center gap-2">
            <button
              disabled={currentPage <= 1}
              onClick={() => updateParams({ page: currentPage - 1 })}
              className={`px-3 py-1.5 rounded-lg border font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                darkMode ? "border-[#1E3A5F] bg-[#080B12] hover:bg-[#1E3A5F] text-white" : "border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-800"
              }`}
            >
              Previous
            </button>
            <span className="font-bold px-2">{currentPage} / {pagination.totalPages}</span>
            <button
              disabled={currentPage >= pagination.totalPages}
              onClick={() => updateParams({ page: currentPage + 1 })}
              className={`px-3 py-1.5 rounded-lg border font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                darkMode ? "border-[#1E3A5F] bg-[#080B12] hover:bg-[#1E3A5F] text-white" : "border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-800"
              }`}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentPerformanceListPage;
