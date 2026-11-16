import { useState } from "react";
import { useNavigate, useParams, useOutletContext } from "react-router-dom";

import useDriveDetail from "../hooks/useDriveDetail";

import DrivePipelineBoard from "../components/DrivePipelineBoard";
import DriveActionBar from "../components/DriveActionBar";
import CandidateTable from "../components/CandidateTable";

import AssignTestModal from "../components/AssignTestModal";
import AssignCourseModal from "../components/AssignCourseModal";
import ShortlistModal from "../components/ShortlistModal";

import DriveStatusBadge from "../components/DriveStatusBadge";
import DriveStageBadge from "../components/DriveStageBadge";

const DriveDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const outletContext = useOutletContext();
  const darkMode = Boolean(outletContext?.darkMode);

  const { drive, candidates, loading, error, refreshDrive, refreshCandidates } =
    useDriveDetail(id);

  const [showAssignTest, setShowAssignTest] = useState(false);
  const [showAssignCourse, setShowAssignCourse] = useState(false);
  const [showShortlist, setShowShortlist] = useState(false);

  if (loading) {
    return (
      <div className="p-6">
        <p className="text-gray-300">Loading drive details...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="rounded border border-red-300 bg-red-50 p-4 text-red-700">
          Failed to load drive details.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      {/* Back Button */}
      <button
        onClick={() => navigate(-1)}
        className="mb-4 rounded-lg border border-orange-500 px-4 py-2 text-orange-500 hover:bg-orange-500/10 transition cursor-pointer font-medium text-xs"
      >
        ← Back to Drives
      </button>
      {/* Header */}
      <div className={`rounded-2xl border shadow-sm p-6 ${darkMode ? "bg-[#242424] border-[#383838] text-white" : "bg-white border-gray-100 text-gray-900"}`}>

        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold">{drive?.title}</h1>

          <DriveStatusBadge status={drive?.status} />

          <DriveStageBadge stage={drive?.currentStage} />
        </div>

        <div className={`mt-3 text-sm ${darkMode ? "text-gray-300" : "text-gray-600"}`}>
          Company: <span className="font-medium">{drive?.company?.name}</span>
        </div>

        {/* Assigned Test */}
        {drive?.assignedTest && (
          <div className="mt-4 flex items-center flex-wrap gap-2">
            <span className={`text-sm font-medium ${darkMode ? "text-gray-300" : "text-gray-700"}`}>Assigned Test:</span>

            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${darkMode ? "bg-blue-900/70 text-blue-200 border border-blue-700" : "bg-blue-100 text-blue-800"}`}>
              {drive.assignedTest.title}
            </span>
          </div>
        )}

        {/* Assigned Course */}
        {drive?.assignedCourse && (
          <div className="mt-3 flex items-center flex-wrap gap-2">
            <span className={`text-sm font-medium ${darkMode ? "text-gray-300" : "text-gray-700"}`}>Assigned Course:</span>

            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${darkMode ? "bg-emerald-900/70 text-emerald-200 border border-emerald-700" : "bg-green-100 text-green-800"}`}>
              {drive.assignedCourse.title}
            </span>
          </div>
        )}

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            onClick={() => setShowAssignTest(true)}
            className="px-4 py-2 text-sm font-semibold rounded-xl bg-orange-500 text-white hover:bg-orange-600 shadow-sm shadow-orange-500/20 transition cursor-pointer"
          >
            Assign Test
          </button>

          <button
            onClick={() => setShowAssignCourse(true)}
            className={`px-4 py-2 text-sm font-semibold rounded-xl border transition cursor-pointer ${darkMode ? "border-[#383838] text-gray-300 hover:text-white hover:bg-[#2A2A2A]" : "border-gray-200 text-gray-700 hover:bg-gray-50"}`}
          >
            Assign Course
          </button>
        </div>
      </div>

      {/* Pipeline Board */}
      <DrivePipelineBoard
        pipeline={drive?.pipeline}
        currentStage={drive?.currentStage}
        status={drive?.status}
      />

      {/* Action Bar */}
      <DriveActionBar
        drive={drive}
        refreshDrive={refreshDrive}
        refreshCandidates={refreshCandidates}
        onOpenShortlist={() => setShowShortlist(true)}
      />

      {/* Candidate Table */}
      <CandidateTable
        driveId={id}
        candidates={candidates}
        refreshCandidates={refreshCandidates}
      />

      {/* Modals */}
      <AssignTestModal
        open={showAssignTest}
        onClose={() => setShowAssignTest(false)}
        driveId={id}
        refreshDrive={refreshDrive}
      />

      <AssignCourseModal
        open={showAssignCourse}
        onClose={() => setShowAssignCourse(false)}
        driveId={id}
        refreshDrive={refreshDrive}
      />

      <ShortlistModal
        open={showShortlist}
        onClose={() => setShowShortlist(false)}
        driveId={id}
        refreshCandidates={refreshCandidates}
      />
    </div>
  );
};

export default DriveDetail;