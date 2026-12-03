import React, { useState } from "react";
import { GraduationCap, Award, AlertCircle, CheckCircle2, BookOpen, Layers } from "lucide-react";
import CGPACard from "./CGPACard";
import AttendanceCard from "./AttendanceCard";
import SemesterPerformance from "./SemesterPerformance";
import AcademicTimeline from "./AcademicTimeline";
import CGPATrendChart from "../charts/CGPATrendChart";
import PerformanceChart from "../charts/PerformanceChart";
import { calculateCGPA } from "../../utils/studentProfileHelpers";

export const AcademicPerformance = ({ academics = [], student = {}, darkMode }) => {
  const [selectedSemester, setSelectedSemester] = useState(null);

  const calculated = calculateCGPA(academics);
  const cgpa = calculated > 0 ? calculated.toFixed(2) : Number(student.cgpa || 0).toFixed(2);
  const semestersCompleted = academics.length > 0 ? academics.length : (student.semester ? Math.max(1, student.semester - 1) : 0);

  // Calculate Average Attendance safely
  const avgAttendance = academics.length > 0
    ? Math.round(
        academics.reduce((sum, sem) => {
          const attendanceStr = sem.attendance || student.attendance || "0%";
          const attendanceVal = parseFloat(String(attendanceStr).replace("%", ""));
          return sum + (isNaN(attendanceVal) ? 0 : attendanceVal);
        }, 0) / academics.length
      )
    : 0;

  const tenthScore = student.tenthPercentage ? `${student.tenthPercentage}%` : "—";
  const twelfthScore = student.twelfthPercentage ? `${student.twelfthPercentage}%` : "—";
  const totalBacklogs = student.backlogs !== undefined ? Number(student.backlogs) : 0;
  const activeBacklogs = student.activeBacklogs !== undefined ? Number(student.activeBacklogs) : 0;
  const isBacklogFree = activeBacklogs === 0;

  return (
    <div className="space-y-6">
      {/* Top Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <CGPACard cgpa={parseFloat(cgpa)} semestersCompleted={semestersCompleted} darkMode={darkMode} />
        <AttendanceCard attendancePercent={avgAttendance} darkMode={darkMode} />
      </div>

      {/* Board Examination & Prior Academic Credentials */}
      <div className={`rounded-2xl border p-4 sm:p-6 shadow-[0_4px_20px_rgba(0,0,0,0.02)] ${darkMode ? 'bg-[#111827] border-[#1E3A5F]' : 'bg-white border-gray-100'}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-2 border-b dark:border-[#1E3A5F] border-gray-100">
          <div>
            <h3 className={`text-sm font-bold ${darkMode ? 'text-white' : 'text-gray-800'}`}>Academic Qualifications & Backlogs Record</h3>
            <p className="text-xs text-gray-400">Secondary, senior secondary examination scores, and academic standing</p>
          </div>
          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border self-start sm:self-auto ${
            isBacklogFree
              ? darkMode ? 'bg-[#00bea3]/10 border-[#00bea3]/30 text-[#00bea3]' : 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : darkMode ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' : 'bg-amber-50 border-amber-200 text-amber-700'
          }`}>
            {isBacklogFree ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
            {isBacklogFree ? "All Cleared • 0 Active Backlogs" : `${activeBacklogs} Active Backlog(s)`}
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {/* Class 10th */}
          <div className={`p-4 rounded-xl border flex flex-col justify-between gap-2 ${darkMode ? 'bg-[#080B12] border-[#1E3A5F]' : 'bg-slate-50 border-slate-100'}`}>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Class 10th (Secondary)</span>
              <Award className="w-4 h-4 text-[#005BFF]" />
            </div>
            <span className={`text-xl font-extrabold ${darkMode ? 'text-white' : 'text-gray-900'}`}>{tenthScore}</span>
            <span className="text-[10px] text-gray-400 font-medium">Board Examination</span>
          </div>

          {/* Class 12th */}
          <div className={`p-4 rounded-xl border flex flex-col justify-between gap-2 ${darkMode ? 'bg-[#080B12] border-[#1E3A5F]' : 'bg-slate-50 border-slate-100'}`}>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Class 12th (Higher Sec)</span>
              <GraduationCap className="w-4 h-4 text-[#00bea3]" />
            </div>
            <span className={`text-xl font-extrabold ${darkMode ? 'text-white' : 'text-gray-900'}`}>{twelfthScore}</span>
            <span className="text-[10px] text-gray-400 font-medium">Pre-University / Diploma</span>
          </div>

          {/* Total Backlogs */}
          <div className={`p-4 rounded-xl border flex flex-col justify-between gap-2 ${darkMode ? 'bg-[#080B12] border-[#1E3A5F]' : 'bg-slate-50 border-slate-100'}`}>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Total Backlogs</span>
              <Layers className="w-4 h-4 text-gray-400" />
            </div>
            <span className={`text-xl font-extrabold ${darkMode ? 'text-white' : 'text-gray-900'}`}>{totalBacklogs}</span>
            <span className="text-[10px] text-gray-400 font-medium">Cumulative Course History</span>
          </div>

          {/* Active Backlogs */}
          <div className={`p-4 rounded-xl border flex flex-col justify-between gap-2 ${
            activeBacklogs > 0
              ? darkMode ? 'bg-rose-500/10 border-rose-500/30' : 'bg-rose-50 border-rose-100'
              : darkMode ? 'bg-[#080B12] border-[#1E3A5F]' : 'bg-slate-50 border-slate-100'
          }`}>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Active Backlogs</span>
              <AlertCircle className={`w-4 h-4 ${activeBacklogs > 0 ? 'text-rose-500' : 'text-[#00bea3]'}`} />
            </div>
            <span className={`text-xl font-extrabold ${activeBacklogs > 0 ? 'text-rose-500' : (darkMode ? 'text-white' : 'text-gray-900')}`}>
              {activeBacklogs}
            </span>
            <span className="text-[10px] text-gray-400 font-medium">Pending to Clear</span>
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <PerformanceChart data={academics} darkMode={darkMode} />
        <CGPATrendChart data={academics} darkMode={darkMode} />
      </div>

      {/* Semester details & Timelines */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <SemesterPerformance
            academics={academics}
            selectedSemester={selectedSemester}
            onSelectSemester={setSelectedSemester}
            darkMode={darkMode}
          />
        </div>
        <div className="lg:col-span-1">
          <AcademicTimeline academics={academics} darkMode={darkMode} />
        </div>
      </div>
    </div>
  );
};

export default AcademicPerformance;
