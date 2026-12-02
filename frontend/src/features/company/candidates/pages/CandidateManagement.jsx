import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { X, Eye, Pencil, GraduationCap, Briefcase, Star } from 'lucide-react';
import { CandidateHeader } from '../components/CandidateHeader';
import { CandidateFilters } from '../components/CandidateFilters';
import { CandidateTable } from '../components/CandidateTable';
import { CandidateDrawer } from '../components/CandidateDrawer';
import { useCandidates } from '../hooks/useCandidates';

/* ─── Mobile Card List (sirf phone view me dikhega) ─────────────────────── */

const STATUS_STYLES = {
  Shortlisted: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30',
  Assessment:  'bg-blue-500/15 text-blue-600 dark:text-blue-300 border-blue-500/30',
  Interview:   'bg-violet-500/15 text-violet-600 dark:text-violet-300 border-violet-500/30',
  Training:    'bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border-cyan-500/30',
  Selection:   'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border-indigo-500/30',
  Offered:     'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30',
  Rejected:    'bg-red-500/15 text-red-600 dark:text-red-300 border-red-500/30',
};

const getInitials = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('') || '—';

const MobileCandidateCards = ({
  candidates,
  loading,
  selectedIds,
  onToggleSelect,
  onToggleSelectAll,
  onView,
  onEdit,
}) => {
  if (loading) {
    return (
      <div className="p-8 text-center text-sm text-gray-500 dark:text-slate-400">
        Loading candidates...
      </div>
    );
  }

  if (!candidates || candidates.length === 0) {
    return (
      <div className="p-8 text-center text-sm text-gray-500 dark:text-slate-400">
        No candidates found
      </div>
    );
  }

  const allSelected =
    candidates.length > 0 && candidates.every((c) => selectedIds.includes(c.id));

  return (
    <div className="p-3 space-y-3">
      {/* Select all */}
      <label className="flex items-center gap-2 px-1 text-xs font-semibold text-gray-600 dark:text-slate-300">
        <input
          type="checkbox"
          checked={allSelected}
          onChange={onToggleSelectAll}
          className="w-4 h-4 accent-indigo-500"
        />
        Select all on this page
      </label>

      {candidates.map((c) => {
        const checked = selectedIds.includes(c.id);
        const statusCls =
          STATUS_STYLES[c.status] ||
          'bg-gray-500/15 text-gray-600 dark:text-gray-300 border-gray-500/30';

        return (
          <div
            key={c.id}
            className={`rounded-2xl border p-4 transition ${
              checked
                ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-950/30'
                : 'border-gray-200 dark:border-slate-700 bg-white dark:bg-[#162033]'
            }`}
          >
            {/* Top: checkbox + avatar + name + status */}
            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={checked}
                onChange={() => onToggleSelect(c.id)}
                className="mt-3 w-4 h-4 shrink-0 accent-indigo-500"
                aria-label={`Select ${c.name}`}
              />

              <div className="w-11 h-11 shrink-0 rounded-full bg-blue-500 text-white flex items-center justify-center text-sm font-bold">
                {getInitials(c.name)}
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold text-gray-900 dark:text-slate-100 break-words">
                  {c.name || '—'}
                </p>
                {c.role && (
                  <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5 break-words">
                    {c.role}
                  </p>
                )}
              </div>

              {c.status && (
                <span
                  className={`shrink-0 text-[11px] font-semibold px-2.5 py-1 rounded-full border ${statusCls}`}
                >
                  {c.status}
                </span>
              )}
            </div>

            {/* Details grid */}
            <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-gray-100 dark:border-slate-700/70 pt-3">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-slate-500">
                  College
                </p>
                <p className="mt-0.5 flex items-start gap-1.5 text-sm font-medium text-gray-800 dark:text-slate-200">
                  <GraduationCap size={14} className="mt-0.5 shrink-0 text-gray-400" />
                  <span className="break-words min-w-0">{c.college || '—'}</span>
                </p>
              </div>

              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-slate-500">
                  Score
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 text-sm font-medium text-gray-800 dark:text-slate-200">
                  <Star size={14} className="shrink-0 text-amber-400" />
                  {c.score != null && c.score !== '' ? `${c.score}%` : '—'}
                </p>
              </div>

              {c.role && (
                <div className="col-span-2 min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-slate-500">
                    Role
                  </p>
                  <p className="mt-0.5 flex items-start gap-1.5 text-sm font-medium text-gray-800 dark:text-slate-200">
                    <Briefcase size={14} className="mt-0.5 shrink-0 text-gray-400" />
                    <span className="break-words min-w-0">{c.role}</span>
                  </p>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => onView(c)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition"
              >
                <Eye size={14} /> View
              </button>
              <button
                type="button"
                onClick={() => onEdit(c)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-600 text-gray-700 dark:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-700 text-xs font-semibold transition"
              >
                <Pencil size={14} /> Edit
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};

/* ─── Main Page ─────────────────────────────────────────────────────────── */

const BULK_STAGES = ['Assessment', 'Interview', 'Training', 'Selection', 'Offered'];

const CandidateManagement = () => {
  const {
    candidates,
    allCandidates,
    loading,
    error,
    filters,
    updateFilter,
    updateCandidateStatus,
    updateCandidate,
    exportCandidates,
    resetFilters,
    bulkShortlistCandidates,
    bulkRejectCandidates,
    bulkMoveCandidatesStage,
    getUniqueValues,

    currentPage,
    setCurrentPage,
    pagination
  } = useCandidates();

  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);

  // Move Stage menu: click se khulta hai, Move Stage button par dobara click
  // ya kisi stage par click karne par hi band hota hai
  const [stageMenuOpen, setStageMenuOpen] = useState(false);

  // Jab selection khatam ho jaye (bar gayab ho), menu bhi band ho jaye
  useEffect(() => {
    if (selectedIds.length === 0) setStageMenuOpen(false);
  }, [selectedIds.length]);

  // Edit modal state
  const [editingCandidate, setEditingCandidate] = useState(null);

  const handleSelectCandidate = (candidate) => {
    setSelectedCandidate(candidate);
    setIsDrawerOpen(true);
  };

  const handleCloseDrawer = () => {
    setIsDrawerOpen(false);
    setSelectedCandidate(null);
  };

  const handleShortlist = async (candidateId) => {
    try {
      setIsUpdating(true);
      await updateCandidateStatus(candidateId, 'Shortlisted');
      if (selectedCandidate?.id === candidateId) {
        setSelectedCandidate(prev => ({ ...prev, status: 'Shortlisted' }));
      }
      toast.success('Candidate shortlisted successfully');
    } catch (err) {
      toast.error('Failed to shortlist candidate');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleReject = async (candidateId) => {
    try {
      setIsUpdating(true);
      await updateCandidateStatus(candidateId, 'Rejected');
      if (selectedCandidate?.id === candidateId) {
        setSelectedCandidate(prev => ({ ...prev, status: 'Rejected' }));
      }
      toast.success('Candidate rejected successfully');
    } catch (err) {
      toast.error('Failed to reject candidate');
    } finally {
      setIsUpdating(false);
    }
  };

  // Edit handlers
  const handleOpenEdit = (candidate) => {
    setEditingCandidate(candidate);
  };

  const handleSaveEdit = async (updatedFields) => {
  try {
    setIsUpdating(true);
    await updateCandidate(
      editingCandidate.id,
      updatedFields,
      editingCandidate.status   // original status
    );
    toast.success('Candidate updated successfully');
    setEditingCandidate(null);
  } catch (err) {
    toast.error('Failed to update candidate');
  } finally {
    setIsUpdating(false);
  }
};

  // Selection handlers
  const handleToggleSelect = (id) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAll = () => {
    const visibleIds = candidates.map(c => c.id);
    const isAllSelected = visibleIds.length > 0 && visibleIds.every(id => selectedIds.includes(id));
    if (isAllSelected) {
      setSelectedIds(prev => prev.filter(id => !visibleIds.includes(id)));
    } else {
      setSelectedIds(prev => [...new Set([...prev, ...visibleIds])]);
    }
  };

  // Bulk action handlers
  const handleBulkShortlist = async () => {
    if (selectedIds.length === 0) return;
    try {
      setIsUpdating(true);
      await bulkShortlistCandidates(selectedIds);
      toast.success(`${selectedIds.length} candidate(s) shortlisted successfully`);
      setSelectedIds([]);
    } catch (err) {
      toast.error('Bulk shortlist failed');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleBulkReject = async () => {
    if (selectedIds.length === 0) return;
    try {
      setIsUpdating(true);
      await bulkRejectCandidates(selectedIds);
      toast.success(`${selectedIds.length} candidate(s) rejected successfully`);
      setSelectedIds([]);
    } catch (err) {
      toast.error('Bulk rejection failed');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleBulkMoveStage = async (stageName) => {
    if (selectedIds.length === 0) return;
    // Stage par click hote hi menu band
    setStageMenuOpen(false);
    try {
      setIsUpdating(true);
      await bulkMoveCandidatesStage(selectedIds, stageName);
      toast.success(`${selectedIds.length} candidate(s) stage updated to ${stageName}`);
      setSelectedIds([]);
    } catch (err) {
      toast.error('Bulk stage update failed');
    } finally {
      setIsUpdating(false);
    }
  };

  // Header stats (existing data se)
  const totalCandidates = allCandidates?.length ?? 0;
  const shortlistedCount =
    allCandidates?.filter((c) => c.status === 'Shortlisted').length ?? 0;

  return (
    <div>
      <div className="w-full">
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* Main Candidate Table Area */}
          <div className="flex-1 min-w-0 w-full">
            {/* Header */}
            <CandidateHeader
              totalCandidates={totalCandidates}
              shortlistedCount={shortlistedCount}
            />

            {/* Filters */}
            <CandidateFilters
              filters={filters}
              updateFilter={updateFilter}
              getUniqueValues={getUniqueValues}
              allCandidates={allCandidates}
              exportCandidates={exportCandidates}
              resetFilters={resetFilters}
            />

            {/* Error Message */}
            {error && (
              <div className="mb-6 p-4 bg-red-50 dark:bg-red-950/40 border-l-4 border-red-500 rounded-lg shadow-sm">
                <p className="text-red-700 dark:text-red-300 text-sm font-medium">{error}</p>
              </div>
            )}

            {/* Table / Cards */}
            <div className="bg-white dark:bg-[#1e293b] rounded-2xl border border-t-4 border-gray-200 dark:border-slate-700 border-t-indigo-500 dark:border-t-indigo-500 shadow-sm overflow-hidden">
              {/* Desktop / Tablet: Table */}
              <div className="hidden md:block">
                <CandidateTable
                  candidates={candidates}
                  loading={loading}
                  onSelectCandidate={handleSelectCandidate}
                  onMenuClick={handleSelectCandidate}
                  onEdit={handleOpenEdit}
                  selectedIds={selectedIds}
                  onToggleSelect={handleToggleSelect}
                  onToggleSelectAll={handleToggleSelectAll}
                />
              </div>

              {/* Phone: Cards */}
              <div className="block md:hidden">
                <MobileCandidateCards
                  candidates={candidates}
                  loading={loading}
                  selectedIds={selectedIds}
                  onToggleSelect={handleToggleSelect}
                  onToggleSelectAll={handleToggleSelectAll}
                  onView={handleSelectCandidate}
                  onEdit={handleOpenEdit}
                />
              </div>

              {/* Pagination */}
              <div className="border-t border-gray-200 dark:border-slate-700 bg-indigo-50/50 dark:bg-slate-800/50 px-4 sm:px-6 py-5 flex items-center justify-center gap-3 sm:gap-6">
                <button
                  type="button"
                  onClick={() => setCurrentPage(prev => prev - 1)}
                  disabled={!pagination.hasPreviousPage || loading}
                  className="px-4 py-2 border border-indigo-200 dark:border-slate-600 bg-white dark:bg-slate-800 rounded-lg text-sm font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-slate-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Previous
                </button>

                <span className="text-sm font-medium text-gray-600 dark:text-gray-300 whitespace-nowrap">
                  Page {pagination.page} of {pagination.totalPages}
                </span>

                <button
                  type="button"
                  onClick={() => setCurrentPage(prev => prev + 1)}
                  disabled={!pagination.hasNextPage || loading}
                  className="px-4 py-2 border border-indigo-200 dark:border-slate-600 bg-white dark:bg-slate-800 rounded-lg text-sm font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-slate-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </div>
            </div>
          </div>

          {/* Candidate Profile panel (Desktop - lg and above) */}
          {isDrawerOpen && selectedCandidate && (
            <>
              {/* Placeholder: table ki width same rakhne ke liye */}
              <div className="hidden lg:block w-[420px] shrink-0" aria-hidden="true" />

              <div className="hidden lg:flex flex-col fixed right-6 top-[100px] bottom-6 w-[420px] z-30 bg-white dark:bg-[#1e293b] border border-t-4 border-gray-200 dark:border-slate-700 border-t-violet-500 dark:border-t-violet-500 rounded-2xl shadow-xl overflow-hidden">
                <CandidateDrawer
                  isOpen={isDrawerOpen}
                  candidate={selectedCandidate}
                  onClose={handleCloseDrawer}
                  onShortlist={handleShortlist}
                  onReject={handleReject}
                  isUpdating={isUpdating}
                  inline={true}
                />
              </div>
            </>
          )}
        </div>

        {/* Centered Candidate Profile popup (Mobile / Tablet only) */}
        {isDrawerOpen && selectedCandidate && (
          <div
            className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 lg:hidden"
            onClick={handleCloseDrawer}
          >
            <div
              className="w-full max-w-md h-[min(85vh,700px)] overflow-hidden rounded-2xl shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <CandidateDrawer
                isOpen={isDrawerOpen}
                candidate={selectedCandidate}
                onClose={handleCloseDrawer}
                onShortlist={handleShortlist}
                onReject={handleReject}
                isUpdating={isUpdating}
                inline={true}
              />
            </div>
          </div>
        )}

        {/* Edit Candidate Modal */}
        {editingCandidate && (
          <EditCandidateModal
            candidate={editingCandidate}
            onClose={() => setEditingCandidate(null)}
            onSave={handleSaveEdit}
          />
        )}

        {/* Bulk Action Sticky Bar */}
        {selectedIds.length > 0 && (
          <div className="fixed bottom-4 sm:bottom-6 left-1/2 transform -translate-x-1/2 w-[calc(100%-1.5rem)] sm:w-auto max-w-full bg-[#1e1b4b] border border-indigo-800 text-white rounded-2xl px-4 sm:px-6 py-3 sm:py-4 shadow-2xl z-50 flex flex-wrap items-center justify-center gap-3 sm:gap-6 animate-slideUp">
            <span className="text-sm font-semibold tracking-wide text-indigo-100">
              {selectedIds.length} candidate(s) selected
            </span>
            <div className="hidden sm:block h-6 w-px bg-indigo-800"></div>
            <div className="flex items-center gap-2 sm:gap-3">
              <button
                onClick={handleBulkShortlist}
                disabled={isUpdating}
                className="px-3 sm:px-4 py-2 bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 text-xs font-bold uppercase tracking-wider rounded-xl transition shadow-md"
              >
                Shortlist
              </button>
              <button
                onClick={handleBulkReject}
                disabled={isUpdating}
                className="px-3 sm:px-4 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-xs font-bold uppercase tracking-wider rounded-xl transition shadow-md"
              >
                Reject
              </button>

              {/* Move Stage: click par khulta hai, sirf Move Stage par dobara click
                  ya kisi stage par click karne se band hota hai */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setStageMenuOpen((open) => !open)}
                  disabled={isUpdating}
                  aria-haspopup="menu"
                  aria-expanded={stageMenuOpen}
                  className="px-3 sm:px-4 py-2 bg-indigo-900 hover:bg-indigo-800 disabled:opacity-50 text-xs font-bold uppercase tracking-wider rounded-xl transition border border-indigo-700"
                >
                  Move Stage ▾
                </button>

                {stageMenuOpen && (
                  <div
                    role="menu"
                    className="absolute bottom-full mb-2 right-0 bg-[#1e1b4b] border border-indigo-700 rounded-xl shadow-xl overflow-hidden min-w-[140px] z-50 text-indigo-100"
                  >
                    {BULK_STAGES.map((stageName) => (
                      <button
                        key={stageName}
                        type="button"
                        role="menuitem"
                        onClick={() => handleBulkMoveStage(stageName)}
                        className="w-full text-left px-4 py-2 hover:bg-indigo-900 text-xs font-semibold"
                      >
                        {stageName}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <button
              onClick={() => {
                setStageMenuOpen(false);
                setSelectedIds([]);
              }}
              className="text-xs text-indigo-300 hover:text-white transition ml-2 font-medium"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

// ─── Edit Candidate Modal ────────────────────────────────────────────────────

const STATUSES = ['Shortlisted', 'Assessment', 'Interview', 'Training', 'Selection', 'Rejected', 'Offered'];

const inputBase =
  'w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none text-sm text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500';

const labelBase = 'block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-2';

const EditCandidateModal = ({ candidate, onClose, onSave }) => {
  const [form, setForm] = useState({
    name: candidate.name || '',
    college: candidate.college || '',
    role: candidate.role || '',
    score: candidate.score ?? '',
    status: candidate.status || '',
  });
  const [errors, setErrors] = useState({});

  const handleChange = (field, value) => {
    setForm(prev => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: '' }));
  };

  const validate = () => {
    const newErrors = {};
    if (!form.name.trim()) newErrors.name = 'Candidate name is required';
    if (!form.status) newErrors.status = 'Status is required';
    return newErrors;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const newErrors = validate();
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    onSave({
      name: form.name.trim(),
      college: form.college.trim(),
      score: form.score === '' ? null : Number(form.score),
      status: form.status,
    });
  };

  return (
    <div className="responsive-modal-overlay fixed inset-0 bg-black/40 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="responsive-modal-panel bg-white dark:bg-[#1e293b] rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="relative px-8 pt-8 pb-6 flex items-start justify-between bg-gradient-to-r from-indigo-600 via-[#6d5df0] to-violet-600 dark:from-[#1e1b4b] dark:via-[#2e2a7a] dark:to-[#3b1d6e]">
          <div>
            <h3 className="text-2xl font-extrabold text-white">Edit Candidate</h3>
            <p className="text-sm text-white/80 mt-1">Update candidate information</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/80 hover:text-white transition mt-1"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        {/* Fields */}
        <div className="p-8 space-y-5">
          {/* Candidate Name */}
          <div>
            <label className={labelBase}>
              Candidate Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => handleChange('name', e.target.value)}
              className={`${inputBase} ${
                errors.name
                  ? 'border-red-400 bg-red-50 dark:bg-red-950/30'
                  : 'border-gray-200 dark:border-slate-600 bg-white dark:bg-slate-800'
              }`}
              placeholder="e.g. Rahul Patil"
            />
            {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name}</p>}
          </div>

          {/* College */}
          <div>
            <label className={labelBase}>
              College <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={form.college || ''}
              onChange={(e) => handleChange('college', e.target.value)}
              className={`${inputBase} ${
                errors.college
                  ? 'border-red-400 bg-red-50 dark:bg-red-950/30'
                  : 'border-gray-200 dark:border-slate-600 bg-white dark:bg-slate-800'
              }`}
              placeholder="e.g. IIT Bombay"
            />
          </div>

          {/* Role (read only) */}
          <div>
            <label className={labelBase}>
              Role <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={form.role || ''}
              readOnly
              className={`${inputBase} cursor-not-allowed border-gray-200 dark:border-slate-600 bg-gray-100 dark:bg-slate-900/60`}
              placeholder="e.g. Software Engineer"
            />
          </div>

          {/* Score */}
          <div>
            <label className={labelBase}>Score (%)</label>
            <input
              type="number"
              min="0"
              max="100"
              value={form.score ?? ''}
              onChange={(e) => handleChange('score', e.target.value)}
              className={`${inputBase} border-gray-200 dark:border-slate-600 bg-white dark:bg-slate-800`}
              placeholder="e.g. 92"
            />
          </div>

          {/* Status */}
          <div>
            <label className={labelBase}>
              Status <span className="text-red-500">*</span>
            </label>
            <select
              value={form.status}
              onChange={(e) => handleChange('status', e.target.value)}
              className={`${inputBase} ${
                errors.status
                  ? 'border-red-400 bg-red-50 dark:bg-red-950/30'
                  : 'border-gray-200 dark:border-slate-600 bg-white dark:bg-slate-800'
              }`}
            >
              <option value="">Select status</option>
              {STATUSES.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            {errors.status && <p className="text-red-500 text-xs mt-1">{errors.status}</p>}
          </div>
        </div>

        {/* Footer */}
        <div className="responsive-modal-footer px-8 py-6 bg-indigo-50/60 dark:bg-slate-800/60 border-t border-gray-100 dark:border-slate-700 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 border border-gray-200 dark:border-slate-600 text-gray-700 dark:text-gray-200 text-sm font-medium rounded-xl hover:bg-gray-100 dark:hover:bg-slate-700 transition"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-5 py-2.5 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700 transition"
          >
            Save Changes
          </button>
        </div>
      </form>
    </div>
  );
};

export default CandidateManagement;