import { useEffect, useState } from "react";
import api from "../../../../../services/api";
import { useOutletContext } from "react-router-dom";
import { UserPlus, Briefcase } from "lucide-react";

/**
 * StudentNominationForm
 *
 * Props
 *   student       — the eligible_student object being nominated
 *   selectedDrive — full drive object (from DriveSelector) or null
 *   onClose       — close handler
 *   onSave        — async (nominationData) => void
 */
const StudentNominationForm = ({ student, selectedDrive, onClose, onSave }) => {
  // Fallback to light mode if useOutletContext is not available
  let outletContext = {};
  try {
    outletContext = useOutletContext ? (useOutletContext() || {}) : {};
  } catch (e) {
    outletContext = {};
  }
  const { darkMode = false } = outletContext || {};

  // When a drive is pre-selected, pre-fill and lock company/role/package
  const driveMode = !!selectedDrive;

  const [companies, setCompanies] = useState([]);
  const [companiesError, setCompaniesError] = useState("");

  useEffect(() => {
    if (driveMode) return;
    let active = true;
    api
      .get("/companies/list")
      .then((res) => {
        if (active) setCompanies(res.data?.data || []);
      })
      .catch(() => {
        if (active) setCompaniesError("Could not load companies.");
      });
    return () => { active = false; };
  }, [driveMode]);

  const [formData, setFormData] = useState({
    companyId: "",
    company: "",
    role: driveMode ? (selectedDrive?.role || "") : "",
    package: driveMode ? (selectedDrive?.package || "") : "",
    remarks: "",
  });

  const [errors, setErrors] = useState({});

  /* ── Validation ─────────────────────────────────────────────────── */
  const validate = () => {
    const e = {};
    if (!driveMode) {
      e.drive = "Select a placement drive at the top of the page before nominating.";
    }
    if (!driveMode && !formData.companyId) {
      e.company = "Company is required.";
    }
    if (!formData.role.trim()) {
      e.role = "Role is required.";
    } else if (formData.role.trim().length < 3) {
      e.role = "Role must be at least 3 characters.";
    }
    if (!formData.package) {
      e.package = "Package must be greater than 0.";
    } else if (!driveMode || !["not specified", "tbd"].includes(String(formData.package).trim().toLowerCase())) {
      const parsedPkg = parseFloat(String(formData.package).replace(/[^0-9.]/g, ""));
      if (Number.isNaN(parsedPkg) || parsedPkg <= 0) {
        e.package = "Package must be greater than 0.";
      }
    }
    if (formData.remarks.trim().length > 500) {
      e.remarks = "Remarks cannot exceed 500 characters.";
    }
    return e;
  };

  const handleNominate = () => {
    const e = validate();
    if (Object.keys(e).length > 0) {
      setErrors(e);
      return;
    }

    const resolvedCompanyId = driveMode
      ? (selectedDrive?.companyId ?? selectedDrive?.company_id ?? null)
      : Number(formData.companyId);
    const resolvedStudentId = student?.student_id || student?.id;

    const nomination = {
      // frontend validation fields
      company: driveMode ? selectedDrive.company : formData.company || "",
      role: driveMode ? (selectedDrive?.role || formData.role || "") : formData.role,
      package: driveMode ? (selectedDrive?.package ?? formData.package ?? "") : formData.package,
      remarks: formData.remarks,
      driveMode,
      // API fields
      student_id: resolvedStudentId,
      studentId: resolvedStudentId,
      company_id: resolvedCompanyId,
      companyId: resolvedCompanyId,
      company_name: driveMode ? selectedDrive?.company || "" : formData.company || "",
      companyName: driveMode ? selectedDrive?.company || "" : formData.company || "",
      drive_id: driveMode ? selectedDrive?.id : null,
      driveId: driveMode ? selectedDrive?.id : null,
    };

    if (onSave) onSave(nomination);
  };

  /* ── Shared input styles ────────────────────────────────────────── */
  const inputCls = (field) =>
    `w-full rounded-xl border px-4 py-3 text-sm outline-none transition ${
      errors[field]
        ? "border-red-500 focus:border-red-500"
        : darkMode
        ? "border-[#1F2A3D] bg-[#030407] focus:border-[#1558C9] text-white"
        : "border-slate-300 bg-white focus:border-[#1558C9] text-slate-800"
    }`;

  const labelCls = `mb-1.5 block text-sm font-medium`;

  return (
    <div
      className={`mx-auto w-full max-w-5xl rounded-3xl border shadow-xl ${
        darkMode ? "border-[#1F2A3D] bg-[#0D1119] text-white" : "border-slate-200 bg-white text-slate-800"
      }`}
    >
      {/* ── Header ─────────────────────────────────────────────────── */}
      <div
        className={`flex items-center gap-3 border-b px-8 py-6 ${
          darkMode ? "border-[#1F2A3D]" : "border-slate-200"
        }`}
      >
        <div
          className={`rounded-2xl p-3 ${
            darkMode ? "bg-[#1558C9]/10 text-[#8FB4F5]" : "bg-blue-100 text-[#1558C9]"
          }`}
        >
          <UserPlus size={24} />
        </div>
        <div>
          <h2 className="text-2xl font-bold">Student Nomination Form</h2>
          <p className={`mt-1 text-sm ${darkMode ? "text-slate-400" : "text-slate-500"}`}>
            {driveMode
              ? `Nominating for ${selectedDrive?.company || "Drive"} — ${selectedDrive?.role || ""}`
              : "Nominate an eligible student for a placement opportunity."}
          </p>
        </div>
      </div>

      <div className="space-y-8 p-8">
        {/* ── Drive banner (when drive is pre-selected) ───────────── */}
        {driveMode && (
          <div
            className={`flex items-start gap-4 rounded-2xl border p-5 ${
              darkMode ? "border-[#8FB4F5]/20 bg-[#1558C9]/5" : "border-blue-200 bg-blue-50"
            }`}
          >
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${
                darkMode ? "bg-[#1558C9]/15 text-[#8FB4F5]" : "bg-blue-100 text-[#1558C9]"
              }`}
            >
              {selectedDrive?.company?.charAt(0)?.toUpperCase() || "D"}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold">{selectedDrive?.company || "Drive"}</p>
              <div
                className={`mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs ${
                  darkMode ? "text-slate-400" : "text-slate-500"
                }`}
              >
                <span className="flex items-center gap-1">
                  <Briefcase size={11} /> {selectedDrive?.role || "—"}
                </span>
                {selectedDrive?.package && (
                  <span className="font-semibold text-[#1558C9]">{selectedDrive.package}</span>
                )}
                {selectedDrive?.driveDate && (
                  <span>
                    Drive:{" "}
                    {new Date(selectedDrive.driveDate).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                )}
                {selectedDrive?.eligibility?.cgpa && (
                  <span>Min CGPA: {selectedDrive.eligibility.cgpa}</span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ── Student Information ─────────────────────────────────── */}
        <div>
          <h3 className="mb-4 text-base font-semibold">Student Information</h3>
          <div
            className={`rounded-2xl border p-5 ${
              darkMode ? "border-[#1F2A3D] bg-[#030407]" : "border-slate-200 bg-slate-50"
            }`}
          >
            <div className="flex items-center gap-4">
              <div
                className={`flex h-14 w-14 items-center justify-center rounded-2xl text-xl font-bold ${
                  darkMode ? "bg-[#1558C9]/10 text-[#8FB4F5]" : "bg-blue-100 text-[#1558C9]"
                }`}
              >
                {student?.name?.charAt(0)?.toUpperCase() || "S"}
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="truncate text-lg font-bold">{student?.name}</h4>
                <p className={`mt-0.5 text-sm ${darkMode ? "text-slate-400" : "text-slate-500"}`}>
                  {student?.enrollmentNo}
                </p>
              </div>
            </div>

            <div className={`my-4 border-t ${darkMode ? "border-[#1F2A3D]" : "border-slate-200"}`} />

            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {[
                { label: "Department", value: student?.department },
                { label: "Batch", value: student?.batch },
                { label: "CGPA", value: student?.cgpa },
                { label: "Email", value: student?.email },
              ].map(({ label, value }) => (
                <div key={label}>
                  <p
                    className={`text-[10px] uppercase tracking-wider ${
                      darkMode ? "text-slate-500" : "text-slate-400"
                    }`}
                  >
                    {label}
                  </p>
                  <p className="mt-1.5 truncate text-sm font-semibold">{value || "—"}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {errors.drive && <p className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">{errors.drive}</p>}

        {/* ── Nomination Details ──────────────────────────────────── */}
        <div>
          <h3 className="mb-4 text-base font-semibold">Nomination Details</h3>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Company — locked when drive mode */}
            {!driveMode && (
              <div>
                <label className={labelCls}>Company *</label>
                <select
                  value={formData.companyId}
                  onChange={(e) => {
                    const picked = companies.find((c) => String(c.id) === e.target.value);
                    setFormData((p) => ({ ...p, companyId: e.target.value, company: picked?.name || "" }));
                  }}
                  className={inputCls("company")}
                >
                  <option value="">Select a company</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                {companiesError && <p className="mt-1 text-xs text-red-500">{companiesError}</p>}
                {errors.company && (
                  <p className="mt-1 text-xs text-red-500">{errors.company}</p>
                )}
              </div>
            )}

            {/* Role */}
            <div>
              <label className={labelCls}>Job Role *</label>
              {driveMode ? (
                <div
                  className={`flex h-[46px] items-center rounded-xl border px-4 text-sm font-medium ${
                    darkMode
                      ? "border-[#1F2A3D] bg-[#030407] text-slate-300"
                      : "border-slate-200 bg-slate-50 text-slate-700"
                  }`}
                >
                  {selectedDrive?.role || "—"}
                </div>
              ) : (
                <input
                  type="text"
                  value={formData.role}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, role: e.target.value }))
                  }
                  placeholder="e.g. Software Engineer"
                  className={inputCls("role")}
                />
              )}
              {errors.role && (
                <p className="mt-1 text-xs text-red-500">{errors.role}</p>
              )}
            </div>

            {/* Package */}
            <div>
              <label className={labelCls}>Package (LPA) *</label>
              {driveMode && selectedDrive?.package ? (
                <div
                  className={`flex h-[46px] items-center rounded-xl border px-4 text-sm font-medium ${
                    darkMode
                      ? "border-[#1F2A3D] bg-[#030407] text-slate-300"
                      : "border-slate-200 bg-slate-50 text-slate-700"
                  }`}
                >
                  {selectedDrive?.package}
                </div>
              ) : (
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={formData.package}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, package: e.target.value }))
                  }
                  placeholder="e.g. 12"
                  className={inputCls("package")}
                />
              )}
              {errors.package && (
                <p className="mt-1 text-xs text-red-500">{errors.package}</p>
              )}
            </div>

            {/* Status — always read-only */}
            <div>
              <label className={labelCls}>Status</label>
              <div
                className={`flex h-[46px] items-center rounded-xl border px-4 ${
                  darkMode ? "border-[#1F2A3D] bg-[#030407]" : "border-slate-200 bg-slate-50"
                }`}
              >
                <span className="rounded-full bg-[#1558C9]/10 px-3 py-1 text-xs font-semibold text-[#8FB4F5]">
                  Nominated
                </span>
              </div>
            </div>
          </div>

          {/* Remarks */}
          <div className="mt-5">
            <label className={labelCls}>Remarks (optional)</label>
            <textarea
              rows={3}
              value={formData.remarks}
              onChange={(e) =>
                setFormData((p) => ({ ...p, remarks: e.target.value }))
              }
              placeholder="Any additional notes…"
              className={`${inputCls("remarks")} resize-none`}
            />
            {errors.remarks && (
              <p className="mt-1 text-xs text-red-500">{errors.remarks}</p>
            )}
          </div>
        </div>

        {/* ── Actions ─────────────────────────────────────────────── */}
        <div
          className={`flex items-center justify-end gap-4 border-t pt-6 ${
            darkMode ? "border-[#1F2A3D]" : "border-slate-200"
          }`}
        >
          <button
            type="button"
            onClick={onClose}
            className={`rounded-xl border px-6 py-3 text-sm font-medium transition cursor-pointer ${
              darkMode
                ? "border-[#1F2A3D] text-gray-300 hover:bg-[#030407]"
                : "border-slate-300 text-slate-700 hover:bg-slate-100"
            }`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleNominate}
            className="rounded-xl bg-[#1558C9] px-6 py-3 text-sm font-medium text-white transition hover:bg-[#1249A8] active:scale-[0.98] cursor-pointer shadow-lg"
          >
            Nominate Student
          </button>
        </div>
      </div>
    </div>
  );
};

export default StudentNominationForm;