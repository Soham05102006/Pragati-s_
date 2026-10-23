import React, { useState } from "react";
import { X, FileText, CheckCircle2, AlertCircle, Loader2, ArrowRight, ArrowLeft } from "lucide-react";
import api from "../../../services/api";

const PRESET_TEMPLATES = [
  {
    id: "tpl-react-hooks",
    title: "React Custom Hooks & State Architecture",
    subject: "Full Stack Web Development",
    totalMarks: 100,
    daysOffset: 7,
    submissionType: "both",
    description: "Refactor legacy components into reusable custom hooks (useAuth, useFetch). Write unit tests ensuring state predictability."
  },
  {
    id: "tpl-node-api",
    title: "RESTful API Implementation with JWT Auth",
    subject: "Backend Engineering",
    totalMarks: 100,
    daysOffset: 5,
    submissionType: "both",
    description: "Design and implement authenticated endpoints with rate limiting, input validation using Joi/Zod, and database transaction handling."
  },
  {
    id: "tpl-sql-schema",
    title: "PostgreSQL Database Normalization & Indexing",
    subject: "Database Systems",
    totalMarks: 50,
    daysOffset: 4,
    submissionType: "file",
    description: "Normalize the provided relational schema up to 3NF. Create foreign key constraints, composite indexes, and benchmark query execution times."
  }
];

export default function AssignAssignmentModal({ isOpen, onClose, student, onAssignmentSuccess }) {
  const [step, setStep] = useState(1); // 1 = Configure, 2 = Review, 3 = Confirmed
  const [selectedTemplateId, setSelectedTemplateId] = useState("");

  // Default due date = 7 days from now formatted YYYY-MM-DD
  const getDefaultDueDate = (days = 7) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().split("T")[0];
  };

  const [formData, setFormData] = useState({
    title: "",
    subject: student?.course || "Full Stack Web Development",
    dueDate: getDefaultDueDate(7),
    totalMarks: 100,
    submissionType: "both",
    description: ""
  });

  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [createdAssignment, setCreatedAssignment] = useState(null);

  if (!isOpen || !student) return null;

  const handleTemplateSelect = (templateId) => {
    setSelectedTemplateId(templateId);
    if (!templateId) return;

    const tpl = PRESET_TEMPLATES.find((t) => t.id === templateId);
    if (tpl) {
      setFormData({
        title: tpl.title,
        subject: tpl.subject,
        dueDate: getDefaultDueDate(tpl.daysOffset),
        totalMarks: tpl.totalMarks,
        submissionType: tpl.submissionType,
        description: tpl.description
      });
      setErrors({});
    }
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.title || formData.title.trim().length < 3) {
      newErrors.title = "Title must be at least 3 characters long.";
    }
    if (!formData.subject || formData.subject.trim().length < 2) {
      newErrors.subject = "Subject is required.";
    }
    if (!formData.dueDate) {
      newErrors.dueDate = "Due date is required.";
    } else {
      const selectedDate = new Date(formData.dueDate);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (selectedDate < today) {
        newErrors.dueDate = "Due date must be today or in the future.";
      }
    }
    if (!formData.totalMarks || Number(formData.totalMarks) <= 0) {
      newErrors.totalMarks = "Total marks must be a positive integer.";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleProceedToReview = (e) => {
    e.preventDefault();
    if (validate()) {
      setStep(2);
    }
  };

  const handleConfirmSubmit = async () => {
    setSubmitting(true);
    setErrors({});

    try {
      // Direct canonical student ID
      const canonicalStudentId = Number(student.id);

      const payload = {
        title: formData.title.trim(),
        subject: formData.subject.trim(),
        description: formData.description.trim() || undefined,
        dueDate: new Date(formData.dueDate).toISOString(),
        totalMarks: Number(formData.totalMarks),
        submissionType: formData.submissionType,
        status: "Open",
        studentId: Number.isInteger(canonicalStudentId) && canonicalStudentId > 0 ? canonicalStudentId : null
      };

      const res = await api.post("/assignments", payload);
      const saved = res.data?.data || res.data;
      setCreatedAssignment(saved);
      setStep(3);

      if (onAssignmentSuccess) {
        onAssignmentSuccess(saved);
      }
    } catch (err) {
      console.error("Failed to persist assignment:", err);
      const message =
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        "Failed to save assignment to database.";
      setErrors({ submit: message });
      setStep(1); // Return to form so user can correct
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetAndClose = () => {
    setStep(1);
    setSelectedTemplateId("");
    setErrors({});
    setCreatedAssignment(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4 select-none">
      <div
        onClick={handleResetAndClose}
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity duration-300 animate-fade-in"
      />

      <div className="relative z-10 flex w-full max-w-xl flex-col rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden animate-scale-in">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-800">
                {step === 3 ? "Assignment Assigned!" : "Assign Assignment to Mentee"}
              </h3>
              <p className="text-xs font-semibold text-slate-400 mt-0.5">
                Target Student: <strong className="text-slate-700">{student.name}</strong> (Canonical ID: {student.id})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleResetAndClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-600 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Global Error Banner */}
        {errors.submit && (
          <div className="mx-6 mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errors.submit}</span>
          </div>
        )}

        {/* STEP 1: CONFIGURATION FORM */}
        {step === 1 && (
          <form onSubmit={handleProceedToReview} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
            {/* Template Selector */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Select from Curated Template (Optional)
              </label>
              <select
                value={selectedTemplateId}
                onChange={(e) => handleTemplateSelect(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-2.5 text-xs font-semibold text-slate-700 outline-none focus:bg-white focus:border-blue-500 cursor-pointer"
              >
                <option value="">-- Custom Assignment --</option>
                {PRESET_TEMPLATES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title} ({t.totalMarks} Marks)
                  </option>
                ))}
              </select>
            </div>

            {/* Title */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Assignment Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="E.g. React Custom Hooks Refactoring"
                className={`w-full rounded-xl border p-2.5 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 ${
                  errors.title ? "border-rose-400 bg-rose-50/30" : "border-slate-200 bg-slate-50/30"
                }`}
              />
              {errors.title && <span className="text-[11px] font-bold text-rose-600">{errors.title}</span>}
            </div>

            {/* Subject and Marks Row */}
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Subject / Track <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.subject}
                  onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/30 p-2.5 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500"
                />
                {errors.subject && <span className="text-[11px] font-bold text-rose-600">{errors.subject}</span>}
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Total Marks <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  min="1"
                  max="1000"
                  value={formData.totalMarks}
                  onChange={(e) => setFormData({ ...formData, totalMarks: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/30 p-2.5 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500"
                />
                {errors.totalMarks && <span className="text-[11px] font-bold text-rose-600">{errors.totalMarks}</span>}
              </div>
            </div>

            {/* Due Date and Submission Type Row */}
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Due Date <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  value={formData.dueDate}
                  onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/30 p-2.5 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 cursor-pointer"
                />
                {errors.dueDate && <span className="text-[11px] font-bold text-rose-600">{errors.dueDate}</span>}
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Submission Format
                </label>
                <select
                  value={formData.submissionType}
                  onChange={(e) => setFormData({ ...formData, submissionType: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/30 p-2.5 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 cursor-pointer"
                >
                  <option value="both">Text & File Submission</option>
                  <option value="file">File Upload Only (ZIP/PDF)</option>
                  <option value="text">Text Response Only</option>
                </select>
              </div>
            </div>

            {/* Description / Instructions */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Instructions / Description
              </label>
              <textarea
                rows={3}
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Enter assignment requirements, GitHub starter repo URL, or deliverables..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/30 p-2.5 text-xs font-medium text-slate-700 outline-none focus:bg-white focus:border-blue-500 resize-none"
              />
            </div>

            {/* Footer Buttons */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={handleResetAndClose}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#004ac6] px-5 py-2 text-xs font-bold text-white hover:bg-blue-700 transition-colors shadow-sm cursor-pointer"
              >
                <span>Review Assignment</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>
        )}

        {/* STEP 2: REVIEW BEFORE SUBMISSION */}
        {step === 2 && (
          <div className="p-6 space-y-4">
            <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-4">
              <div className="text-[11px] font-extrabold uppercase tracking-widest text-blue-600 mb-2">
                Review Target Student
              </div>
              <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                <span>{student.name}</span>
                <span className="text-slate-500">{student.email}</span>
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Course: {student.course || "MERN Stack"} • Canonical ID: {student.id}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 space-y-2.5 text-xs">
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <span className="font-bold text-slate-400">Assignment Title:</span>
                <span className="font-extrabold text-slate-800">{formData.title}</span>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <span className="font-bold text-slate-400">Subject / Track:</span>
                <span className="font-extrabold text-slate-800">{formData.subject}</span>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <span className="font-bold text-slate-400">Total Marks:</span>
                <span className="font-extrabold text-blue-600">{formData.totalMarks} Marks</span>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <span className="font-bold text-slate-400">Due Date:</span>
                <span className="font-extrabold text-slate-800">{formData.dueDate}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-bold text-slate-400">Submission Mode:</span>
                <span className="font-extrabold text-slate-800 uppercase text-[10px] bg-slate-200 px-2 py-0.5 rounded">
                  {formData.submissionType}
                </span>
              </div>
              {formData.description && (
                <div className="pt-2 border-t border-slate-100">
                  <span className="font-bold text-slate-400 block mb-1">Instructions:</span>
                  <p className="text-slate-600 font-medium text-[11px] leading-relaxed bg-white p-2.5 rounded-lg border border-slate-150">
                    {formData.description}
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setStep(1)}
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Edit Details</span>
              </button>

              <button
                type="button"
                onClick={handleConfirmSubmit}
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-700 transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Saving to Database...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Confirm & Assign</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: SUCCESS STATE */}
        {step === 3 && (
          <div className="p-8 text-center space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 shadow-inner">
              <CheckCircle2 className="h-8 w-8" />
            </div>

            <div>
              <h4 className="text-base font-extrabold text-slate-800">
                Assignment Successfully Assigned!
              </h4>
              <p className="text-xs font-medium text-slate-500 mt-1 max-w-sm mx-auto">
                <strong>{formData.title}</strong> has been persisted to the database and linked to{" "}
                <strong>{student.name}</strong>.
              </p>
            </div>

            {createdAssignment && (
              <div className="mx-auto max-w-sm rounded-xl border border-emerald-150 bg-emerald-50/50 p-3.5 text-left text-xs space-y-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                  Database Record Details
                </div>
                <div className="font-semibold text-slate-700">
                  Assignment ID: <span className="font-mono text-emerald-700">{createdAssignment.id}</span>
                </div>
                <div className="font-semibold text-slate-700">
                  Assigned Student ID: <span className="font-mono text-emerald-700">{createdAssignment.studentId || student.id}</span>
                </div>
                <div className="font-semibold text-slate-700">
                  Due: <span className="text-slate-900">{new Date(formData.dueDate).toLocaleDateString()}</span>
                </div>
              </div>
            )}

            <div className="pt-4 flex justify-center gap-3">
              <button
                type="button"
                onClick={handleResetAndClose}
                className="rounded-xl bg-[#004ac6] px-6 py-2.5 text-xs font-bold text-white hover:bg-blue-700 transition-colors shadow-sm cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
