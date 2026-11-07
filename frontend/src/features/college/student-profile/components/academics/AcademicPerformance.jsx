import React, { useState } from "react";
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
  const semestersCompleted = academics.length > 0 ? academics.length : (student.semester || 0);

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

  return (
    <div className="space-y-6">
      {/* Top Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <CGPACard cgpa={parseFloat(cgpa)} semestersCompleted={semestersCompleted} darkMode={darkMode} />
        <AttendanceCard attendancePercent={avgAttendance} darkMode={darkMode} />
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
