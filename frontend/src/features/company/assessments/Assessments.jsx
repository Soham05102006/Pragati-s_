import { useEffect, useRef, useState } from "react";
import toast from 'react-hot-toast';
import "./Assessments.css";
import { createPortal } from "react-dom";

import { FiSearch, FiClipboard, FiPlus, FiClock, FiUsers } from "react-icons/fi";
import { useCompanyAssessments } from '../hooks/useCompanyAssessments';
import { useCompanyDrives } from '../hooks/useCompanyDrives';
import { assessmentsService } from '../services/assessmentsService';

const TYPE_FILTERS = ["Technical", "Aptitude", "Design"];
const DIFFICULTY_FILTERS = ["Easy", "Medium", "Hard"];

/* ─── Mobile card styles (sirf phone view me use honge) ─────────────────── */

const DIFFICULTY_STYLES = {
  easy: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30",
  medium: "bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30",
  hard: "bg-red-500/15 text-red-600 dark:text-red-300 border-red-500/30",
};


const AssessmentActionsMenu = ({
  assessment,
  onView,
  onEdit,
  onDuplicate,
  onDelete,
}) => {
  const [open, setOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0 });

  const menuRef = useRef(null);
  const buttonRef = useRef(null);

  const updateMenuPosition = () => {
    if (!buttonRef.current) return;

    const rect = buttonRef.current.getBoundingClientRect();
    const menuHeight = 180;
    const menuWidth = 195;

    const top =
      rect.bottom + 5 + menuHeight > window.innerHeight
        ? Math.max(8, rect.top - menuHeight - 5)
        : rect.bottom + 5;

    const left = Math.max(
      8,
      Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8)
    );

    setMenuPosition({ top, left });
  };

  useEffect(() => {
    if (!open) return;

    const handleOutsideClick = (event) => {
      if (
        !menuRef.current?.contains(event.target) &&
        !buttonRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    window.addEventListener("scroll", updateMenuPosition, true);
    window.addEventListener("resize", updateMenuPosition);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
      window.removeEventListener("scroll", updateMenuPosition, true);
      window.removeEventListener("resize", updateMenuPosition);
    };
  }, [open]);

  const handleAction = (action) => {
    setOpen(false);
    action(assessment);
  };

  return (
    <div className="assessment-actions-wrap">
      <button
        ref={buttonRef}
        className="assessment-actions-trigger"
        onClick={() => {
          if (!open) updateMenuPosition();
          setOpen((current) => !current);
        }}
        type="button"
        aria-label={`Actions for ${assessment.title}`}
        aria-expanded={open}
      >
        ⋮
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            className="assessment-actions-menu"
            style={{
              position: "fixed",
              top: menuPosition.top,
              left: menuPosition.left,
              width: 195,
              zIndex: 9999,
            }}
          >
            <button type="button" onClick={() => handleAction(onView)}>
              View Assessment
            </button>
            <button type="button" onClick={() => handleAction(onEdit)}>
              Edit Assessment
            </button>
            <button type="button" onClick={() => handleAction(onDuplicate)}>
              Duplicate Assessment
            </button>
            <button type="button" onClick={() => handleAction(onDelete)}>
              Delete Assessment
            </button>
          </div>,
          document.body
        )}
    </div>
  );
};

/* ─── Mobile Card List (sirf phone view me dikhega) ─────────────────────── */

const MobileAssessmentCards = ({
  assessments,
  onView,
  onEdit,
  onDuplicate,
  onDelete,
}) => {
  if (!assessments || assessments.length === 0) {
    return (
      <div className="p-8 text-center text-sm text-gray-500 dark:text-slate-400">
        No assessments found
      </div>
    );
  }

  return (
    <div className="p-3 space-y-3">
      {assessments.map((item) => {
        const difficultyKey = String(item.difficulty || "").toLowerCase();
        const difficultyCls =
          DIFFICULTY_STYLES[difficultyKey] ||
          "bg-gray-500/15 text-gray-600 dark:text-gray-300 border-gray-500/30";

        return (
          <div
            key={item.id}
            className="rounded-2xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-[#162033] p-4"
          >
            {/* Top: title + actions menu */}
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 flex-1 text-[15px] font-semibold text-gray-900 dark:text-slate-100 break-words">
                {item.title}
              </p>

              <AssessmentActionsMenu
                assessment={item}
                onView={onView}
                onEdit={onEdit}
                onDuplicate={onDuplicate}
                onDelete={onDelete}
              />
            </div>

            {/* Badges: type + difficulty */}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {item.type && (
                <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full border bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border-indigo-500/30">
                  {item.type}
                </span>
              )}

              {item.difficulty && (
                <span
                  className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${difficultyCls}`}
                >
                  {item.difficulty}
                </span>
              )}
            </div>

            {/* Details grid */}
            <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-gray-100 dark:border-slate-700/70 pt-3">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-slate-500">
                  Duration
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 text-sm font-medium text-gray-800 dark:text-slate-200">
                  <FiClock size={14} className="shrink-0 text-gray-400" />
                  <span className="break-words min-w-0">
                    {item.duration || "—"}
                  </span>
                </p>
              </div>

              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-slate-500">
                  Candidates
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 text-sm font-medium text-gray-800 dark:text-slate-200">
                  <FiUsers size={14} className="shrink-0 text-gray-400" />
                  {item.candidates ?? 0}
                </p>
              </div>
            </div>

            {/* Quick actions */}
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => onView(item)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition"
              >
                View
              </button>
              <button
                type="button"
                onClick={() => onEdit(item)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-600 text-gray-700 dark:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-700 text-xs font-semibold transition"
              >
                Edit
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};

const Assessments = () => {
  const {
    assessments,
    loading: loadingAssessments,
    error: errorAssessments,
    refreshAssessments,
    createAssessment,
    updateAssessment,
    archiveAssessment,
  } = useCompanyAssessments();

  const {
    drives,
    loading: loadingDrives
  } = useCompanyDrives();

  const [showPanel, setShowPanel] = useState(false);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState("");

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);

  const [pagination, setPagination] = useState({
    totalItems: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: false,
  });

  const [dialogMode, setDialogMode] = useState(null); // 'view' | 'edit' | 'delete'
  const [selectedAssessment, setSelectedAssessment] = useState(null);

  const [editForm, setEditForm] = useState({
    title: "",
    type: "Technical",
    difficulty: "Medium",
    duration: "",
  });

  const [testTitle, setTestTitle] = useState("");
  const [testType, setTestType] = useState("Technical");
  const [difficulty, setDifficulty] = useState("Medium");
  const [duration, setDuration] = useState("");
  const [passingScore, setPassingScore] = useState("");
  const [selectedDriveId, setSelectedDriveId] = useState("");

  const [questions, setQuestions] = useState([
    {
      id: 1,
      question: "What is the virtual DOM in React?",
      options: [
        "A cache",
        "A lightweight copy",
        "A database",
        "A component",
      ],
    },
  ]);

  const addQuestion = () => {
    const newQuestion = {
      id: Date.now(),
      question: "",
      options: [
        "Option 1",
        "Option 2",
        "Option 3",
        "Option 4",
      ],
    };
    setQuestions((prevQuestions) => [...prevQuestions, newQuestion]);
  };

  const deleteQuestion = (id) => {
    setQuestions(questions.filter((question) => question.id !== id));
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 400);

    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const loadAssessments = async () => {
      try {
        const data = await refreshAssessments({
          page: currentPage,
          limit: itemsPerPage,
          search: debouncedSearch,
          type: typeFilter,
          difficulty: difficultyFilter,
        });

        setPagination(data.pagination);
      } catch (error) {
        console.error("Failed to load assessments:", error);
      }
    };

    loadAssessments();
  }, [
    currentPage,
    itemsPerPage,
    debouncedSearch,
    typeFilter,
    difficultyFilter,
    refreshAssessments,
  ]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, typeFilter, difficultyFilter]);

  const closeAssessmentDialog = () => {
    setDialogMode(null);
    setSelectedAssessment(null);
  };

  const handleViewAssessment = (assessment) => {
    setSelectedAssessment(assessment);
    setDialogMode("view");
  };

  const handleEditAssessment = (assessment) => {
    setSelectedAssessment(assessment);
    setEditForm({
      title: assessment.title,
      type: assessment.type,
      difficulty: assessment.difficulty,
      duration: String(assessment.time_limit_minutes || 60),
    });
    setDialogMode("edit");
  };

  const handleDuplicateAssessment = async (assessment) => {
    try {
      await createAssessment({
        title: `${assessment.title} (Copy)`,
        type: assessment.type,
        difficulty: assessment.difficulty,
        duration: assessment.time_limit_minutes || 60,
        total_marks: assessment.total_marks || 100
      });
      toast.success('Assessment duplicated successfully');
    } catch (err) {
      toast.error('Failed to duplicate assessment');
    }
  };

  const handleDeleteRequest = (assessment) => {
    setSelectedAssessment(assessment);
    setDialogMode("delete");
  };

  const handleSaveAssessment = async (event) => {
    event.preventDefault();
    try {
      await updateAssessment(selectedAssessment.id, {
        title: editForm.title,
        type: editForm.type,
        difficulty: editForm.difficulty,
        duration: parseInt(editForm.duration, 10) || 60
      });
      toast.success('Assessment updated successfully');
      closeAssessmentDialog();
    } catch (err) {
      toast.error('Failed to update assessment');
    }
  };

  const handleConfirmDelete = async () => {
    try {
      await archiveAssessment(selectedAssessment.id);
      toast.success('Assessment archived successfully');
      closeAssessmentDialog();
    } catch (err) {
      toast.error('Failed to delete assessment');
    }
  };

  const publishAssessment = async () => {
    if (!testTitle.trim()) {
      toast.error('Please enter a test title');
      return;
    }

    try {
      // Create assessment
      const res = await assessmentsService.create({
        title: testTitle,
        type: testType,
        difficulty,
        duration: parseInt(duration, 10) || 60,
        total_marks: 100
      });

      // If drive is selected, assign it
      if (selectedDriveId && res?.data?.id) {
        await assessmentsService.assignToDrive(res.data.id, selectedDriveId);
        toast.success('Assessment created and assigned to drive successfully');
      } else {
        toast.success('Assessment created successfully');
      }

      await refreshAssessments();
      setShowPanel(false);

      setTestTitle("");
      setTestType("Technical");
      setDifficulty("Medium");
      setDuration("");
      setPassingScore("");
      setSelectedDriveId("");
    } catch (err) {
      toast.error('Failed to publish assessment');
    }
  };

  if (loadingAssessments) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-indigo-200 border-t-indigo-500 rounded-full animate-spin inline-block"></div>
          <p className="text-gray-600 mt-4 font-semibold">Loading assessments...</p>
        </div>
      </div>
    );
  }

  // Hero stats (existing data se)
  const totalAssessments = pagination.totalItems || assessments.length;
  const totalDrives = drives?.length ?? 0;

  return (
    <div className="assessments-wrapper">
      {errorAssessments && (
        <div className="mx-8 my-4 p-4 bg-red-50 border-l-4 border-red-500 rounded-lg text-red-700 text-sm font-medium">
          {errorAssessments}
        </div>
      )}

      {showPanel && (
        <div
          className="assessment-overlay"
          onClick={() => setShowPanel(false)}
        ></div>
      )}

      <div className="assessments-layout">
        <div className="assessments-left">
          {/* HERO HEADER */}
          <div className="assessments-header">
            <div className="hero-left">
              <span className="hero-badge">
                <FiClipboard size={14} /> Assessment center
              </span>
              <h1>Assessments</h1>
              <p>Create and manage technical assessments</p>
              <button
                className="create-btn"
                onClick={() => setShowPanel(true)}
              >
                <FiPlus size={17} /> Create Test
              </button>
            </div>

            <div className="hero-stats">
              <div className="hero-stat">
                <strong>{totalAssessments}</strong>
                <span>Total assessments</span>
              </div>
              <div className="hero-stat">
                <strong>{totalDrives}</strong>
                <span>Drives available</span>
              </div>
            </div>
          </div>

          <div className="table-card">
            <div className="filters-row">
              <div className="search-box">
                <FiSearch className="search-icon" />
                <input
                  type="text"
                  placeholder="Search assessments..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="filter-btn"
              >
                <option value="">All Types</option>
                {TYPE_FILTERS.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>

              <select
                value={difficultyFilter}
                onChange={(e) => setDifficultyFilter(e.target.value)}
                className="filter-btn"
              >
                <option value="">All Difficulty</option>
                {DIFFICULTY_FILTERS.map((difficulty) => (
                  <option key={difficulty} value={difficulty}>
                    {difficulty}
                  </option>
                ))}
              </select>
            </div>

            {/* Desktop / Tablet: Table */}
            <div className="hidden md:block">
              <div className="table-wrapper">
                <table className="assessment-table">
                  <thead>
                    <tr>
                      <th>ASSESSMENT TITLE</th>
                      <th>TYPE</th>
                      <th>DIFFICULTY</th>
                      <th>DURATION</th>
                      <th>CANDIDATES</th>
                      <th>ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {assessments.length > 0 ? (
                      assessments.map((item) => (
                        <tr key={item.id}>
                          <td>{item.title}</td>
                          <td>
                            <span className="type-badge">
                              {item.type}
                            </span>
                          </td>
                          <td>
                            <span
                              className={`difficulty-badge ${item.difficulty.toLowerCase()}`}
                            >
                              {item.difficulty}
                            </span>
                          </td>
                          <td>{item.duration}</td>
                          <td>{item.candidates}</td>
                          <td>
                            <AssessmentActionsMenu
                              assessment={item}
                              onView={handleViewAssessment}
                              onEdit={handleEditAssessment}
                              onDuplicate={handleDuplicateAssessment}
                              onDelete={handleDeleteRequest}
                            />
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="6">
                          <div className="assessments-empty-state">
                            No assessments found
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Phone: Cards */}
            <div className="block md:hidden">
              <MobileAssessmentCards
                assessments={assessments}
                onView={handleViewAssessment}
                onEdit={handleEditAssessment}
                onDuplicate={handleDuplicateAssessment}
                onDelete={handleDeleteRequest}
              />
            </div>

            <div className="pagination">
              <button
                type="button"
                disabled={!pagination.hasPreviousPage}
                onClick={() => setCurrentPage((page) => page - 1)}
              >
                Previous
              </button>

              <span>
                Page {currentPage} of {pagination.totalPages}
              </span>

              <button
                type="button"
                disabled={!pagination.hasNextPage}
                onClick={() => setCurrentPage((page) => page + 1)}
              >
                Next
              </button>
            </div>

          </div>
        </div>

        {/* RIGHT PANEL */}
        {showPanel && (
          <div className="create-panel">
            <div className="panel-header">
              <h2>Create Test</h2>
              <button
                className="close-btn"
                onClick={() => setShowPanel(false)}
              >
                ×
              </button>
            </div>

            <div className="panel-body">
              <label>Test Title</label>
              <input
                type="text"
                value={testTitle}
                onChange={(e) => setTestTitle(e.target.value)}
                placeholder="e.g., React Developer Assessment"
              />

              <div className="double-row">
                <div>
                  <label>Test Type</label>
                  <select
                    value={testType}
                    onChange={(e) => setTestType(e.target.value)}
                  >
                    <option>Technical</option>
                    <option>Behavioural</option>
                    <option>Aptitude</option>
                    <option>Design</option>
                  </select>
                </div>

                <div>
                  <label>Difficulty</label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value)}
                  >
                    <option>Easy</option>
                    <option>Medium</option>
                    <option>Hard</option>
                  </select>
                </div>
              </div>

              <div className="double-row">
                <div>
                  <label>Duration (mins)</label>
                  <input
                    type="number"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    placeholder="60"
                  />
                </div>

                <div>
                  <label>Passing Score (%)</label>
                  <input
                    type="number"
                    value={passingScore}
                    onChange={(e) => setPassingScore(e.target.value)}
                    placeholder="70"
                  />
                </div>
              </div>

              <div className="questions-header">
                <label>Questions</label>
                <button
                  type="button"
                  className="add-question-btn"
                  onClick={addQuestion}
                >
                  + Add Question
                </button>
              </div>

              {questions.map((question, index) => (
                <div className="question-box" key={question.id}>
                  <div className="question-top">
                    <p>Question {index + 1}</p>
                    <button
                      className="delete-btn"
                      onClick={() => deleteQuestion(question.id)}
                    >
                      🗑
                    </button>
                  </div>

                  <input
                    type="text"
                    value={question.question}
                    placeholder="Enter your question..."
                    onChange={(e) => {
                      const updatedQuestions = [...questions];
                      updatedQuestions[index].question = e.target.value;
                      setQuestions(updatedQuestions);
                    }}
                  />

                  <div className="options-grid">
                    {question.options.map((option, optionIndex) => (
                      <label key={optionIndex}>
                        <input
                          type="radio"
                          name={`question-${question.id}`}
                          defaultChecked={optionIndex === 1}
                        />
                        <input
                          type="text"
                          value={option}
                          onChange={(e) => {
                            const updatedQuestions = [...questions];
                            updatedQuestions[index].options[optionIndex] = e.target.value;
                            setQuestions(updatedQuestions);
                          }}
                          placeholder={`Option ${optionIndex + 1}`}
                        />
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="assign-drive-box mx-7">
              <h3>Assign Assessment To Drive</h3>
              <select
                value={selectedDriveId}
                onChange={(e) => setSelectedDriveId(e.target.value)}
                className="border border-gray-300 rounded-lg mt-1"
              >
                <option value="">Select Drive</option>
                {drives.map(d => (
                  <option key={d.id} value={d.id}>{d.driveName}</option>
                ))}
              </select>
              <button
                type="button"
                className="assign-btn ml-3"
                onClick={() => {
                  if (!selectedDriveId) {
                    toast.error('Please select a drive first');
                    return;
                  }
                  toast.success('Assessment will be assigned upon publishing');
                }}
              >
                Assign Assessment
              </button>
            </div>

            <div className="panel-footer">
              <button
                className="draft-btn"
                onClick={() => setShowPanel(false)}
              >
                Cancel
              </button>
              <button
                className="publish-btn"
                onClick={publishAssessment}
              >
                Publish Test
              </button>
            </div>
          </div>
        )}

        {/* VIEW MODAL */}
        {dialogMode === "view" && selectedAssessment && (
          <div className="assessment-modal">
            <div className="assessment-modal-content">
              <h2 className="modal-title"> {selectedAssessment.title}</h2>
              <p><strong>Type:</strong> {selectedAssessment.type}</p>
              <p><strong>Difficulty:</strong> {selectedAssessment.difficulty}</p>
              <p><strong>Duration:</strong> {selectedAssessment.duration}</p>
              <p><strong>Candidates:</strong> {selectedAssessment.candidates}</p>
              <button
                className="cancel-btn"
                onClick={closeAssessmentDialog}
              >
                Close
              </button>
            </div>
          </div>
        )}

        {/* EDIT MODAL */}
        {dialogMode === "edit" && selectedAssessment && (
          <div className="assessment-modal">
            <div className="assessment-modal-content">
              <h2 className="edit-title"> Edit Assessment </h2>
              <form onSubmit={handleSaveAssessment} className="space-y-2">
                <input
                  className="border rounded-lg p-2 outline-none"
                  type="text"
                  value={editForm.title}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      title: e.target.value,
                    })
                  }
                  required
                />

                <select
                  className="border rounded-lg p-2 outline-none"
                  value={editForm.type}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      type: e.target.value,
                    })
                  }
                >
                  <option>Technical</option>
                  <option>Aptitude</option>
                  <option>Design</option>
                </select>

                <select
                  className="border rounded-lg p-2 outline-none"
                  value={editForm.difficulty}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      difficulty: e.target.value,
                    })
                  }
                >
                  <option>Easy</option>
                  <option>Medium</option>
                  <option>Hard</option>
                </select>

                <input
                  type="number"
                  value={editForm.duration}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      duration: e.target.value,
                    })
                  }
                  placeholder="Duration (mins)"
                  className="border rounded-lg p-2 outline-none"
                  required
                />

                <div className="edit-assessment-btn">
                  <button
                    className="save-btn"
                    type="submit"
                  >
                    Save Changes
                  </button>

                  <button
                    className="cancel-btn"
                    type="button"
                    onClick={closeAssessmentDialog}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* DELETE MODAL */}
        {dialogMode === "delete" && selectedAssessment && (
          <div className="assessment-modal">
            <div className="assessment-modal-content delete-modal">
              <h2 className="delete-title">Delete Assessment</h2>
              <h3 className="delete-assessment-name">{selectedAssessment.title}</h3>
              <p className="delete-text">Are you sure you want to delete this assessment?</p>
              <div className="delete-btn-group">
                <button
                  className="delete-confirm-btn"
                  onClick={handleConfirmDelete}
                >
                  Yes Delete
                </button>
                <button
                  className="cancel-btn"
                  onClick={closeAssessmentDialog}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Assessments;