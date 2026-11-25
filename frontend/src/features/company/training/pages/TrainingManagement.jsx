import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import {
  X, Loader2, Award, Calendar, BookOpen, User, Users, AlertCircle, Edit, Star, Clock,
  Eye, Pencil, Trash2, CheckCircle2
} from 'lucide-react';
import { TrainingHeader } from '../components/TrainingHeader';
import { TrainingAnalyticsCards } from '../components/TrainingAnalyticsCards';
import { TrainingFilters } from '../components/TrainingFilters';
import { TrainingTable } from '../components/TrainingTable';
import { TrainingStatusBadge } from '../components/TrainingStatusBadge';
import api from '../../../../services/api';
import "../../styles/companyDashboard.css";


const toTitleCase = (str) => {
  if (!str) return 'Active';
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
};

const normalize = (p) => {
  const mentorName = p.mentor && typeof p.mentor === 'object' ? p.mentor.name : (typeof p.mentor === 'string' ? p.mentor : '');
  return {
    id:             p.trainingId,
    program:        p.title,
    mentor:         mentorName || '—',
    mentorInitials: mentorName
                      ? mentorName.split(' ').slice(0, 2).map(w => w[0]?.toUpperCase() ?? '').join('')
                      : '—',
    students:       p.candidatesEnrolled ?? p.studentCount ?? 0,
    completion:     p.completionPercentage != null ? `${p.completionPercentage}%` : '—',
    attendance:     p.attendancePercentage  != null ? `${p.attendancePercentage}%`  : '—',
    status:         p.status ? toTitleCase(p.status) : 'Active',
  };
};

/* ─── Mobile Card List (sirf phone view me dikhega) ──────────────────────── */
const TrainingMobileCards = ({ programs, onMenuClick }) => {
  if (!programs || programs.length === 0) {
    return (
      <div className="rounded-2xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-[#1e293b] p-8 text-center text-sm text-gray-500 dark:text-slate-400">
        No training programs found
      </div>
    );
  }

  const actionBtn =
    'inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition';

  return (
    <div className="space-y-3">
      {programs.map((p) => (
        <div
          key={p.id}
          className="rounded-2xl border border-gray-200 dark:border-slate-700 border-t-4 border-t-indigo-500 bg-white dark:bg-[#162033] p-4 shadow-sm"
        >
          {/* Title + status */}
          <div className="flex items-start justify-between gap-3">
            <p className="min-w-0 text-[15px] font-semibold text-gray-900 dark:text-slate-100 break-words">
              {p.program}
            </p>
            <div className="shrink-0">
              <TrainingStatusBadge status={p.status} />
            </div>
          </div>

          {/* Mentor */}
          <div className="mt-3 flex items-center gap-3">
            <div className="w-9 h-9 shrink-0 rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 text-white flex items-center justify-center text-xs font-bold">
              {p.mentorInitials}
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-slate-500">
                Mentor
              </p>
              <p className="text-sm font-medium text-gray-800 dark:text-slate-200 break-words">
                {p.mentor}
              </p>
            </div>
          </div>

          {/* Stats */}
          <div className="mt-4 grid grid-cols-3 gap-3 border-t border-gray-100 dark:border-slate-700/70 pt-3">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-slate-500">
                Students
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-gray-800 dark:text-slate-200">
                <Users size={14} className="shrink-0 text-gray-400" />
                {p.students}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-slate-500">
                Completion
              </p>
              <p className="mt-0.5 text-sm font-semibold text-indigo-600 dark:text-indigo-300">
                {p.completion}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-slate-500">
                Attendance
              </p>
              <p className="mt-0.5 text-sm font-semibold text-violet-600 dark:text-violet-300">
                {p.attendance}
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onMenuClick(p, 'view')}
              className={`${actionBtn} bg-indigo-600 hover:bg-indigo-700 text-white`}
            >
              <Eye size={14} /> View
            </button>
            <button
              type="button"
              onClick={() => onMenuClick(p, 'edit')}
              className={`${actionBtn} border border-gray-200 dark:border-slate-600 text-gray-700 dark:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-700`}
            >
              <Pencil size={14} /> Edit
            </button>
            <button
              type="button"
              onClick={() => onMenuClick(p, 'manage')}
              className={`${actionBtn} border border-gray-200 dark:border-slate-600 text-gray-700 dark:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-700`}
            >
              <Users size={14} /> Students
            </button>
            <button
              type="button"
              onClick={() => onMenuClick(p, 'complete')}
              className={`${actionBtn} border border-emerald-500/40 text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/10`}
            >
              <CheckCircle2 size={14} /> Complete
            </button>
            <button
              type="button"
              onClick={() => onMenuClick(p, 'delete')}
              className={`${actionBtn} col-span-2 border border-red-500/40 text-red-600 dark:text-red-400 hover:bg-red-500/10`}
            >
              <Trash2 size={14} /> Delete
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};

export const TrainingManagement = () => {
  const [trainingData, setTrainingData] = useState([]);
  const [stats, setStats]               = useState(null);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState(null);
  const [filters, setFilters]           = useState({ search: '', mentor: '', status: '' });

  const [activeModal, setActiveModal]         = useState(null);
  const [selectedProgram, setSelectedProgram] = useState(null);

  //PRD: GET /api/v1/company/training & /api/v1/company/training/stats
  useEffect(() => {
    const fetchTraining = async () => {
      try {
        setLoading(true);
        setError(null);
        const [res, statsRes] = await Promise.all([
          api.get('/v1/company/training'),
          api.get('/v1/company/training/stats').catch(() => ({ data: { data: null } }))
        ]);
        setTrainingData(res.data.data.map(normalize));
        if (statsRes.data?.data) {
          setStats(statsRes.data.data);
        }
      } catch {
        setError('Failed to load training programs. Please try again.');
        toast.error('Failed to load training programs');
      } finally {
        setLoading(false);
      }
    };
    fetchTraining();
  }, []);

  const updateFilter = (key, value) => setFilters(prev => ({ ...prev, [key]: value }));

  const getUniqueValues = (key) => {
    const values = trainingData.map(p => p[key]);
    return [...new Set(values)].filter(Boolean);
  };

  const filteredPrograms = trainingData.filter(program => {
    const matchSearch = program.program.toLowerCase().includes(filters.search.toLowerCase());
    const matchMentor = !filters.mentor || program.mentor === filters.mentor;
    const matchStatus = !filters.status || program.status === filters.status;
    return matchSearch && matchMentor && matchStatus;
  });

  const handleMenuClick = async (program, action) => {
    setSelectedProgram(program);
    if (action === 'view') {
      setActiveModal('view');
    } else if (action === 'edit') {
      setActiveModal('edit');
    } else if (action === 'manage') {
      setActiveModal('manage');
    } else if (action === 'complete') {
      if (program.status === 'Completed') {
        toast('Program is already marked as completed', { icon: 'ℹ️' });
        return;
      }
      try {
        await api.put(`/v1/company/training/${program.id}`, { status: 'COMPLETED' });
        setTrainingData(prev =>
          prev.map(p => p.id === program.id ? { ...p, status: 'Completed' } : p)
        );
        toast.success('Program marked as completed');
      } catch (err) {
        console.error(err);
        toast.error('Failed to mark program as completed');
      }
    } else if (action === 'delete') {
      setActiveModal('delete');
    }
  };

  const closeModal = () => {
    setActiveModal(null);
    setSelectedProgram(null);
  };

  const handleSaveEdit = async (updatedFields) => {
    try {
      await api.put(`/v1/company/training/${selectedProgram.id}`, updatedFields);
      setTrainingData(prev =>
        prev.map(p => p.id === selectedProgram.id ? { ...p, ...updatedFields } : p)
      );
      toast.success('Training program updated successfully');
      closeModal();
    } catch (err) {
      console.error(err);
      toast.error('Failed to update training program');
    }
  };

  const handleDelete = async () => {
    try {
      await api.delete(`/v1/company/training/${selectedProgram.id}`);
      setTrainingData(prev => prev.filter(p => p.id !== selectedProgram.id));
      toast.success('Training program deleted');
      closeModal();
    } catch (err) {
      console.error(err);
      toast.error('Failed to delete training program');
    }
  };

  const handleUpdateStudents = (newStudentList) => {
    setTrainingData(prev =>
      prev.map(p => p.id === selectedProgram.id
        ? { ...p, students: newStudentList.length }
        : p
      )
    );
    setSelectedProgram(prev => ({ ...prev, students: newStudentList.length }));
  };

  const handleMentorAssigned = (programId, mentorName) => {
    setTrainingData(prev =>
      prev.map(p => p.id === programId
        ? {
            ...p,
            mentor: mentorName,
            mentorInitials: mentorName !== '—'
              ? mentorName.split(' ').slice(0, 2).map(w => w[0]?.toUpperCase() ?? '').join('')
              : '—'
          }
        : p
      )
    );
  };

  //Loading state
  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-3 text-indigo-400">
          <Loader2 className="w-8 h-8 animate-spin" />
          <p className="text-sm text-gray-500 dark:text-slate-400">Loading training programs...</p>
        </div>
      </div>
    );
  }

  //Error state
  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <p className="text-red-500 font-medium mb-3">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700 transition"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  // Hero stats (existing data se)
  const totalPrograms = trainingData.length;
  const activePrograms = trainingData.filter(p => p.status === 'Active').length;
  const totalStudents = trainingData.reduce((sum, p) => sum + (Number(p.students) || 0), 0);

  return (
    <div className="flex-1 overflow-auto">
      <div>
        <TrainingHeader
          totalPrograms={totalPrograms}
          activePrograms={activePrograms}
          totalStudents={totalStudents}
        />
        <TrainingAnalyticsCards stats={stats} />
        <TrainingFilters
          filters={filters}
          updateFilter={updateFilter}
          getUniqueValues={getUniqueValues}
        />

        {/* Desktop / Tablet: Table */}
        <div className="hidden md:block">
          <TrainingTable
            programs={filteredPrograms}
            onMenuClick={handleMenuClick}
          />
        </div>

        {/* Phone: Cards */}
        <div className="block md:hidden">
          <TrainingMobileCards
            programs={filteredPrograms}
            onMenuClick={handleMenuClick}
          />
        </div>
      </div>

      {activeModal === 'view' && selectedProgram && (
        <ViewProgramModal program={selectedProgram} onClose={closeModal} onMentorAssigned={handleMentorAssigned} />
      )}
      {activeModal === 'edit' && selectedProgram && (
        <EditProgramModal
          program={selectedProgram}
          onClose={closeModal}
          onSave={handleSaveEdit}
        />
      )}
      {activeModal === 'manage' && selectedProgram && (
        <ManageStudentsModal
          program={selectedProgram}
          onClose={closeModal}
          onUpdate={handleUpdateStudents}
        />
      )}
      {activeModal === 'delete' && selectedProgram && (
        <DeleteConfirmModal
          program={selectedProgram}
          onClose={closeModal}
          onDelete={handleDelete}
        />
      )}
    </div>
  );
};

/* ─── Shared styles ───────────────────────────────────────────────────────── */
const labelCls = 'block text-sm font-semibold text-gray-700 dark:text-slate-200 mb-2';
const inputBase =
  'w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none text-sm text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-slate-500';
const inputOk = 'border-gray-200 dark:border-slate-600 bg-white dark:bg-slate-800';
const inputErr = 'border-red-400 bg-red-50 dark:bg-red-950/30';
const btnCancel =
  'px-5 py-2.5 border border-gray-200 dark:border-slate-600 text-gray-700 dark:text-slate-200 text-sm font-medium rounded-xl hover:bg-gray-100 dark:hover:bg-slate-700 transition';
const btnPrimary =
  'px-5 py-2.5 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700 transition';

/* ─── Shared modal shell ────────────────────────────────────────────────────
   FIX: `wide` modals ab `responsive-modal-panel` class use nahi karte, kyunki
   companyDashboard.css me us class ka max-width modal ko ~650px tak daba raha tha.
   Width ab inline style se control hoti hai (CSS override nahi kar sakta).      */
const ModalShell = ({ title, subtitle, onClose, children, footer, maxWidth = 'max-w-2xl', darkTheme = false, wide = false }) => (
  <div className="responsive-modal-overlay fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4">
    <div
      style={wide ? { width: '100%', maxWidth: '560px' } : undefined}
      className={`${wide ? '' : 'responsive-modal-panel'} relative flex w-full ${wide ? '' : maxWidth} max-h-[80vh] flex-col overflow-hidden rounded-3xl border shadow-2xl ${
        darkTheme
          ? 'bg-[#0f172a] text-slate-100 border-[#263244]'
          : 'bg-white dark:bg-[#1e293b] text-gray-900 dark:text-slate-100 border-gray-200 dark:border-slate-700'
      }`}
    >
      {/* Gradient header */}
      <div className="flex shrink-0 items-start justify-between bg-gradient-to-r from-indigo-600 via-[#6d5df0] to-violet-600 px-5 py-4 sm:px-6 sm:py-4 dark:from-[#1e1b4b] dark:via-[#2e2a7a] dark:to-[#3b1d6e]">
        <div className="min-w-0">
          <h3 className="text-lg sm:text-xl font-extrabold text-white">{title}</h3>
          {subtitle && <p className="text-sm mt-1 text-white/80">{subtitle}</p>}
        </div>
        <button
          onClick={onClose}
          className="ml-3 mt-1 shrink-0 text-white/80 hover:text-white transition"
          aria-label="Close"
        >
          <X size={20} />
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5">{children}</div>

      {footer && (
        <div
          className={`shrink-0 flex justify-end gap-3 border-t px-5 py-4 sm:px-8 sm:py-5 ${wide ? '' : 'responsive-modal-footer'} ${
            darkTheme
              ? 'bg-[#111827] border-[#263244]'
              : 'bg-indigo-50/60 dark:bg-slate-800/60 border-gray-100 dark:border-slate-700'
          }`}
        >
          {footer}
        </div>
      )}
    </div>
  </div>
);

/* ─── View Program Modal ─────────────────────────────────────────────────────
   PRD: GET /api/v1/company/training/:id                                         */
const ViewProgramModal = ({ program, onClose, onMentorAssigned }) => {
  const [detail, setDetail] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [mentorsList, setMentorsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [assigning, setAssigning] = useState(false);
  const [selectedMentorId, setSelectedMentorId] = useState("");
  const [showMentorDropdown, setShowMentorDropdown] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [detailRes, analyticsRes, mentorsRes] = await Promise.all([
          api.get(`/v1/company/training/${program.id}`),
          api.get(`/v1/company/training/${program.id}/progress`),
          api.get("/v1/company/training/mentors").catch(() => ({ data: { data: [] } }))
        ]);
        setDetail(detailRes.data.data);
        setAnalytics(analyticsRes.data.data);
        setMentorsList(mentorsRes.data?.data || []);
        if (detailRes.data.data?.mentor?.mentorId) {
          setSelectedMentorId(detailRes.data.data.mentor.mentorId);
        }
      } catch (err) {
        console.error(err);
        toast.error("Failed to load training details");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [program.id]);

  const handleAssignMentor = async () => {
    if (!selectedMentorId) {
      toast.error("Please select a mentor first");
      return;
    }
    try {
      setAssigning(true);
      await api.patch(`/v1/company/training/${program.id}/assign-mentor`, {
        mentorId: selectedMentorId
      });
      const selectedMentor = mentorsList.find(m => String(m.mentorId) === String(selectedMentorId));
      const mentorName = selectedMentor ? selectedMentor.name : "—";

      setDetail(prev => ({
        ...prev,
        mentor: selectedMentor
          ? { mentorId: selectedMentor.mentorId, name: selectedMentor.name, email: selectedMentor.email }
          : null
      }));

      onMentorAssigned(program.id, mentorName);
      toast.success("Mentor assigned successfully");
      setShowMentorDropdown(false);
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || "Failed to assign mentor");
    } finally {
      setAssigning(false);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric"
    });
  };

  // ── Derived values (safe numbers) ──
  const completionPct = Number(analytics?.completionPercentage) || 0;
  const attendancePct = Number(analytics?.attendanceRate) || 0;
  const doneCount     = analytics?.assignmentSubmissions?.completed ?? 0;
  const pendingCount  = analytics?.assignmentSubmissions?.pending ?? 0;
  const totalSubs     = doneCount + pendingCount;

  // Engagement score: agar 5 se bada hai (e.g. 8.6) to out of 10 maan ke 5 stars me convert karo
  const engagementRaw   = Number(analytics?.engagementScore) || 0;
  const engagementMax   = engagementRaw > 5 ? 10 : 5;
  const engagementStars = (engagementRaw / engagementMax) * 5;

  const labelCls11 = "text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5";

  return (
    <ModalShell
      title="Program Coordination Dashboard"
      subtitle={`${detail?.title ?? program.program} · Training Analytics & Mentor Sync`}
      onClose={onClose}
      darkTheme
      wide
      footer={
        <button onClick={onClose} className="px-6 py-2.5 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-500 transition">
          Close
        </button>
      }
    >
      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="w-10 h-10 animate-spin text-indigo-400" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 items-start">
          {/* Left Column: Basic Details & Mentor Assignment */}
          <div className="space-y-4 min-w-0">
            <div className="bg-[#162033] p-4 rounded-2xl border border-[#263244] border-t-4 border-t-indigo-500 space-y-3">
              <h4 className="text-sm font-bold text-slate-100 uppercase tracking-wider mb-2 flex items-center gap-2 whitespace-nowrap">
                <BookOpen size={16} className="text-indigo-400 shrink-0" />
                Program Information
              </h4>

              <div>
                <p className={labelCls11}>Program Title</p>
                <p className="text-slate-100 font-semibold text-[15px]">{detail?.title ?? program.program}</p>
              </div>

              {detail?.description && (
                <div>
                  <p className={labelCls11}>Description</p>
                  <p className="text-slate-300 text-sm leading-relaxed">{detail.description}</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className={labelCls11}>Duration</p>
                  <p className="text-slate-200 font-medium text-sm flex items-center gap-1.5 whitespace-nowrap">
                    <Clock size={14} className="text-slate-400 shrink-0" />
                    {detail?.duration ? `${detail.duration} weeks` : "—"}
                  </p>
                </div>
                <div>
                  <p className={labelCls11}>Status</p>
                  <div className="mt-1">
                    <TrainingStatusBadge status={detail?.status ?? program.status} dark />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className={labelCls11}>Start Date</p>
                  <p className="text-slate-200 font-medium text-sm flex items-center gap-1.5 whitespace-nowrap">
                    <Calendar size={14} className="text-slate-400 shrink-0" />
                    {formatDate(detail?.startDate)}
                  </p>
                </div>
                <div>
                  <p className={labelCls11}>End Date</p>
                  <p className="text-slate-200 font-medium text-sm flex items-center gap-1.5 whitespace-nowrap">
                    <Calendar size={14} className="text-slate-400 shrink-0" />
                    {formatDate(detail?.endDate)}
                  </p>
                </div>
              </div>
            </div>

            {/* Mentor Coordination Section */}
            <div className="bg-[#162033] p-4 rounded-2xl border border-[#263244] border-t-4 border-t-violet-500 space-y-4">
              <div className="flex justify-between items-center gap-3">
                <h4 className="text-sm font-bold text-slate-100 uppercase tracking-wider flex items-center gap-2 whitespace-nowrap">
                  <User size={16} className="text-violet-400 shrink-0" />
                  Mentor Alignment
                </h4>
                {!showMentorDropdown && (
                  <button
                    onClick={() => setShowMentorDropdown(true)}
                    className="shrink-0 whitespace-nowrap text-xs text-indigo-300 hover:text-indigo-200 font-bold flex items-center gap-1 hover:underline cursor-pointer"
                  >
                    <Edit size={12} />
                    Change Mentor
                  </button>
                )}
              </div>

              {showMentorDropdown ? (
                <div className="space-y-3 bg-[#111827] p-4 rounded-xl border border-[#334155]">
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Select Active Mentor</label>
                    <select
                      value={selectedMentorId}
                      onChange={(e) => setSelectedMentorId(e.target.value)}
                      className="w-full px-3 py-2 border border-[#334155] rounded-xl text-sm bg-[#0f172a] text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    >
                      <option value="">-- Choose Mentor --</option>
                      {mentorsList.map((m) => (
                        <option key={m.mentorId} value={m.mentorId}>
                          {m.name} ({m.email})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      onClick={() => setShowMentorDropdown(false)}
                      className="px-3.5 py-1.5 border border-[#334155] text-slate-300 text-xs font-medium rounded-lg hover:bg-slate-700 transition"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleAssignMentor}
                      disabled={assigning}
                      className="px-3.5 py-1.5 bg-indigo-600 text-white text-xs font-medium rounded-lg hover:bg-indigo-700 transition flex items-center gap-1 disabled:opacity-60"
                    >
                      {assigning && <Loader2 size={12} className="animate-spin" />}
                      Save Assignment
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 shrink-0 rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 text-white flex items-center justify-center font-bold text-sm">
                    {detail?.mentor?.name
                      ? detail.mentor.name.split(" ").slice(0, 2).map(w => w[0]?.toUpperCase()).join("")
                      : "—"}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-100">{detail?.mentor?.name ?? "No mentor assigned yet"}</p>
                    {detail?.mentor?.email && (
                      <p className="text-xs text-slate-400 break-all">{detail.mentor.email}</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Performance Analytics & Progress */}
          <div className="space-y-4 min-w-0">
            <div className="bg-[#162033] p-4 rounded-2xl border border-[#263244] border-t-4 border-t-cyan-500 space-y-5">
              <h4 className="text-sm font-bold text-slate-100 uppercase tracking-wider flex items-center gap-2 whitespace-nowrap">
                <Users size={16} className="text-cyan-400 shrink-0" />
                Candidate Analytics
              </h4>

              {/* Completion Progress */}
              <div className="space-y-2">
                <div className="flex justify-between items-center gap-3 text-xs font-semibold">
                  <span className="text-slate-400 uppercase tracking-wider">Completion Rate</span>
                  <span className="text-indigo-300 font-bold">{completionPct}%</span>
                </div>
                <div className="w-full bg-slate-700 rounded-full h-2">
                  <div
                    className="bg-indigo-500 h-2 rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(completionPct, 100)}%` }}
                  ></div>
                </div>
              </div>

              {/* Attendance Progress */}
              <div className="space-y-2">
                <div className="flex justify-between items-center gap-3 text-xs font-semibold">
                  <span className="text-slate-400 uppercase tracking-wider">Attendance Rate</span>
                  <span className="text-violet-300 font-bold">{attendancePct}%</span>
                </div>
                <div className="w-full bg-slate-700 rounded-full h-2">
                  <div
                    className="bg-violet-500 h-2 rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(attendancePct, 100)}%` }}
                  ></div>
                </div>
              </div>

              {/* Assignment Submissions */}
              <div className="space-y-2">
                <div className="flex justify-between items-center gap-3 text-xs font-semibold">
                  <span className="text-slate-400 uppercase tracking-wider">Assignment Submissions</span>
                  <span className="text-cyan-300 font-bold whitespace-nowrap">
                    {doneCount} Completed
                  </span>
                </div>
                <div className="flex h-2 w-full bg-slate-700 rounded-full overflow-hidden">
                  {totalSubs > 0 ? (
                    <>
                      <div className="bg-cyan-500 h-full" style={{ width: `${(doneCount / totalSubs) * 100}%` }}></div>
                      <div className="bg-amber-400 h-full" style={{ width: `${(pendingCount / totalSubs) * 100}%` }}></div>
                    </>
                  ) : (
                    <div className="bg-slate-600 w-full h-full"></div>
                  )}
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-400 font-medium">
                  <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-cyan-500 inline-block"></span>Completed ({doneCount})</span>
                  <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-amber-400 inline-block"></span>Pending ({pendingCount})</span>
                </div>
              </div>

              {/* Engagement & Performance Ratings */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="p-3 bg-[#111827] rounded-xl border border-[#263244] space-y-2 min-w-0">
                  <span className="block text-[10px] text-slate-400 uppercase font-bold tracking-wider">Engagement Rating</span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-bold text-slate-100 leading-none">{engagementRaw ? engagementRaw : "0.0"}</span>
                    <span className="text-xs text-slate-500 font-medium">/ {engagementMax}</span>
                  </div>
                  <div className="flex gap-0.5 text-amber-400">
                    {Array.from({ length: 5 }, (_, i) => (
                      <Star
                        key={i}
                        size={14}
                        fill={i < Math.round(engagementStars) ? "currentColor" : "none"}
                        stroke="currentColor"
                      />
                    ))}
                  </div>
                </div>

                <div className="p-3 bg-[#111827] rounded-xl border border-[#263244] space-y-2 min-w-0">
                  <span className="block text-[10px] text-slate-400 uppercase font-bold tracking-wider">Performance (Avg)</span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-bold text-slate-100 leading-none">{analytics?.performanceMetrics?.average ?? 0}</span>
                    <span className="text-xs text-slate-500 font-medium">/ 100</span>
                  </div>
                  <div className="flex gap-4 text-[10px] font-bold uppercase tracking-wide">
                    <span className="text-slate-400">
                      High <span className="text-green-500 text-xs ml-0.5">{analytics?.performanceMetrics?.highest ?? 0}</span>
                    </span>
                    <span className="text-slate-400">
                      Low <span className="text-red-500 text-xs ml-0.5">{analytics?.performanceMetrics?.lowest ?? 0}</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Readiness Evaluation indicator */}
              {completionPct >= 75 ? (
                <div className="p-3 bg-emerald-500/10 text-emerald-200 rounded-xl flex items-start gap-3 border border-emerald-500/25">
                  <Award className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">High Hiring Readiness</p>
                    <p className="text-xs text-emerald-300">Students have achieved a readiness evaluation score &gt; 75%.</p>
                  </div>
                </div>
              ) : (
                <div className="p-3 bg-amber-500/10 text-amber-200 rounded-xl flex items-start gap-3 border border-amber-500/25">
                  <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">Training In Progress</p>
                    <p className="text-xs text-amber-300">Completion score is {completionPct}%. Target is 75% before final interviews.</p>
                  </div>
                </div>
              )}

              {/* Mentor feedback */}
              <div className="p-3 bg-[#111827] border border-dashed border-[#334155] rounded-xl space-y-1.5">
                <span className="block text-[10px] text-slate-400 uppercase font-bold tracking-wider">Latest Mentor Feedback</span>
                <p className="text-sm text-slate-300 italic">
                  {analytics?.mentorFeedback ? `"${analytics.mentorFeedback}"` : "No qualitative feedback submitted by mentor yet."}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </ModalShell>
  );
};

/* ─── Edit Program Modal (local state only) ──────────────────────────────── */
const STATUSES = ['Active', 'Completed'];

const EditProgramModal = ({ program, onClose, onSave }) => {
  const [form, setForm] = useState({
    program:    program.program,
    mentor:     program.mentor,
    students:   program.students,
    completion: parseInt(program.completion) || 0,
    attendance: parseInt(program.attendance) || 0,
    status:     program.status,
  });
  const [errors, setErrors] = useState({});

  const handleChange = (field, value) => {
    setForm(prev => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: '' }));
  };

  const validate = () => {
    const errs = {};
    if (!form.program.trim()) errs.program = 'Program name is required';
    if (!form.mentor.trim())  errs.mentor  = 'Mentor is required';
    return errs;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }
    const mentorInitials = form.mentor
      .split(' ').slice(0, 2)
      .map(w => w[0]?.toUpperCase() || '').join('');
    onSave({
      program:        form.program.trim(),
      mentor:         form.mentor.trim(),
      mentorInitials,
      students:       Number(form.students) || 0,
      completion:     `${form.completion}%`,
      attendance:     `${form.attendance}%`,
      status:         form.status,
    });
  };

  return (
    <ModalShell
      title="Edit Program"
      subtitle="Update training program details"
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={btnCancel}>
            Cancel
          </button>
          <button form="edit-program-form" type="submit" className={btnPrimary}>
            Save Changes
          </button>
        </>
      }
    >
      <form id="edit-program-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={labelCls}>Program Name <span className="text-red-500">*</span></label>
          <input type="text" value={form.program} onChange={e => handleChange('program', e.target.value)}
            className={`${inputBase} ${errors.program ? inputErr : inputOk}`} />
          {errors.program && <p className="text-red-500 text-xs mt-1">{errors.program}</p>}
        </div>
        <div>
          <label className={labelCls}>Mentor <span className="text-red-500">*</span></label>
          <input type="text" value={form.mentor} onChange={e => handleChange('mentor', e.target.value)}
            className={`${inputBase} ${errors.mentor ? inputErr : inputOk}`} />
          {errors.mentor && <p className="text-red-500 text-xs mt-1">{errors.mentor}</p>}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className={labelCls}>Students</label>
            <input type="number" min="0" value={form.students} onChange={e => handleChange('students', e.target.value)}
              className={`${inputBase} ${inputOk}`} />
          </div>
          <div>
            <label className={labelCls}>Completion %</label>
            <input type="number" min="0" max="100" value={form.completion} onChange={e => handleChange('completion', e.target.value)}
              className={`${inputBase} ${inputOk}`} />
          </div>
          <div>
            <label className={labelCls}>Attendance %</label>
            <input type="number" min="0" max="100" value={form.attendance} onChange={e => handleChange('attendance', e.target.value)}
              className={`${inputBase} ${inputOk}`} />
          </div>
        </div>
        <div>
          <label className={labelCls}>Status</label>
          <select value={form.status} onChange={e => handleChange('status', e.target.value)}
            className={`${inputBase} ${inputOk}`}>
            {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </form>
    </ModalShell>
  );
};

/* ─── Manage Students Modal (Connected to backend API) ───────────────────── */
const ManageStudentsModal = ({ program, onClose, onUpdate }) => {
  const [students, setStudents] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(true);
  const [newName, setNewName]   = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const fetchCandidates = async () => {
      try {
        setLoadingStudents(true);
        const res = await api.get(`/v1/company/training/${program.id}/candidates`);
        setStudents(res.data.data || []);
      } catch (err) {
        console.error("Error fetching candidates:", err);
      } finally {
        setLoadingStudents(false);
      }
    };
    fetchCandidates();
  }, [program.id]);

  const addStudent = async () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    try {
      setSubmitting(true);
      const res = await api.post(`/v1/company/training/${program.id}/candidates`, { name: trimmed });
      const added = res.data.data;
      const updated = [...students, added];
      setStudents(updated);
      onUpdate(updated);
      setNewName('');
      toast.success('Candidate enrolled');
    } catch (err) {
      console.error(err);
      toast.error('Failed to add candidate');
    } finally {
      setSubmitting(false);
    }
  };

  const removeStudent = async (id) => {
    try {
      await api.delete(`/v1/company/training/${program.id}/candidates/${id}`);
      const updated = students.filter(s => s.id !== id);
      setStudents(updated);
      onUpdate(updated);
      toast.success('Candidate removed');
    } catch (err) {
      console.error(err);
      toast.error('Failed to remove candidate');
    }
  };

  return (
    <ModalShell
      title="Manage Students"
      subtitle={`${program.program} · ${students.length} students`}
      onClose={onClose}
      footer={
        <button onClick={onClose} className={btnPrimary}>Done</button>
      }
    >
      <div className="flex gap-3 mb-5">
        <input type="text" value={newName} onChange={e => setNewName(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && !submitting && addStudent()}
          placeholder="Enter student name..."
          disabled={submitting}
          className={`flex-1 ${inputBase} ${inputOk} !py-2.5`} />
        <button onClick={addStudent} disabled={submitting} className="px-4 py-2.5 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700 transition flex items-center gap-1.5 disabled:opacity-60">
          {submitting && <Loader2 size={14} className="animate-spin" />}
          Add
        </button>
      </div>

      <div className="max-h-[320px] overflow-y-auto space-y-2">
        {loadingStudents ? (
          <div className="flex justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-indigo-400" />
          </div>
        ) : students.length === 0 ? (
          <p className="text-gray-400 dark:text-slate-500 text-sm text-center py-6">No students enrolled</p>
        ) : (
          students.map(s => (
            <div key={s.id} className="flex items-center justify-between px-4 py-3 bg-indigo-50/60 dark:bg-slate-800 border border-transparent dark:border-slate-700 rounded-xl">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 text-white flex items-center justify-center text-xs font-bold">
                  {s.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <span className="text-sm font-medium text-gray-800 dark:text-slate-100 block">{s.name}</span>
                  {s.email && <span className="text-xs text-gray-400 dark:text-slate-400">{s.email}</span>}
                </div>
              </div>
              <button onClick={() => removeStudent(s.id)} className="text-red-400 hover:text-red-600 text-xs font-medium transition cursor-pointer">Remove</button>
            </div>
          ))
        )}
      </div>
    </ModalShell>
  );
};

/* ─── Delete Confirmation Modal (local state only) ───────────────────────── */
const DeleteConfirmModal = ({ program, onClose, onDelete }) => (
  <div className="responsive-modal-overlay fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4">
    <div className="responsive-modal-panel relative bg-white dark:bg-[#1e293b] border border-t-4 border-gray-200 dark:border-slate-700 border-t-red-500 rounded-3xl shadow-2xl w-full max-w-md max-h-[85vh] overflow-y-auto">
      <div className="p-8">
        <div className="w-12 h-12 bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400 rounded-full flex items-center justify-center mb-6">
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
        </div>
        <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Delete Training Program</h3>
        <p className="text-sm text-gray-500 dark:text-slate-400">
          Are you sure you want to delete <span className="font-semibold text-gray-700 dark:text-slate-200">"{program.program}"</span>? This action cannot be undone.
        </p>
      </div>
      <div className="responsive-modal-footer px-8 py-6 bg-gray-50 dark:bg-slate-800/60 border-t border-gray-100 dark:border-slate-700 flex justify-end gap-3">
        <button onClick={onClose} className={btnCancel}>Cancel</button>
        <button onClick={onDelete} className="px-5 py-2.5 bg-red-600 text-white text-sm font-semibold rounded-xl hover:bg-red-700 transition">Delete</button>
      </div>
    </div>
  </div>
);