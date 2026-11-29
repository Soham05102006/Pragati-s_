import { useState, useEffect } from "react";
import { Link, useParams, useOutletContext } from "react-router-dom";

import ModuleList from "../components/ModuleList";
import AnalyticsPanel from "../components/AnalyticsPanel";
import MentorAssignModal from "../components/MentorAssignModal";
import ArchiveProgramModal from "../components/ArchiveProgramModal";
import ModuleFormModal from "../components/ModuleFormModal";
import ProgramEditModal from "../components/ProgramEditModal";
import ProgramStatusBadge from "../components/ProgramStatusBadge";

import useTrainingProgramDetail from "../hooks/useTrainingProgramDetail";
import { adminService } from "../services/adminService";

const TrainingProgramDetail = () => {
  const { id } = useParams();
  const outletContext = useOutletContext();
  const darkMode = Boolean(outletContext?.darkMode);

  const [mentors, setMentors] = useState([]);

  useEffect(() => {
    adminService.getMentors()
      .then((data) => setMentors(data || []))
      .catch(() => setMentors([]));
  }, []);

  const {
    program,
    setProgram,
    analytics,
    loading,
    error,
    refetch,
  } = useTrainingProgramDetail(id);

  const [openModule, setOpenModule] = useState(false);
  const [editingModule, setEditingModule] = useState(null);
  const [submittingModule, setSubmittingModule] = useState(false);
  const [openMentor, setOpenMentor] = useState(false);
  const [openArchive, setOpenArchive] = useState(false);
  const [openEdit, setOpenEdit] = useState(false);
  const [updatingProgram, setUpdatingProgram] = useState(false);

  const modules = program?.modules || [];

  /* =====================================
          Save Program
  ===================================== */
  const saveProgram = async (updatedProgram) => {
    try {
      setUpdatingProgram(true);
      const res = await adminService.updateTrainingProgram(
        updatedProgram.id,
        updatedProgram
      );
      const updated = res?.course || updatedProgram;
      setProgram((prev) => ({ ...prev, ...updated }));
      await refetch(true);
    } catch (err) {
      console.error("Failed to save program:", err);
    } finally {
      setUpdatingProgram(false);
    }
  };

  /* =====================================
          Edit Program
  ===================================== */
  const handleEditProgram = async (updatedProgram) => {
    await saveProgram(updatedProgram);
    setOpenEdit(false);
  };

  const handleToggleStatus = async () => {
    const isPublished = program?.status === "published" || program?.status === "active";
    const nextStatus = isPublished ? "draft" : "published";
    try {
      const res = await adminService.updateTrainingProgramStatus(program.id, nextStatus);
      const updated = res?.course || { status: nextStatus };
      setProgram((prev) => ({ ...prev, ...updated }));
      toast.success(
        nextStatus === "published"
          ? "Training program published"
          : "Training program unpublished"
      );
    } catch (err) {
      toast.error(err?.response?.data?.error || "Failed to update status");
    }
  };

  /* =====================================
          Add / Edit Module
  ===================================== */
  const handleSaveModule = async (moduleData) => {
    if (submittingModule) return;
    try {
      setSubmittingModule(true);
      if (editingModule) {
        const res = await adminService.updateModule(
          program.id,
          editingModule.id,
          {
            ...editingModule,
            ...moduleData,
          }
        );
        const updated = res?.module;
        if (updated) {
          setProgram((prev) => ({
            ...prev,
            modules: (prev.modules || []).map((m) =>
              m.id === updated.id ? { ...m, ...updated } : m
            ),
          }));
        }
      } else {
        const res = await adminService.addModule(
          program.id,
          moduleData
        );
        const created = res?.module;
        if (created) {
          setProgram((prev) => ({
            ...prev,
            modules: [...(prev.modules || []), created],
            modulesCount: (prev.modulesCount || 0) + 1,
          }));
        }
      }
      setEditingModule(null);
      setOpenModule(false);
      await refetch(true);
    } catch (err) {
      console.error("Failed to save module:", err);
    } finally {
      setSubmittingModule(false);
    }
  };

  /* =====================================
          Delete Module
  ===================================== */
  const handleDeleteModule = async (moduleId) => {
    try {
      await adminService.deleteModule(program.id, moduleId);
      setProgram((prev) => ({
        ...prev,
        modules: (prev.modules || []).filter((m) => m.id !== moduleId),
        modulesCount: Math.max(0, (prev.modulesCount || 1) - 1),
      }));
      await refetch(true);
    } catch (err) {
      console.error("Failed to delete module:", err);
    }
  };

  /* =====================================
          Loading State
  ===================================== */
  if (loading) {
    return (
      <div className={`min-h-[50vh] p-6 animate-pulse ${darkMode ? "text-gray-400" : "text-gray-600"}`}>
        <div className={`h-5 w-48 rounded mb-6 ${darkMode ? "bg-[#242424]" : "bg-gray-200"}`} />
        <div className={`rounded-2xl border p-8 ${darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-200"}`}>
          <div className="flex flex-col lg:flex-row justify-between gap-6">
            <div className="flex-1">
              <div className={`h-8 w-72 rounded mb-4 ${darkMode ? "bg-[#333333]" : "bg-gray-200"}`} />
              <div className={`h-5 w-48 rounded mb-6 ${darkMode ? "bg-[#333333]" : "bg-gray-200"}`} />
              <div className={`h-4 w-full rounded mb-2 ${darkMode ? "bg-[#333333]" : "bg-gray-200"}`} />
              <div className={`h-4 w-5/6 rounded mb-6 ${darkMode ? "bg-[#333333]" : "bg-gray-200"}`} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* =====================================
          Error State
  ===================================== */
  if (error) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className={`border rounded-xl p-8 ${darkMode ? "bg-red-950/40 border-red-800 text-red-300" : "bg-red-50 border-red-200 text-red-600"}`}>
          <h2 className="text-xl font-semibold">
            Failed to load Training Program
          </h2>
          <p className={`mt-3 ${darkMode ? "text-gray-300" : "text-gray-600"}`}>
            {error?.message || "Something went wrong."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={`space-y-8 ${darkMode ? "text-white" : "text-slate-900"}`}>
      {/* ===========================
            Back Button
      =========================== */}
      <Link
        to="/admin/training"
        className="inline-flex items-center text-orange-500 hover:text-orange-600 font-medium cursor-pointer"
      >
        ← Back to Training Management
      </Link>

      {/* ===========================
            Program Header
      =========================== */}
      <div className={`rounded-2xl border shadow-sm p-6 sm:p-8 ${darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"}`}>
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
          {/* Left */}
          <div className="flex-1">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className={`text-3xl font-bold ${darkMode ? "text-white" : "text-slate-900"}`}>
                {program?.title}
              </h1>
              <ProgramStatusBadge status={program?.status} />
            </div>

            <p className={`mt-2 ${darkMode ? "text-gray-400" : "text-slate-500"}`}>
              {program?.targetRole}
            </p>

            <p className={`mt-5 ${darkMode ? "text-gray-300" : "text-slate-600"}`}>
              {program?.description}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-8">
              <div>
                <p className={`text-xs uppercase ${darkMode ? "text-gray-400" : "text-slate-400"}`}>
                  Duration
                </p>
                <p className={`font-semibold mt-1 ${darkMode ? "text-white" : "text-slate-900"}`}>
                  {program?.durationWeeks} Weeks
                </p>
              </div>

              <div>
                <p className={`text-xs uppercase ${darkMode ? "text-gray-400" : "text-slate-400"}`}>
                  Mentor
                </p>
                <p className={`font-semibold mt-1 ${darkMode ? "text-white" : "text-slate-900"}`}>
                  {program?.mentor?.name || program?.mentorName || "Not Assigned"}
                </p>
              </div>

              <div>
                <p className={`text-xs uppercase ${darkMode ? "text-gray-400" : "text-slate-400"}`}>
                  Modules
                </p>
                <p className={`font-semibold mt-1 ${darkMode ? "text-white" : "text-slate-900"}`}>
                  {modules.length}
                </p>
              </div>
            </div>
          </div>

          {/* Right Action Buttons */}
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => setOpenMentor(true)}
              className="px-6 py-3 rounded-xl border border-orange-500 text-orange-500 hover:bg-orange-500/10 transition font-semibold cursor-pointer"
            >
              Assign Mentor
            </button>

            <button
              onClick={() => setOpenEdit(true)}
              className="bg-orange-500 hover:bg-orange-600 text-white px-6 py-3 rounded-xl shadow-sm transition font-semibold cursor-pointer"
            >
              Edit Program
            </button>

            <button
              onClick={handleToggleStatus}
              className={`px-6 py-3 rounded-xl border transition font-semibold cursor-pointer ${
                program?.status === "published" || program?.status === "active"
                  ? "border-amber-500 text-amber-500 hover:bg-amber-500/10"
                  : "border-emerald-500 text-emerald-500 hover:bg-emerald-500/10"
              }`}
            >
              {program?.status === "published" || program?.status === "active"
                ? "Unpublish"
                : "Publish"}
            </button>

            <button
              onClick={() => setOpenArchive(true)}
              className="bg-red-500 hover:bg-red-600 text-white px-6 py-3 rounded-xl shadow-sm transition font-semibold cursor-pointer"
            >
              Archive Program
            </button>
          </div>
        </div>
      </div>

      {/* ===========================
            Analytics
      =========================== */}
      <AnalyticsPanel analytics={analytics} darkMode={darkMode} />

      {/* ===========================
            Training Modules
      =========================== */}
      <div className={`rounded-2xl border shadow-sm p-6 ${darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-200"}`}>
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
          <div>
            <h2 className={`text-2xl font-bold ${darkMode ? "text-white" : "text-slate-900"}`}>
              Training Modules
            </h2>
            <p className={`mt-1 text-sm ${darkMode ? "text-gray-400" : "text-slate-500"}`}>
              Create and manage course modules.
            </p>
          </div>

          <button
            onClick={() => {
              setEditingModule(null);
              setOpenModule(true);
            }}
            className="bg-orange-500 hover:bg-orange-600 text-white px-6 py-3 rounded-xl font-semibold shadow-sm transition cursor-pointer"
          >
            + Add Module
          </button>
        </div>

        {modules.length === 0 ? (
          <div className={`border border-dashed rounded-2xl p-12 text-center ${darkMode ? "border-[#383838] bg-[#1E1E1E]" : "border-slate-300"}`}>
            <div className="text-6xl mb-4">
              📚
            </div>
            <h3 className={`text-2xl font-semibold ${darkMode ? "text-white" : "text-slate-900"}`}>
              No Modules Added
            </h3>
            <p className={`mt-3 ${darkMode ? "text-gray-400" : "text-slate-500"}`}>
              Start building your course by creating the first module.
            </p>
            <button
              onClick={() => {
                setEditingModule(null);
                setOpenModule(true);
              }}
              className="mt-6 bg-orange-500 hover:bg-orange-600 text-white px-6 py-3 rounded-xl font-semibold shadow-sm transition cursor-pointer"
            >
              + Add Module
            </button>
          </div>
        ) : (
          <ModuleList
            modules={modules}
            darkMode={darkMode}
            onAdd={() => {
              setEditingModule(null);
              setOpenModule(true);
            }}
            onEdit={(module) => {
              setEditingModule(module);
              setOpenModule(true);
            }}
            onDelete={handleDeleteModule}
          />
        )}
      </div>

      {/* ===========================
            Module Form Modal (Add / Edit)
      =========================== */}
      <ModuleFormModal
        isOpen={openModule}
        moduleData={editingModule}
        loading={submittingModule}
        darkMode={darkMode}
        onClose={() => {
          setOpenModule(false);
          setEditingModule(null);
        }}
        onSubmit={handleSaveModule}
      />

      {/* ===========================
            Assign Mentor Modal
      =========================== */}
      <MentorAssignModal
        isOpen={openMentor}
        mentors={mentors}
        onClose={() => {
          setOpenMentor(false);
        }}
        onAssign={async (mentorId) => {
          try {
            await adminService.assignMentor(program.id, mentorId);
            await refetch(true);
            setOpenMentor(false);
          } catch (err) {
            console.error("Failed to assign mentor:", err);
          }
        }}
      />

      {/* ===========================
            Edit Program Modal
      =========================== */}
      <ProgramEditModal
        isOpen={openEdit}
        programData={program}
        mentors={mentors}
        loading={updatingProgram}
        onClose={() => {
          setOpenEdit(false);
        }}
        onSubmit={handleEditProgram}
      />

      {/* ===========================
            Archive Program Modal
      =========================== */}
      <ArchiveProgramModal
        isOpen={openArchive}
        onClose={() => {
          setOpenArchive(false);
        }}
        onConfirm={async () => {
          try {
            await adminService.archiveTrainingProgram(program.id);
            setProgram((prev) => ({ ...prev, status: "archived" }));
            await refetch(true);
            setOpenArchive(false);
          } catch (err) {
            console.error("Archive failed:", err);
          }
        }}
      />
    </div>
  );
};

export default TrainingProgramDetail;
