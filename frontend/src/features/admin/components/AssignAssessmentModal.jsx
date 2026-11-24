import { useState, useEffect, useCallback } from "react";
import { useNavigate, useParams, useOutletContext } from "react-router-dom";
import { toast } from "react-hot-toast";
import * as adminService from "../services/adminService";

function AssignAssessment() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { darkMode } = useOutletContext() || {};

  const [drives, setDrives] = useState([]);
  const [selectedDrive, setSelectedDrive] = useState("");
  const [loading, setLoading] = useState(false);

  const loadDrives = useCallback(async () => {
    try {
      const response = await adminService.getDrives();
      setDrives(response || []);
    } catch (error) {
      toast.error("Failed to load drives");
    }
  }, []);

  useEffect(() => {
    loadDrives();
  }, [loadDrives]);

  const handleAssign = async (e) => {
    e.preventDefault();

    if (!selectedDrive) {
      toast.error(
        "Please select a drive"
      );
      return;
    }

    try {
      setLoading(true);

      await adminService.assignAssessment(
        id,
        {
          driveId: selectedDrive,
        }
      );

      toast.success(
        "Assessment assigned successfully"
      );

      navigate(
        `/admin/assessments/${id}`
      );
    } catch (error) {
      toast.error(
        error?.message ||
        "Failed to assign assessment"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl p-4 md:p-6">
      <div
        className={`rounded-2xl border p-6 shadow-sm ${darkMode ? "bg-[#242424] border-[#383838] text-white" : "bg-white border-gray-200 text-gray-900"
          }`}
      >
        <h1 className="mb-2 text-xl font-bold md:text-2xl">
          Assign Assessment to Drive
        </h1>
        <p className="text-xs text-gray-400 mb-6">
          Link this assessment to an active recruitment drive to evaluate participating student batches.
        </p>

        <form onSubmit={handleAssign} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-gray-400">
              Recruitment Drive
            </label>

            <select
              value={selectedDrive}
              onChange={(e) => setSelectedDrive(e.target.value)}
              className={`w-full rounded-xl border p-3 text-xs outline-none transition cursor-pointer ${darkMode
                  ? "bg-[#1E1E1E] border-[#383838] text-white focus:border-orange-500"
                  : "bg-white border-gray-200 text-gray-800 focus:border-orange-500"
                }`}
            >
              <option value="">Select a recruitment drive...</option>
              {drives.map((drive) => (
                <option key={drive.id} value={drive.id}>
                  {drive.title} {drive.company?.name ? `(${drive.company.name})` : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end pt-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${darkMode
                  ? "border-[#383838] text-gray-300 hover:bg-[#2A2A2A]"
                  : "border-gray-200 text-gray-700 hover:bg-gray-100"
                }`}
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading}
              className="bg-orange-500 hover:bg-orange-600 text-white px-5 py-2 rounded-xl text-xs font-semibold transition active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-xs"
            >
              {loading ? "Assigning Drive..." : "Assign Assessment"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AssignAssessment;