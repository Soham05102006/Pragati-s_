
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import {
  moveCandidate,
  PIPELINE_STAGES,
} from "../services/adminService";
import AdminTableEmptyState from "./AdminTableEmptyState";

const ITEMS_PER_PAGE = 5;

const normalizeStage = (stage) => {
  switch (String(stage || "").toLowerCase()) {
    case "applied":
      return "application";
    case "screened":
      return "screening";
    case "shortlisted":
      return "shortlist";
    case "selected":
      return "selection";
    default:
      return stage;
  }
};

const stageLabels = {
  application: "Applied",
  screening: "Screened",
  training: "Training",
  shortlist: "Shortlisted",
  interviews: "Interviews",
  selection: "Selected",
};

const CandidateTable = ({
  driveId,
  candidates = [],
  refreshCandidates,
  darkMode = false,
}) => {
  const [stageFilter, setStageFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);

  const safeCandidates = Array.isArray(candidates)
    ? candidates
    : [];

  const filteredCandidates = useMemo(() => {
    if (stageFilter === "all") return safeCandidates;

    return safeCandidates.filter(
      (candidate) =>
        normalizeStage(candidate.currentStage) === stageFilter
    );
  }, [safeCandidates, stageFilter]);

  const totalPages =
    Math.ceil(filteredCandidates.length / ITEMS_PER_PAGE) || 1;

  const paginatedCandidates = filteredCandidates.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const handleMoveStage = async (
    studentId,
    studentName,
    targetStage
  ) => {
    const normalizedTargetStage = normalizeStage(targetStage);

    const confirmed = window.confirm(
      `Move ${studentName} to ${stageLabels[normalizedTargetStage] || normalizedTargetStage}?`
    );

    if (!confirmed) return;

    try {
      await moveCandidate(driveId, {
        studentId,
        targetStage: normalizedTargetStage,
      });

      toast.success("Candidate moved successfully");

      if (refreshCandidates) {
        await refreshCandidates();
      }
    } catch (error) {
      console.error("[Move Candidate Error]:", error);

      toast.error(
        error?.response?.data?.error ||
        error?.response?.data?.message ||
        "Failed to move candidate"
      );
    }
  };

  return (
    <div
      className={`rounded-2xl border shadow-sm p-6 ${
        darkMode
          ? "bg-[#242424] border-[#383838]"
          : "bg-white border-gray-100"
      }`}
    >
      {/* Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            className={`text-base font-bold ${
              darkMode ? "text-white" : "text-gray-900"
            }`}
          >
            Drive Candidates
          </h2>

          <p className="text-xs text-gray-400 mt-0.5">
            Filter applicants by current pipeline stage and advance their progress.
          </p>
        </div>

        <select
          value={stageFilter}
          onChange={(e) => {
            setStageFilter(e.target.value);
            setCurrentPage(1);
          }}
          className={`border rounded-xl px-3 py-2 text-xs font-medium outline-none cursor-pointer ${
            darkMode
              ? "bg-[#1E1E1E] border-[#383838] text-white"
              : "bg-white border-gray-200 text-gray-900"
          }`}
        >
          <option value="all">All Stages</option>

          {PIPELINE_STAGES.map((stage) => (
            <option key={stage} value={stage}>
              {stageLabels[stage] || stage}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-[#383838]">
        <table className="w-full text-left">
          <thead>
            <tr
              className={`border-b ${
                darkMode
                  ? "bg-[#1c1c1c] border-[#383838] text-gray-400"
                  : "bg-gray-50 border-gray-200 text-gray-500"
              }`}
            >
              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">
                Candidate Name
              </th>

              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">
                College
              </th>

              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">
                Stage
              </th>

              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-center">
                Score
              </th>

              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">
                Training
              </th>

              <th className="px-4 py-3.5 text-right text-xs font-semibold uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100 dark:divide-[#333333]">
            {filteredCandidates.length === 0 ? (
              <AdminTableEmptyState
                colSpan={6}
                title="No candidates found"
                description="No student applicants match the selected stage filter."
                darkMode={darkMode}
              />
            ) : (
              paginatedCandidates.map((candidate) => {
                const completion = Math.min(
                  100,
                  Math.max(
                    0,
                    parseInt(candidate.trainingCompletion, 10) || 0
                  )
                );

                const currentStage = normalizeStage(
                  candidate.currentStage
                );

                return (
                  <tr
                    key={candidate.studentId}
                    className={`transition-colors duration-150 ${
                      darkMode
                        ? "hover:bg-[#2A2A2A]/60"
                        : "hover:bg-gray-50"
                    }`}
                  >
                    <td className="px-4 py-3.5 font-medium text-sm">
                      <span
                        className={
                          darkMode ? "text-white" : "text-gray-900"
                        }
                      >
                        {candidate.name}
                      </span>
                    </td>

                    <td
                      className={`px-4 py-3.5 text-sm ${
                        darkMode ? "text-gray-300" : "text-gray-700"
                      }`}
                    >
                      {candidate.college || "-"}
                    </td>

                    <td className="px-4 py-3.5">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-orange-500/10 text-orange-400 border border-orange-500/20">
                        {stageLabels[currentStage] ||
                          candidate.currentStage}
                      </span>
                    </td>

                    <td
                      className={`px-4 py-3.5 text-center text-sm font-semibold ${
                        darkMode ? "text-gray-200" : "text-gray-800"
                      }`}
                    >
                      {candidate.assessmentScore ?? "-"}
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <div
                          className={`h-2 w-24 overflow-hidden rounded-full ${
                            darkMode
                              ? "bg-[#333333]"
                              : "bg-gray-200"
                          }`}
                        >
                          <div
                            className="h-full bg-emerald-500"
                            style={{
                              width: `${completion}%`,
                            }}
                          />
                        </div>

                        <span
                          className={`text-xs font-medium ${
                            darkMode
                              ? "text-gray-300"
                              : "text-gray-600"
                          }`}
                        >
                          {completion}%
                        </span>
                      </div>
                    </td>

                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          const selectedStage = e.target.value;

                          e.target.value = "";

                          if (!selectedStage) return;

                          handleMoveStage(
                            candidate.studentId,
                            candidate.name,
                            selectedStage
                          );
                        }}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-medium outline-none cursor-pointer transition ${
                          darkMode
                            ? "bg-[#1E1E1E] border-[#383838] text-gray-200 hover:border-orange-500"
                            : "bg-white border-gray-200 text-gray-800 hover:border-orange-500"
                        }`}
                      >
                        <option value="">Move Stage...</option>

                        {PIPELINE_STAGES.map((stage) => (
                          <option
                            key={stage}
                            value={stage}
                            disabled={normalizeStage(stage) === currentStage}
                          >
                            {stageLabels[stage] || stage}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-end gap-3 text-xs">
          <button
            disabled={currentPage === 1}
            onClick={() =>
              setCurrentPage((prev) => prev - 1)
            }
            className={`rounded-lg border px-3 py-1.5 font-medium transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
              darkMode
                ? "border-[#383838] text-gray-300 hover:bg-[#2A2A2A]"
                : "border-gray-200 text-gray-700 hover:bg-gray-50"
            }`}
          >
            Prev
          </button>

          <span
            className={`font-semibold ${
              darkMode ? "text-gray-400" : "text-gray-500"
            }`}
          >
            Page {currentPage} of {totalPages}
          </span>

          <button
            disabled={currentPage === totalPages}
            onClick={() =>
              setCurrentPage((prev) => prev + 1)
            }
            className={`rounded-lg border px-3 py-1.5 font-medium transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
              darkMode
                ? "border-[#383838] text-gray-300 hover:bg-[#2A2A2A]"
                : "border-gray-200 text-gray-700 hover:bg-gray-50"
            }`}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
};

export default CandidateTable;
