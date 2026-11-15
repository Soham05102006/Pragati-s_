import toast from "react-hot-toast";
import {
  advanceDrive,
  freezeDrive,
  unfreezeDrive,
  PIPELINE_STAGES,
} from "../services/adminService";

const DriveActionBar = ({
  drive,
  refreshDrive,
  refreshCandidates,
  onOpenShortlist,
  darkMode = false,
}) => {
  if (!drive) return null;

  const currentIndex = PIPELINE_STAGES.indexOf(drive.currentStage);

  const nextStage =
    currentIndex >= 0 && currentIndex < PIPELINE_STAGES.length - 1
      ? PIPELINE_STAGES[currentIndex + 1]
      : null;

  const handleAdvanceStage = async () => {
    const confirmed = window.confirm(
      `Advance this drive from ${drive.currentStage} to ${nextStage}? This cannot be undone.`,
    );

    if (!confirmed) return;

    try {
      await advanceDrive(drive.id);
      toast.success("Stage advanced successfully");
      await refreshDrive();
      await refreshCandidates();
    } catch (error) {
      console.error(error);
      toast.error(error?.response?.data?.message || "Failed to advance stage");
    }
  };

  const handleFreeze = async () => {
    const confirmed = window.confirm(
      "Freeze the pipeline? No further changes will be allowed until unfrozen.",
    );

    if (!confirmed) return;

    try {
      await freezeDrive(drive.id);
      toast.success("Pipeline frozen successfully");
      await refreshDrive();
    } catch (error) {
      console.error(error);
      toast.error(error?.response?.data?.message || "Failed to freeze pipeline");
    }
  };

  const handleUnfreeze = async () => {
    const confirmed = window.confirm(
      "Unfreeze the pipeline? Changes will be permitted again.",
    );

    if (!confirmed) return;

    try {
      await unfreezeDrive(drive.id);
      toast.success("Pipeline unfrozen successfully");
      await refreshDrive();
    } catch (error) {
      console.error(error);
      toast.error(error?.response?.data?.message || "Failed to unfreeze pipeline");
    }
  };

  return (
    <div
      className={`rounded-2xl border p-4 shadow-sm ${darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"
        }`}
    >
      <div className="flex flex-wrap items-center gap-3">
        {/* Advance Stage */}
        <button
          onClick={handleAdvanceStage}
          disabled={
            drive.status === "frozen" || drive.currentStage === "selection"
          }
          className="rounded-xl bg-orange-500 hover:bg-orange-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
        >
          Advance Stage
        </button>

        {/* Freeze */}
        {drive.status !== "frozen" && (
          <button
            onClick={handleFreeze}
            className={`rounded-xl border px-4 py-2 text-xs font-semibold transition active:scale-95 cursor-pointer ${darkMode
                ? "border-amber-500/30 text-amber-400 bg-amber-500/10 hover:bg-amber-500/20"
                : "border-amber-300 text-amber-700 bg-amber-50 hover:bg-amber-100"
              }`}
          >
            Freeze Pipeline
          </button>
        )}

        {/* Unfreeze */}
        {drive.status === "frozen" && (
          <button
            onClick={handleUnfreeze}
            className={`rounded-xl border px-4 py-2 text-xs font-semibold transition active:scale-95 cursor-pointer ${darkMode
                ? "border-emerald-500/30 text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20"
                : "border-emerald-300 text-emerald-700 bg-emerald-50 hover:bg-emerald-100"
              }`}
          >
            Unfreeze Pipeline
          </button>
        )}

        {/* Auto Shortlist */}
        {drive.currentStage === "shortlist" && (
          <button
            onClick={onOpenShortlist}
            className={`rounded-xl border px-4 py-2 text-xs font-semibold transition active:scale-95 cursor-pointer ${darkMode
                ? "border-purple-500/30 text-purple-400 bg-purple-500/10 hover:bg-purple-500/20"
                : "border-purple-300 text-purple-700 bg-purple-50 hover:bg-purple-100"
              }`}
          >
            Auto Shortlist
          </button>
        )}
      </div>
    </div>
  );
};

export default DriveActionBar;
