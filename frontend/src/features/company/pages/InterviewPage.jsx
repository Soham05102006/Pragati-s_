

import { useState, useRef, useEffect } from "react";

import { createPortal } from "react-dom";

import toast from "react-hot-toast";

import { useLocation, useNavigate } from "react-router-dom";

import {

  FiPlus,

  FiSearch,

  FiFilter,

  FiCalendar,

  FiClock,

  FiVideo,

  FiX,

  FiMoreVertical,

  FiEdit2,

  FiTrash2,

  FiUser,

  FiChevronDown,

  FiZap,

  FiMail,

} from "react-icons/fi";



import "./../styles/interviews.css";

import { useCompanyInterviews } from "../hooks/useCompanyInterviews";

import { useCandidates } from "../candidates/hooks/useCandidates";



/* =========================================================

   CONSTANTS AND HELPERS

========================================================= */



const ROUND_TYPES = [

  "Technical Round 1",

  "Technical Round 2",

  "HR Round",

  "Managerial Round",

];



const STATUS_FILTERS = ["Scheduled", "Completed", "Cancelled"];

const RESULT_OPTIONS = ["Pass", "Fail"];

const EDIT_RESULT_OPTIONS = ["Pending", "Pass", "Fail"];



// Convert API status values into display values.

const normalizeStatus = (value) => {

  const normalized = String(value || "Scheduled")

    .trim()

    .toLowerCase()

    .replace(/[_-]+/g, " ");



  return (

    STATUS_FILTERS.find(

      (status) => status.toLowerCase() === normalized

    ) || "Scheduled"

  );

};



// Convert display status into the lowercase API format

// used by the interviews list hook.

const toApiStatus = (value) =>

  String(value || "Scheduled")

    .trim()

    .toLowerCase()

    .replace(/[\s-]+/g, "_");



const normalizeResult = (value) => {

  const normalized = String(value || "Pending").trim().toLowerCase();



  if (normalized === "pass") return "Pass";

  if (normalized === "fail") return "Fail";



  return "Pending";

};



const generateRandomMeetLink = () =>

  `https://meet.google.com/meet-${Math.random()

    .toString(36)

    .substring(2, 7)}-${Math.random()

    .toString(36)

    .substring(2, 7)}`;



const getLocalDateString = (date = new Date()) => {

  const year = date.getFullYear();

  const month = String(date.getMonth() + 1).padStart(2, "0");

  const day = String(date.getDate()).padStart(2, "0");



  return `${year}-${month}-${day}`;

};



const isPastDateTime = (date, time) => {

  if (!date || !time) return false;



  const selectedDateTime = new Date(`${date}T${time}`);



  return (

    Number.isNaN(selectedDateTime.getTime()) ||

    selectedDateTime <= new Date()

  );

};



const getErrorMessage = (error, fallback) =>

  error?.response?.data?.error ||

  error?.response?.data?.message ||

  error?.message ||

  fallback;



const getCandidateName = (candidate) =>

  candidate?.name ||

  candidate?.candidateName ||

  candidate?.fullName ||

  "Unknown Candidate";



/* =========================================================

   SCHEDULE INTERVIEW MODAL

========================================================= */



const ScheduleModal = ({

  onClose,

  onSubmit,

  candidatesList = [],

  loadingCandidates = false,

}) => {

  const [form, setForm] = useState({

    candidate: "",

    interviewer: "Priya Sharma",

    date: "",

    time: "",

    roundType: "Technical Round 1",

    meetingLink: "",

    autoNotify: true,

    notes: "",

  });



  const [isSubmitting, setIsSubmitting] = useState(false);



  const handleChange = (e) => {

    const { name, value, type, checked } = e.target;



    setForm((prev) => ({

      ...prev,

      [name]: type === "checkbox" ? checked : value,

    }));

  };



  const handleAutoGenerateLink = () => {

    setForm((prev) => ({

      ...prev,

      meetingLink: generateRandomMeetLink(),

    }));



    toast.success("Placeholder meeting link generated");

  };



  const handleSubmit = async (e) => {

    e.preventDefault();



    if (!form.candidate) {

      toast.error("Please select a candidate");

      return;

    }



    if (!form.interviewer.trim()) {

      toast.error("Please enter the interviewer name");

      return;

    }



    if (!form.date || !form.time) {

      toast.error("Please select the interview date and time");

      return;

    }



    if (isPastDateTime(form.date, form.time)) {

      toast.error("Please select a future date and time");

      return;

    }



    if (

      form.meetingLink.trim() &&

      !/^https?:\/\/.+/i.test(form.meetingLink.trim())

    ) {

      toast.error("Please enter a valid meeting URL");

      return;

    }



    setIsSubmitting(true);



    try {

      await onSubmit(form);

      onClose();

    } catch {

      // Keep the modal open when scheduling fails.

    } finally {

      setIsSubmitting(false);

    }

  };



  useEffect(() => {

    const handler = (e) => {

      if (e.key === "Escape" && !isSubmitting) {

        onClose();

      }

    };



    window.addEventListener("keydown", handler);



    return () => window.removeEventListener("keydown", handler);

  }, [onClose, isSubmitting]);



  return (

    <div

      className="modal-overlay"

      onClick={(e) =>

        e.target === e.currentTarget &&

        !isSubmitting &&

        onClose()

      }

    >

      <div

        className="modal-box schedule-modal"

        role="dialog"

        aria-modal="true"

        aria-labelledby="modal-title"

      >

        <div className="modal-header">

          <div>

            <h2 id="modal-title">Schedule Interview</h2>

            <p className="modal-subtitle">

              Add the interview details and notify your candidate.

            </p>

          </div>



          <button

            type="button"

            className="modal-close"

            onClick={onClose}

            disabled={isSubmitting}

            aria-label="Close modal"

          >

            <FiX size={20} />

          </button>

        </div>



        <form onSubmit={handleSubmit}>

          <div className="modal-body">

            <div className="form-group">

              <label htmlFor="candidate">Candidate *</label>



              <div className="select-wrap">

                <FiUser size={16} className="select-icon" />



                <select

                  id="candidate"

                  name="candidate"

                  className="form-control"

                  value={form.candidate}

                  onChange={handleChange}

                  required

                  disabled={loadingCandidates || isSubmitting}

                >

                  <option value="">

                    {loadingCandidates

                      ? "Loading candidates..."

                      : "Select a candidate"}

                  </option>



                  {candidatesList.map((candidate) => (

                    <option

                      key={candidate.id}

                      value={candidate.id}

                    >

                      {getCandidateName(candidate)} -{" "}

                      {candidate.college || "College"} (

                      {candidate.status || "Active"})

                    </option>

                  ))}

                </select>



                <FiChevronDown

                  size={16}

                  className="chevron-icon"

                />

              </div>



              {!loadingCandidates &&

                candidatesList.length === 0 && (

                  <p className="form-helper-text">

                    No candidates are available. Add candidates

                    before scheduling an interview.

                  </p>

                )}

            </div>



            <div className="form-group">

              <label htmlFor="interviewer">Interviewer *</label>



              <input

                id="interviewer"

                name="interviewer"

                className="form-control"

                value={form.interviewer}

                onChange={handleChange}

                placeholder="Enter interviewer name"

                required

                disabled={isSubmitting}

              />

            </div>



            <div className="form-row">

              <div className="form-group">

                <label htmlFor="date">Interview Date *</label>



                <div className="input-wrap">

                  <FiCalendar

                    size={16}

                    className="input-icon"

                  />



                  <input

                    id="date"

                    type="date"

                    name="date"

                    className="form-control"

                    min={getLocalDateString()}

                    value={form.date}

                    onChange={handleChange}

                    required

                    disabled={isSubmitting}

                  />

                </div>

              </div>



              <div className="form-group">

                <label htmlFor="time">Interview Time *</label>



                <div className="input-wrap">

                  <FiClock

                    size={16}

                    className="input-icon"

                  />



                  <input

                    id="time"

                    type="time"

                    name="time"

                    className="form-control"

                    value={form.time}

                    onChange={handleChange}

                    required

                    disabled={isSubmitting}

                  />

                </div>

              </div>

            </div>



            <div className="form-group">

              <label htmlFor="roundType">Interview Round *</label>



              <div className="select-wrap">

                <select

                  id="roundType"

                  name="roundType"

                  className="form-control"

                  value={form.roundType}

                  onChange={handleChange}

                  disabled={isSubmitting}

                >

                  {ROUND_TYPES.map((round) => (

                    <option key={round} value={round}>

                      {round}

                    </option>

                  ))}

                </select>



                <FiChevronDown

                  size={16}

                  className="chevron-icon"

                />

              </div>

            </div>



            <div className="form-group">

              <div className="meeting-link-label">

                <label htmlFor="meetingLink">Meeting Link</label>



                <button

                  type="button"

                  className="btn-auto-generate"

                  onClick={handleAutoGenerateLink}

                  disabled={isSubmitting}

                  title="Generate a placeholder meeting URL"

                >

                  <FiZap size={13} />

                  Generate link

                </button>

              </div>



              <div className="input-wrap">

                <FiVideo

                  size={16}

                  className="input-icon"

                />



                <input

                  id="meetingLink"

                  type="url"

                  name="meetingLink"

                  className="form-control"

                  placeholder="https://meet.google.com/..."

                  value={form.meetingLink}

                  onChange={handleChange}

                  disabled={isSubmitting}

                />

              </div>



              <p className="form-helper-text">

                The generated link is only a placeholder. It does

                not create a real meeting.

              </p>

            </div>



            <div className="form-group checkbox-group">

              <label className="checkbox-label">

                <input

                  type="checkbox"

                  name="autoNotify"

                  checked={form.autoNotify}

                  onChange={handleChange}

                  disabled={isSubmitting}

                />



                <span className="checkbox-text">

                  <FiMail size={14} />

                  Automatically notify the candidate by email

                </span>

              </label>

            </div>



            <div className="form-group">

              <label htmlFor="notes">Additional Notes</label>



              <textarea

                id="notes"

                name="notes"

                className="form-control textarea"

                rows={3}

                placeholder="Add topics to cover or other interview details..."

                value={form.notes}

                onChange={handleChange}

                disabled={isSubmitting}

              />

            </div>

          </div>



          <div className="modal-footer">

            <button

              type="button"

              className="btn-cancel"

              onClick={onClose}

              disabled={isSubmitting}

            >

              Cancel

            </button>



            <button

              type="submit"

              className="btn-submit"

              disabled={

                isSubmitting ||

                loadingCandidates ||

                candidatesList.length === 0

              }

            >

              {isSubmitting

                ? "Scheduling..."

                : "Schedule Interview"}

            </button>

          </div>

        </form>

      </div>

    </div>

  );

};



/* =========================================================

   EDIT INTERVIEW MODAL

========================================================= */



const EditInterviewModal = ({

  interview,

  onClose,

  onSave,

}) => {

  const scheduledDate = interview.scheduledAt

    ? new Date(interview.scheduledAt)

    : null;



  const hasValidDate =

    scheduledDate &&

    !Number.isNaN(scheduledDate.getTime());



  const initialDate = hasValidDate

    ? getLocalDateString(scheduledDate)

    : "";



  const initialTime = hasValidDate

    ? `${String(scheduledDate.getHours()).padStart(2, "0")}:${String(

        scheduledDate.getMinutes()

      ).padStart(2, "0")}`

    : "";



  const [form, setForm] = useState({

    date: initialDate,

    time: initialTime,

    round: interview.round || "Technical Round 1",

    status: normalizeStatus(interview.status),

    result: normalizeResult(interview.result),

  });



  const [isSaving, setIsSaving] = useState(false);



  const handleChange = (e) => {

    const { name, value } = e.target;



    setForm((prev) => ({

      ...prev,

      [name]: value,

    }));

  };



  const handleSubmit = async (e) => {

    e.preventDefault();



    if (!form.date || !form.time) {

      toast.error("Please select the interview date and time");

      return;

    }



    if (

      form.status === "Scheduled" &&

      isPastDateTime(form.date, form.time)

    ) {

      toast.error(

        "Please select a future date and time for a scheduled interview"

      );

      return;

    }



    setIsSaving(true);



    try {

      await onSave({ ...form });

      onClose();

    } catch {

      // Keep the modal open when updating fails.

    } finally {

      setIsSaving(false);

    }

  };



  useEffect(() => {

    const handler = (e) => {

      if (e.key === "Escape" && !isSaving) {

        onClose();

      }

    };



    window.addEventListener("keydown", handler);



    return () => window.removeEventListener("keydown", handler);

  }, [onClose, isSaving]);



  return (

    <div

      className="modal-overlay"

      onClick={(e) =>

        e.target === e.currentTarget &&

        !isSaving &&

        onClose()

      }

    >

      <div

        className="modal-box edit-interview-modal"

        role="dialog"

        aria-modal="true"

        aria-labelledby="edit-modal-title"

      >

        <div className="modal-header">

          <div>

            <h2 id="edit-modal-title">Edit Interview</h2>

            <p className="modal-subtitle">

              Update the schedule, round, status and result.

            </p>

          </div>



          <button

            type="button"

            className="modal-close"

            onClick={onClose}

            disabled={isSaving}

            aria-label="Close modal"

          >

            <FiX size={20} />

          </button>

        </div>



        <form onSubmit={handleSubmit}>

          <div className="modal-body">

            <div className="form-group">

              <label htmlFor="edit-candidate">Candidate</label>



              <input

                id="edit-candidate"

                className="form-control"

                value={interview.candidate || ""}

                disabled

              />

            </div>



            <div className="form-row">

              <div className="form-group">

                <label htmlFor="edit-date">Date *</label>



                <input

                  id="edit-date"

                  type="date"

                  name="date"

                  className="form-control"

                  value={form.date}

                  onChange={handleChange}

                  required

                  disabled={isSaving}

                />

              </div>



              <div className="form-group">

                <label htmlFor="edit-time">Time *</label>



                <input

                  id="edit-time"

                  type="time"

                  name="time"

                  className="form-control"

                  value={form.time}

                  onChange={handleChange}

                  required

                  disabled={isSaving}

                />

              </div>

            </div>



            <div className="form-group">

              <label htmlFor="edit-round">Interview Round</label>



              <div className="select-wrap">

                <select

                  id="edit-round"

                  name="round"

                  className="form-control"

                  value={form.round}

                  onChange={handleChange}

                  disabled={isSaving}

                >

                  {ROUND_TYPES.map((round) => (

                    <option key={round} value={round}>

                      {round}

                    </option>

                  ))}

                </select>



                <FiChevronDown

                  size={16}

                  className="chevron-icon"

                />

              </div>

            </div>



            <div className="form-row edit-status-result-row">

              <div className="form-group">

                <label htmlFor="edit-status">Change Status</label>



                <div className="select-wrap">

                  <select

                    id="edit-status"

                    name="status"

                    className="form-control"

                    value={form.status}

                    onChange={handleChange}

                    disabled={isSaving}

                  >

                    {STATUS_FILTERS.map((status) => (

                      <option key={status} value={status}>

                        {status}

                      </option>

                    ))}

                  </select>



                  <FiChevronDown

                    size={16}

                    className="chevron-icon"

                  />

                </div>

              </div>



              <div className="form-group">

                <label htmlFor="edit-result">Change Result</label>



                <div className="select-wrap">

                  <select

                    id="edit-result"

                    name="result"

                    className="form-control"

                    value={form.result}

                    onChange={handleChange}

                    disabled={isSaving}

                  >

                    {EDIT_RESULT_OPTIONS.map((result) => (

                      <option key={result} value={result}>

                        {result}

                      </option>

                    ))}

                  </select>



                  <FiChevronDown

                    size={16}

                    className="chevron-icon"

                  />

                </div>

              </div>

            </div>

          </div>



          <div className="modal-footer edit-interview-footer">

            <button

              type="button"

              className="btn-cancel"

              onClick={onClose}

              disabled={isSaving}

            >

              Cancel

            </button>



            <button

              type="submit"

              className="btn-submit"

              disabled={isSaving}

            >

              {isSaving ? "Saving..." : "Save Changes"}

            </button>

          </div>

        </form>

      </div>

    </div>

  );

};



/* =========================================================

   CANCEL INTERVIEW CONFIRMATION MODAL

========================================================= */



const DeleteConfirmModal = ({

  interview,

  onClose,

  onConfirm,

  isDeleting,

}) => {

  useEffect(() => {

    const handler = (e) => {

      if (e.key === "Escape" && !isDeleting) {

        onClose();

      }

    };



    window.addEventListener("keydown", handler);



    return () => window.removeEventListener("keydown", handler);

  }, [onClose, isDeleting]);



  return (

    <div

      className="modal-overlay"

      onClick={(e) =>

        e.target === e.currentTarget &&

        !isDeleting &&

        onClose()

      }

    >

      <div

        className="modal-box confirmation-modal"

        role="dialog"

        aria-modal="true"

        aria-labelledby="delete-modal-title"

      >

        <div className="modal-header">

          <div>

            <h2 id="delete-modal-title">Cancel Interview</h2>

            <p className="modal-subtitle">

              This action cannot be undone.

            </p>

          </div>



          <button

            type="button"

            className="modal-close"

            onClick={onClose}

            disabled={isDeleting}

            aria-label="Close modal"

          >

            <FiX size={20} />

          </button>

        </div>



        <div className="modal-body">

          <p>

            Are you sure you want to cancel the interview with{" "}

            <strong>{interview.candidate}</strong> for{" "}

            <strong>{interview.round}</strong> on{" "}

            <strong>{interview.date}</strong>?

          </p>

        </div>



        <div className="modal-footer">

          <button

            type="button"

            className="btn-cancel"

            onClick={onClose}

            disabled={isDeleting}

          >

            Keep Interview

          </button>



          <button

            type="button"

            className="btn-submit btn-danger"

            onClick={onConfirm}

            disabled={isDeleting}

          >

            {isDeleting

              ? "Cancelling..."

              : "Yes, Cancel Interview"}

          </button>

        </div>

      </div>

    </div>

  );

};



/* =========================================================

   FEEDBACK AND RESULT MODAL

========================================================= */



const FeedbackModal = ({

  interview,

  onClose,

  onSave,

}) => {

  const [form, setForm] = useState({

    result:

      normalizeResult(interview.result) === "Pending"

        ? "Pass"

        : normalizeResult(interview.result),

    rating: 4,

    strengths: "",

    improvements: "",

    comments: "",

  });



  const [isSaving, setIsSaving] = useState(false);



  const handleChange = (e) => {

    const { name, value } = e.target;



    setForm((prev) => ({

      ...prev,

      [name]: value,

    }));

  };



  const handleSubmit = async (e) => {

    e.preventDefault();



    setIsSaving(true);



    try {

      await onSave({

        ...form,

        rating: Number(form.rating),

      });



      onClose();

    } catch {

      // Keep the modal open when saving fails.

    } finally {

      setIsSaving(false);

    }

  };



  useEffect(() => {

    const handler = (e) => {

      if (e.key === "Escape" && !isSaving) {

        onClose();

      }

    };



    window.addEventListener("keydown", handler);



    return () => window.removeEventListener("keydown", handler);

  }, [onClose, isSaving]);



  return (

    <div

      className="modal-overlay"

      onClick={(e) =>

        e.target === e.currentTarget &&

        !isSaving &&

        onClose()

      }

    >

      <div

        className="modal-box feedback-modal"

        role="dialog"

        aria-modal="true"

        aria-labelledby="feedback-modal-title"

      >

        <div className="modal-header">

          <div>

            <h2 id="feedback-modal-title">

              Interview Feedback

            </h2>



            <p className="modal-subtitle">

              Record the candidate's performance and final result.

            </p>

          </div>



          <button

            type="button"

            className="modal-close"

            onClick={onClose}

            disabled={isSaving}

            aria-label="Close modal"

          >

            <FiX size={20} />

          </button>

        </div>



        <form onSubmit={handleSubmit}>

          <div className="modal-body">

            <div className="form-group">

              <label>Candidate</label>



              <input

                className="form-control"

                value={interview.candidate || ""}

                disabled

              />

            </div>



            <div className="form-row">

              <div className="form-group">

                <label>Interviewer</label>



                <input

                  className="form-control"

                  value={interview.interviewer || "Unassigned"}

                  disabled

                />

              </div>



              <div className="form-group">

                <label>Round</label>



                <input

                  className="form-control"

                  value={interview.round || ""}

                  disabled

                />

              </div>

            </div>



            <div className="form-group">

              <label>Result Decision *</label>



              <div className="feedback-chips">

                {RESULT_OPTIONS.map((option) => (

                  <label

                    key={option}

                    className={`feedback-chip ${

                      form.result === option ? "active" : ""

                    }`}

                  >

                    <input

                      type="radio"

                      name="result"

                      value={option}

                      checked={form.result === option}

                      onChange={handleChange}

                      disabled={isSaving}

                    />



                    {option}

                  </label>

                ))}

              </div>

            </div>



            <div className="form-group">

              <label htmlFor="rating">Candidate Rating</label>



              <div className="select-wrap">

                <select

                  id="rating"

                  name="rating"

                  className="form-control"

                  value={form.rating}

                  onChange={handleChange}

                  disabled={isSaving}

                >

                  {[5, 4, 3, 2, 1].map((value) => (

                    <option key={value} value={value}>

                      {value} / 5

                    </option>

                  ))}

                </select>



                <FiChevronDown

                  size={16}

                  className="chevron-icon"

                />

              </div>

            </div>



            <div className="form-group">

              <label htmlFor="strengths">Strengths</label>



              <textarea

                id="strengths"

                name="strengths"

                className="form-control textarea"

                rows={2}

                placeholder="Key strengths observed during the interview..."

                value={form.strengths}

                onChange={handleChange}

                disabled={isSaving}

              />

            </div>



            <div className="form-group">

              <label htmlFor="improvements">

                Areas for Improvement

              </label>



              <textarea

                id="improvements"

                name="improvements"

                className="form-control textarea"

                rows={2}

                placeholder="Areas the candidate should improve..."

                value={form.improvements}

                onChange={handleChange}

                disabled={isSaving}

              />

            </div>



            <div className="form-group">

              <label htmlFor="comments">

                Additional Comments

              </label>



              <textarea

                id="comments"

                name="comments"

                className="form-control textarea"

                rows={3}

                placeholder="Additional feedback or recommendation..."

                value={form.comments}

                onChange={handleChange}

                disabled={isSaving}

              />

            </div>

          </div>



          <div className="modal-footer">

            <button

              type="button"

              className="btn-cancel"

              onClick={onClose}

              disabled={isSaving}

            >

              Cancel

            </button>



            <button

              type="submit"

              className="btn-submit"

              disabled={isSaving}

            >

              {isSaving ? "Submitting..." : "Submit Feedback"}

            </button>

          </div>

        </form>

      </div>

    </div>

  );

};



/* =========================================================

   ACTIONS DROPDOWN

========================================================= */



const ActionsCell = ({

  onEdit,

  onDelete,

  onFeedback,

  onNotifyCandidate,

}) => {

  const [open, setOpen] = useState(false);



  const [menuPosition, setMenuPosition] = useState({

    top: 0,

    left: 0,

  });



  const buttonRef = useRef(null);

  const menuRef = useRef(null);



  const updateMenuPosition = () => {

    if (!buttonRef.current) return;



    const rect = buttonRef.current.getBoundingClientRect();

    const menuWidth = 190;

    const menuHeight = 190;

    const gap = 5;



    let top = rect.bottom + gap;



    if (top + menuHeight > window.innerHeight - 8) {

      top = rect.top - menuHeight - gap;

    }



    top = Math.max(8, top);



    const left = Math.max(

      8,

      Math.min(

        rect.right - menuWidth,

        window.innerWidth - menuWidth - 8

      )

    );



    setMenuPosition({ top, left });

  };



  useEffect(() => {

    if (!open) return;



    updateMenuPosition();



    const handleOutsideClick = (e) => {

      if (

        menuRef.current?.contains(e.target) ||

        buttonRef.current?.contains(e.target)

      ) {

        return;

      }



      setOpen(false);

    };



    const handleKeyDown = (e) => {

      if (e.key === "Escape") {

        setOpen(false);

      }

    };



    const handlePositionUpdate = () => {

      updateMenuPosition();

    };



    document.addEventListener("mousedown", handleOutsideClick);

    document.addEventListener("keydown", handleKeyDown);

    window.addEventListener("scroll", handlePositionUpdate, true);

    window.addEventListener("resize", handlePositionUpdate);



    return () => {

      document.removeEventListener("mousedown", handleOutsideClick);

      document.removeEventListener("keydown", handleKeyDown);

      window.removeEventListener(

        "scroll",

        handlePositionUpdate,

        true

      );

      window.removeEventListener("resize", handlePositionUpdate);

    };

  }, [open]);



  const handleAction = (callback) => {

    setOpen(false);

    callback();

  };



  return (

    <div className="interview-actions-cell">

      <button

        ref={buttonRef}

        type="button"

        className="action-btn"

        onClick={() => {

          if (!open) {

            updateMenuPosition();

          }



          setOpen((prev) => !prev);

        }}

        aria-label="More interview actions"

        aria-expanded={open}

      >

        <FiMoreVertical size={18} />

      </button>



      {open &&

        createPortal(

          <div

            ref={menuRef}

            className="action-dropdown interviews-action-menu"

            style={{

              position: "fixed",

              top: `${menuPosition.top}px`,

              left: `${menuPosition.left}px`,

              width: "190px",

              zIndex: 9999,

            }}

          >

            <button

              type="button"

              onClick={() => handleAction(onEdit)}

            >

              <FiEdit2 size={14} />

              Edit

            </button>



            <button

              type="button"

              onClick={() => handleAction(onFeedback)}

            >

              <FiUser size={14} />

              Submit Feedback

            </button>



            <button

              type="button"

              onClick={() => handleAction(onNotifyCandidate)}

            >

              <FiMail size={14} />

              Notify Candidate

            </button>



            <button

              type="button"

              className="danger"

              onClick={() => handleAction(onDelete)}

            >

              <FiTrash2 size={14} />

              Cancel Interview

            </button>

          </div>,

          document.body

        )}

    </div>

  );

};



/* =========================================================

   INTERVIEWS TABLE

========================================================= */



/* =========================================================
   MOBILE INTERVIEW CARDS - PHONE VIEW ONLY
========================================================= */

const MobileInterviewCards = ({
  interviews,
  onEdit,
  onDelete,
  onFeedback,
  onNotifyCandidate,
}) => {
  return (
    <div className="mobile-interview-cards">
      {interviews.map((item) => {
        const status = normalizeStatus(item.status);
        const result = normalizeResult(item.result);
        const initials =
          item.initials ||
          (item.candidate || "NA")
            .split(" ")
            .map((part) => part[0])
            .join("")
            .slice(0, 2)
            .toUpperCase();

        return (
          <article className="mobile-interview-card" key={item.id}>
            <div className="mobile-interview-card-header">
              <div className="mobile-interview-candidate">
                <div className={`avatar ${item.avatarClass || ""}`}>
                  {initials}
                </div>
                <div className="mobile-interview-candidate-info">
                  <h3>{item.candidate || "Unknown Candidate"}</h3>
                  <span>Interview Candidate</span>
                </div>
              </div>
              <ActionsCell
                onEdit={() => onEdit(item)}
                onDelete={() => onDelete(item.id)}
                onFeedback={() => onFeedback(item)}
                onNotifyCandidate={() => onNotifyCandidate(item)}
              />
            </div>

            <div className="mobile-interview-badges">
              <span className={`round-badge ${(item.round || "").toLowerCase().replace(/\s+/g, "-")}`}>
                {item.round || "—"}
              </span>
              <span className={`status-badge ${status.toLowerCase().replace(/\s+/g, "-")}`}>
                {status}
              </span>
              <span className={`result-badge ${result.toLowerCase()}`}>
                {result}
              </span>
            </div>

            <div className="mobile-interview-details">
              <div className="mobile-interview-detail">
                <span>DATE</span>
                <p><FiCalendar size={14} /> {item.date || "—"}</p>
              </div>
              <div className="mobile-interview-detail">
                <span>TIME</span>
                <p><FiClock size={14} /> {item.time || "—"}</p>
              </div>
              <div className="mobile-interview-detail mobile-interview-interviewer">
                <span>INTERVIEWER</span>
                <p><FiUser size={14} /> {item.interviewer || "Unassigned"}</p>
              </div>
            </div>

            <div className="mobile-interview-card-actions">
              <button type="button" onClick={() => onFeedback(item)}>Feedback</button>
              <button type="button" onClick={() => onEdit(item)}>Edit</button>
            </div>
          </article>
        );
      })}
    </div>
  );
};


const InterviewsTable = ({

  interviews,

  onEdit,

  onDelete,

  onFeedback,

  onNotifyCandidate,

}) => {

  return (

    <div className="interviews-table-wrap">

      <table className="interviews-table">

        <thead>

          <tr>

            <th>Candidate</th>

            <th>Interviewer</th>

            <th>Date</th>

            <th>Time</th>

            <th>Round</th>

            <th>Status</th>

            <th>Result</th>

            <th>Actions</th>

          </tr>

        </thead>



        <tbody>

          {interviews.map((row) => {

            const statusClass = (row.status || "")

              .toLowerCase()

              .replace(/\s+/g, "-");



            const resultClass = (

              row.result || "pending"

            ).toLowerCase();



            const initials =

              row.initials ||

              (row.candidate || "NA")

                .split(" ")

                .map((part) => part[0])

                .join("")

                .slice(0, 2)

                .toUpperCase();



            return (

              <tr key={row.id}>

                <td>

                  <div className="candidate-cell">

                    <div

                      className={`avatar ${row.avatarClass || ""}`}

                    >

                      {initials}

                    </div>



                    <span className="candidate-name">

                      {row.candidate || "Unknown Candidate"}

                    </span>

                  </div>

                </td>



                <td>{row.interviewer || "Unassigned"}</td>



                <td>

                  <div className="date-cell">

                    <FiCalendar size={14} />

                    {row.date || "—"}

                  </div>

                </td>



                <td>

                  <div className="time-cell">

                    <FiClock size={14} />

                    {row.time || "—"}

                  </div>

                </td>



                <td>

                  <span

                    className={`round-badge ${

                      (row.round || "")

                        .toLowerCase()

                        .replace(/\s+/g, "-")

                    }`}

                  >

                    {row.round || "—"}

                  </span>

                </td>



                <td>

                  <span className={`status-badge ${statusClass}`}>

                    {row.status || "Unknown"}

                  </span>

                </td>



                <td>

                  <span className={`result-badge ${resultClass}`}>

                    {row.result || "Pending"}

                  </span>

                </td>



                <td>

                  <ActionsCell

                    onEdit={() => onEdit(row)}

                    onFeedback={() => onFeedback(row)}

                    onNotifyCandidate={() =>

                      onNotifyCandidate(row)

                    }

                    onDelete={() => onDelete(row.id)}

                  />

                </td>

              </tr>

            );

          })}

        </tbody>

      </table>

    </div>

  );

};



/* =========================================================

   MAIN INTERVIEW PAGE

========================================================= */



const InterviewPage = () => {

  const location = useLocation();

  const navigate = useNavigate();



  const shouldOpenScheduleInterview = Boolean(

    location.state?.openScheduleInterview

  );



  const {

    interviews = [],

    loading: loadingInterviews,

    error: errorInterviews,

    scheduleInterview,

    submitFeedback,

    updateResult,

    updateInterview,

    deleteInterview,

    notifyCandidate,

  } = useCompanyInterviews();



  const {

    candidates: candidatesList = [],

    loading: loadingCandidates,

  } = useCandidates();



  const [search, setSearch] = useState("");

  const [statusFilter, setStatusFilter] = useState("");

  const [roundFilter, setRoundFilter] = useState("");

  const [openFilter, setOpenFilter] = useState(null);



  const [showModal, setShowModal] = useState(

    shouldOpenScheduleInterview

  );



  const [editingInterview, setEditingInterview] = useState(null);

  const [feedbackInterview, setFeedbackInterview] = useState(null);

  const [deletingInterview, setDeletingInterview] = useState(null);

  const [isDeleting, setIsDeleting] = useState(false);



  /* Open schedule modal when navigated from another page. */

  useEffect(() => {

    if (!shouldOpenScheduleInterview) return;



    setShowModal(true);



    navigate(location.pathname, {

      replace: true,

      state: null,

    });

  }, [

    shouldOpenScheduleInterview,

    navigate,

    location.pathname,

  ]);



  /* Close filters when clicking outside. */

  useEffect(() => {

    const handleOutsideClick = (event) => {

      if (

        !event.target.closest(".interviews-filter-wrap")

      ) {

        setOpenFilter(null);

      }

    };



    document.addEventListener("mousedown", handleOutsideClick);



    return () => {

      document.removeEventListener(

        "mousedown",

        handleOutsideClick

      );

    };

  }, []);



  /* Search and filter interviews. */

  const filtered = interviews.filter((interview) => {

    const query = search.trim().toLowerCase();



    const candidate = (

      interview.candidate || ""

    ).toLowerCase();



    const interviewer = (

      interview.interviewer || ""

    ).toLowerCase();



    const round = (

      interview.round || ""

    ).toLowerCase();



    const status = (

      interview.status || ""

    ).toLowerCase();



    const matchesSearch =

      !query ||

      candidate.includes(query) ||

      interviewer.includes(query) ||

      round.includes(query) ||

      status.includes(query);



    const matchesStatus =

      !statusFilter ||

      normalizeStatus(interview.status) === statusFilter;



    const matchesRound =

      !roundFilter ||

      interview.round === roundFilter;



    return (

      matchesSearch &&

      matchesStatus &&

      matchesRound

    );

  });



  /* =======================================================

     SCHEDULE INTERVIEW

  ======================================================= */



  const handleSchedule = async (form) => {

    try {

      await scheduleInterview({

        candidateId: Number(form.candidate),

        interviewer: form.interviewer.trim(),

        interviewerName: form.interviewer.trim(),

        round: form.roundType,

        date: form.date,

        time: form.time,

        meetingLink: form.meetingLink.trim(),

        autoNotify: form.autoNotify,

        notes: form.notes.trim(),

      });



      // The hook already refreshes the interview list.

      toast.success("Interview scheduled successfully");

    } catch (error) {

      toast.error(

        getErrorMessage(

          error,

          "Failed to schedule interview"

        )

      );



      throw error;

    }

  };



  /* =======================================================

     NOTIFY CANDIDATE

  ======================================================= */



  const handleNotifyCandidate = async (interview) => {

    try {

      const response = await notifyCandidate(interview.id);



      toast.success(

        response?.message ||

          "Notification email sent successfully"

      );

    } catch (error) {

      toast.error(

        getErrorMessage(

          error,

          "Failed to send notification"

        )

      );

    }

  };



  /* =======================================================

     SAVE FEEDBACK AND RESULT

  ======================================================= */



  const handleSaveFeedback = async (feedback) => {

    try {

      const commentsText = [

        `Strengths: ${feedback.strengths || "N/A"}`,

        `Improvements: ${feedback.improvements || "N/A"}`,

        `Notes: ${feedback.comments || "N/A"}`,

        `Rating: ${feedback.rating}/5`,

      ].join(". ");



      await submitFeedback(

        feedbackInterview.id,

        commentsText

      );



      await updateResult(

        feedbackInterview.id,

        feedback.result.toUpperCase()

      );



      // updateResult refreshes the list through the hook.

      toast.success(

        "Interview feedback and result saved successfully"

      );



      setFeedbackInterview(null);

    } catch (error) {

      toast.error(

        getErrorMessage(

          error,

          "Failed to save interview feedback"

        )

      );



      throw error;

    }

  };



  /* =======================================================

     OPEN CANCEL CONFIRMATION

  ======================================================= */



  const handleDelete = (id) => {

    const interview = interviews.find(

      (item) => String(item.id) === String(id)

    );



    if (interview) {

      setDeletingInterview(interview);

    }

  };



  /* =======================================================

     CONFIRM INTERVIEW CANCELLATION

  ======================================================= */



  const confirmDelete = async () => {

    if (!deletingInterview || isDeleting) return;



    setIsDeleting(true);



    try {

      await deleteInterview(deletingInterview.id);



      // The hook refreshes the list after deletion.

      toast.success("Interview cancelled successfully");



      setDeletingInterview(null);

    } catch (error) {

      toast.error(

        getErrorMessage(

          error,

          "Failed to cancel interview"

        )

      );

    } finally {

      setIsDeleting(false);

    }

  };



  /* =======================================================

     SAVE EDITED INTERVIEW

  ======================================================= */



  const handleSaveEdit = async (updatedFields) => {

    if (!editingInterview?.id) {

      toast.error("Interview information is missing");

      throw new Error("Interview ID is missing");

    }



    try {

      const {

        result,

        date,

        time,

        status,

        round,

      } = updatedFields;



      const currentResult = normalizeResult(

        editingInterview.result

      );



      const currentStatus = normalizeStatus(

        editingInterview.status

      );



      const newStatus = normalizeStatus(status);



      /*

       * IMPORTANT:

       * Status is explicitly included in the PUT payload.

       * It is converted to lowercase underscore format:

       * Scheduled -> scheduled

       * Completed -> completed

       * Cancelled -> cancelled

       *

       * This matches the lowercase status values handled

       * by the interviews list hook.

       */

      const updatePayload = {

        date,

        time,

        round,

        status: toApiStatus(newStatus),

      };



      await updateInterview(

        editingInterview.id,

        updatePayload

      );



      /*

       * Update result separately only when it has changed.

       * The result endpoint uses uppercase values.

       */

      if (result !== currentResult) {

        await updateResult(

          editingInterview.id,

          result.toUpperCase()

        );

      }



      toast.success(

        "Interview details updated successfully"

      );



      setEditingInterview(null);

    } catch (error) {

      toast.error(

        getErrorMessage(

          error,

          "Failed to update interview"

        )

      );



      throw error;

    }

  };



  /* =======================================================

     CLEAR FILTERS

  ======================================================= */



  const clearFilters = () => {

    setSearch("");

    setStatusFilter("");

    setRoundFilter("");

    setOpenFilter(null);

  };



  const hasActiveFilters = Boolean(

    search.trim() ||

    statusFilter ||

    roundFilter

  );



  /* =======================================================

     INITIAL LOADING

  ======================================================= */



  if (loadingInterviews && interviews.length === 0) {

    return (

      <div className="interviews-loading">

        <div className="interviews-loading-spinner" />

        <p>Loading interviews...</p>

      </div>

    );

  }



  /* =======================================================

     PAGE UI

  ======================================================= */

  // Hero stats (existing data se)

  const totalInterviews = interviews.length;

  const scheduledCount = interviews.filter(

    (item) => item.status === "Scheduled"

  ).length;

  const completedCount = interviews.filter(

    (item) => item.status === "Completed"

  ).length;



  return (

    <div className="interviews-page">

      {errorInterviews && (

        <div className="interviews-error">

          {errorInterviews}

        </div>

      )}



      {/* HERO HEADER */}

      <div className="interviews-header">

        <div className="interviews-header-text">

          <span className="hero-badge">

            <FiCalendar size={14} /> Interview center

          </span>

          <h1>Interviews</h1>

          <p>

            Schedule and manage candidate interviews

          </p>





          <button

            type="button"

            className="btn-schedule"

            onClick={() => setShowModal(true)}

          >

            <FiPlus size={16} />

            Schedule Interview

          </button>

        </div>



        <div className="hero-stats">

          <div className="hero-stat">

            <strong>{totalInterviews}</strong>

            <span>Total interviews</span>

          </div>

          <div className="hero-stat">

            <strong>{scheduledCount}</strong>

            <span>Scheduled</span>

          </div>

          <div className="hero-stat">

            <strong>{completedCount}</strong>

            <span>Completed</span>

          </div>

        </div>

      </div>



      <div className="interviews-card">

        {/* SEARCH AND FILTER TOOLBAR */}

        <div className="interviews-toolbar">

          <div className="interviews-search-wrap">

            <FiSearch size={16} />



            <input

              type="text"

              placeholder="Search interviews..."

              value={search}

              onChange={(e) => setSearch(e.target.value)}

              aria-label="Search interviews"

            />



            {search && (

              <button

                type="button"

                className="search-clear-btn"

                onClick={() => setSearch("")}

                aria-label="Clear search"

              >

                <FiX size={15} />

              </button>

            )}

          </div>



          {/* STATUS FILTER */}

          <div className="interviews-filter-wrap">

            <button

              type="button"

              className={`filter-btn ${

                statusFilter ? "filter-active" : ""

              }`}

              onClick={() =>

                setOpenFilter((current) =>

                  current === "status" ? null : "status"

                )

              }

              aria-expanded={openFilter === "status"}

            >

              <FiFilter size={14} />

              <span>{statusFilter || "Status"}</span>

              <FiChevronDown size={14} />

            </button>



            {openFilter === "status" && (

              <div className="interviews-filter-dropdown">

                <button

                  type="button"

                  className={`interviews-filter-option ${

                    !statusFilter ? "active" : ""

                  }`}

                  onClick={() => {

                    setStatusFilter("");

                    setOpenFilter(null);

                  }}

                >

                  All Statuses

                </button>



                {STATUS_FILTERS.map((status) => (

                  <button

                    type="button"

                    key={status}

                    className={`interviews-filter-option ${

                      statusFilter === status ? "active" : ""

                    }`}

                    onClick={() => {

                      setStatusFilter(status);

                      setOpenFilter(null);

                    }}

                  >

                    {status}

                  </button>

                ))}

              </div>

            )}

          </div>



          {/* ROUND FILTER */}

          <div className="interviews-filter-wrap">

            <button

              type="button"

              className={`filter-btn ${

                roundFilter ? "filter-active" : ""

              }`}

              onClick={() =>

                setOpenFilter((current) =>

                  current === "round" ? null : "round"

                )

              }

              aria-expanded={openFilter === "round"}

            >

              <FiFilter size={14} />

              <span>{roundFilter || "Round Type"}</span>

              <FiChevronDown size={14} />

            </button>



            {openFilter === "round" && (

              <div className="interviews-filter-dropdown round-filter-dropdown">

                <button

                  type="button"

                  className={`interviews-filter-option ${

                    !roundFilter ? "active" : ""

                  }`}

                  onClick={() => {

                    setRoundFilter("");

                    setOpenFilter(null);

                  }}

                >

                  All Rounds

                </button>



                {ROUND_TYPES.map((round) => (

                  <button

                    type="button"

                    key={round}

                    className={`interviews-filter-option ${

                      roundFilter === round ? "active" : ""

                    }`}

                    onClick={() => {

                      setRoundFilter(round);

                      setOpenFilter(null);

                    }}

                  >

                    {round}

                  </button>

                ))}

              </div>

            )}

          </div>



          {/* CLEAR FILTERS */}

          {hasActiveFilters && (

            <button

              type="button"

              className="clear-filters-btn"

              onClick={clearFilters}

            >

              <FiX size={14} />

              Clear filters

            </button>

          )}

        </div>



        {/* INTERVIEW TABLE */}

        {filtered.length > 0 ? (
          <>
            {/* Desktop and tablet: keep the original table */}
            <div className="interviews-desktop-view">
              <InterviewsTable
                interviews={filtered}
                onEdit={setEditingInterview}
                onDelete={handleDelete}
                onFeedback={setFeedbackInterview}
                onNotifyCandidate={handleNotifyCandidate}
              />
            </div>

            {/* Phone only: assessment-style interview cards */}
            <div className="interviews-mobile-view">
              <MobileInterviewCards
                interviews={filtered}
                onEdit={setEditingInterview}
                onDelete={handleDelete}
                onFeedback={setFeedbackInterview}
                onNotifyCandidate={handleNotifyCandidate}
              />
            </div>
          </>
        ) : (

          <div className="interviews-empty-state">

            <div className="interviews-empty-icon">

              <FiCalendar size={28} />

            </div>



            <h3>

              {hasActiveFilters

                ? "No matching interviews"

                : "No interviews scheduled"}

            </h3>



            <p>

              {hasActiveFilters

                ? "Try changing your search or filters."

                : "Schedule an interview to get started."}

            </p>



            {hasActiveFilters ? (

              <button

                type="button"

                className="btn-cancel"

                onClick={clearFilters}

              >

                Clear filters

              </button>

            ) : (

              <button

                type="button"

                className="btn-schedule"

                onClick={() => setShowModal(true)}

              >

                <FiPlus size={16} />

                Schedule Interview

              </button>

            )}

          </div>

        )}

      </div>



      {/* SCHEDULE INTERVIEW MODAL */}

      {showModal && (

        <ScheduleModal

          candidatesList={candidatesList}

          loadingCandidates={loadingCandidates}

          onClose={() => setShowModal(false)}

          onSubmit={handleSchedule}

        />

      )}



      {/* EDIT INTERVIEW MODAL */}

      {editingInterview && (

        <EditInterviewModal

          interview={editingInterview}

          onClose={() => setEditingInterview(null)}

          onSave={handleSaveEdit}

        />

      )}



      {/* CANCEL INTERVIEW MODAL */}

      {deletingInterview && (

        <DeleteConfirmModal

          interview={deletingInterview}

          onClose={() =>

            !isDeleting && setDeletingInterview(null)

          }

          onConfirm={confirmDelete}

          isDeleting={isDeleting}

        />

      )}



      {/* FEEDBACK MODAL */}

      {feedbackInterview && (

        <FeedbackModal

          interview={feedbackInterview}

          onClose={() => setFeedbackInterview(null)}

          onSave={handleSaveFeedback}

        />

      )}

    </div>

  );

};



export default InterviewPage;
