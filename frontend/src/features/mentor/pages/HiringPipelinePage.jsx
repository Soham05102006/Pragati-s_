import { useEffect, useMemo, useState } from "react";
import useHiringPipeline from "../hooks/useHiringPipeline";
import PipelineTabsNav from "../components/PipelineTabsNav";
import DriveSettingsTab from "../components/DriveSettingsTab";
import HiringContentTab from "../components/HiringContentTab";
import StudentReadinessTab from "../components/StudentReadinessTab";
import ShortlistedTab from "../components/ShortlistedTab";

export default function HiringPipelinePage() {
  const [selectedDrive, setSelectedDrive] = useState("");
  const [activeTab, setActiveTab] = useState("drive-settings");
  const pipelineState = useHiringPipeline(selectedDrive);
  const { pipeline, loading, error } = pipelineState;

  useEffect(() => {
    if (!selectedDrive && pipeline?.selectedDriveId) setSelectedDrive(String(pipeline.selectedDriveId));
  }, [pipeline, selectedDrive]);

  const pageContent = useMemo(() => ({
    "drive-settings": ["Hiring Pipeline", "Configure the selected hiring drive and eligibility criteria."],
    "hiring-content": ["Hiring Pipeline Config", "Choose which mentor courses and projects are required for this drive."],
    "student-readiness": ["Student Readiness", "Review students based on their saved readiness scores."],
    shortlisted: ["Shortlisted Candidates", "Review candidates shortlisted for this hiring drive."],
  }), []);

  if (loading && !pipeline) return <div className="p-6 text-gray-600">Loading hiring pipeline from database…</div>;
  if (error && !pipeline) return <div className="m-6 rounded-xl border border-red-200 bg-red-50 p-5 text-red-700"><p className="font-semibold">Could not load Hiring Pipeline</p><p className="mt-1 text-sm">{error}</p><button onClick={pipelineState.refresh} className="mt-3 rounded-lg bg-red-600 px-4 py-2 text-white">Retry</button></div>;

  const driveOptions = pipeline?.drives || [];
  const activeContent = pageContent[activeTab];

  return (
    <div className="space-y-6 p-6">
      <PipelineTabsNav activeTab={activeTab} setActiveTab={setActiveTab} />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-4">
            <h1 className="text-3xl font-bold text-slate-900">{activeContent[0]}</h1>
            {activeTab === "drive-settings" && (
              <select value={selectedDrive} onChange={(event) => setSelectedDrive(event.target.value)} className="h-10 rounded-md border border-gray-300 bg-white px-3 text-sm" aria-label="Select hiring drive">
                {driveOptions.length === 0 && <option value="">No assigned drives</option>}
                {driveOptions.map((drive) => <option key={drive.id} value={String(drive.id)}>{drive.title}</option>)}
              </select>
            )}
          </div>
          <p className="mt-2 text-gray-500">{activeContent[1]}</p>
        </div>
        {activeTab === "hiring-content" && <span className="text-xs text-gray-500">Changes save when you toggle an item.</span>}
      </div>

      {!selectedDrive && <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-800">No recruitment drive is assigned to this mentor account yet. Create or assign a drive before configuring its hiring pipeline.</div>}

      {activeTab === "drive-settings" && <DriveSettingsTab key={selectedDrive || "none"} data={pipeline.settings} onSave={pipelineState.saveSettings} saving={pipelineState.saving} />}
      {activeTab === "hiring-content" && <HiringContentTab data={pipeline.content} onCourseToggle={pipelineState.toggleCourse} onProjectToggle={pipelineState.toggleProject} saving={pipelineState.saving} />}
      {activeTab === "student-readiness" && <StudentReadinessTab data={pipeline.readinessStudents} onShortlist={pipelineState.shortlist} saving={pipelineState.saving} />}
      {activeTab === "shortlisted" && <ShortlistedTab data={pipeline.shortlistedCandidates} onRemove={(studentId) => pipelineState.shortlist(studentId, false)} saving={pipelineState.saving} />}
    </div>
  );
}
