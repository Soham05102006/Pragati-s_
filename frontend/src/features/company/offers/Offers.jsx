import "./Offers.css";
import { createPortal } from "react-dom";
import { useState, useEffect, useRef, useMemo } from "react";
import toast from "react-hot-toast";
import api from "../../../services/api";

import {
  FiSearch,
  FiFilter,
  FiFileText,
  FiCalendar,
  FiMoreVertical,
  FiRefreshCw,
} from "react-icons/fi";

import {
  Eye,
  Pencil,
  Trash2,
  X,
  Download,
  RotateCcw,
  FileText,
} from "lucide-react";

const OFFER_STATUSES = ["Accepted", "Pending", "Sent", "Declined"];

const getCandidateName = (offer) =>
  offer?.name || offer?.candidateName || "Candidate";

const getInitials = (name = "Candidate") =>
  name
    .trim()
    .split(/\s+/)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

const normalizeStatus = (status) => {
  const value = String(status || "Pending").toLowerCase();
  return OFFER_STATUSES.find((item) => item.toLowerCase() === value) || "Pending";
};

const toDateInput = (value) => {
  if (!value) return "";

  if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return value;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const formatDate = (value) => {
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const normalizeOffer = (offer) => ({
  ...offer,
  name: getCandidateName(offer),
  initials: getInitials(getCandidateName(offer)),
  status: normalizeStatus(offer.status),
  package: offer.package ?? offer.salary ?? "",
  joining: toDateInput(
    offer.joining || offer.joiningDate || offer.joining_date
  ),
  role: offer.role || offer.jobTitle || offer.position || "—",
});

/* ---------- Header (same design as TrainingHeader) ---------- */

const OffersHeader = ({ total, accepted, pending, onGenerate }) => {
  const stats = [
    { label: "Total offers", value: total },
    { label: "Accepted", value: accepted },
    { label: "Pending", value: pending },
  ].filter((item) => typeof item.value === "number");

  return (
    <div
      className="
        relative mb-6 overflow-hidden rounded-3xl
        bg-gradient-to-r from-indigo-600 via-[#6d5df0] to-violet-600
        px-5 py-7 sm:px-8 sm:py-8
        shadow-lg shadow-indigo-600/20
        dark:border dark:border-indigo-900
        dark:from-[#1e1b4b] dark:via-[#2e2a7a] dark:to-[#3b1d6e]
        dark:shadow-black/30
      "
    >
      {/* dotted pattern */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 dark:opacity-60"
        style={{
          backgroundImage:
            "radial-gradient(rgba(255,255,255,0.16) 1.5px, transparent 1.5px)",
          backgroundSize: "22px 22px",
        }}
      />

      <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        {/* Left: title */}
        <div className="min-w-0">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/15 px-3 py-1.5">
            <FileText size={14} className="text-white" />
            <span className="text-xs font-semibold text-white">
              Offer center
            </span>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Offer Management
          </h1>

          <p className="mt-2 max-w-xl text-sm leading-6 text-white/85">
            Track, manage, and review candidate offers.
          </p>

          <button
            type="button"
            onClick={onGenerate}
            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/15 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-white/25"
          >
            <FileText size={16} />
            Generate offer
          </button>
        </div>

        {/* Right: stat boxes */}
        {stats.length > 0 && (
          <div className="flex shrink-0 gap-3">
            {stats.map((item) => (
              <div
                key={item.label}
                className="min-w-[110px] flex-1 rounded-2xl border border-white/25 bg-white/15 px-4 py-4 text-center sm:flex-none sm:px-5"
              >
                <strong className="block text-3xl font-extrabold leading-tight text-white">
                  {item.value}
                </strong>
                <span className="text-xs font-medium text-white/80">
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

/* ---------- Modal components ---------- */

const Modal = ({ children, onClose, className = "" }) => {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  return (
    <div
      className="offers-modal-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={`offers-modal ${className}`}
        onMouseDown={(event) => event.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
};

const ModalHeader = ({ title, subtitle, onClose }) => (
  <div className="offers-modal-header">
    <div>
      <h2>{title}</h2>
      <p>{subtitle}</p>
    </div>
    <button
      type="button"
      className="offers-icon-btn"
      onClick={onClose}
      aria-label="Close modal"
    >
      <X size={19} />
    </button>
  </div>
);

const ModalFooter = ({ children }) => (
  <div className="offers-modal-footer">{children}</div>
);

const FormField = ({ label, error, children, required = false }) => (
  <div className="offers-form-field">
    <label>
      {label} {required && <span className="required-mark">*</span>}
    </label>
    {children}
    {error && <span className="offers-field-error">{error}</span>}
  </div>
);

const OfferActionsMenu = ({
  offer,
  onView,
  onEdit,
  onDownload,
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
    const menuWidth = 180;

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

  const runAction = (callback) => {
    setOpen(false);
    callback(offer);
  };

  return (
    <div className="offer-actions-wrapper">
      <button
        ref={buttonRef}
        type="button"
        className="offer-menu-btn"
        aria-label="Offer actions"
        aria-expanded={open}
        onClick={() => {
          if (!open) updateMenuPosition();
          setOpen((previous) => !previous);
        }}
      >
        <FiMoreVertical size={19} />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            className="offer-dropdown-menu"
            style={{
              position: "fixed",
              top: menuPosition.top,
              left: menuPosition.left,
              width: 180,
              zIndex: 9999,
            }}
          >
            <button onClick={() => runAction(onView)}>
              <Eye size={15} /> View offer
            </button>
            <button onClick={() => runAction(onEdit)}>
              <Pencil size={15} /> Edit offer
            </button>
            <button onClick={() => runAction(onDownload)}>
              <Download size={15} /> Download offer
            </button>
            <div className="offer-dropdown-divider" />
            <button
              className="danger-action"
              onClick={() => runAction(onDelete)}
            >
              <Trash2 size={15} /> Delete offer
            </button>
          </div>,
          document.body
        )}
    </div>
  );
};

const ViewOfferModal = ({ offer, onClose, onDownload }) => (
  <Modal onClose={onClose}>
    <ModalHeader
      title="Offer details"
      subtitle="View candidate offer information"
      onClose={onClose}
    />

    <div className="offers-modal-body">
      <div className="offer-candidate-profile">
        <div className="offer-avatar offer-avatar-large">
          {offer.initials || getInitials(offer.name)}
        </div>
        <div>
          <span className="offers-field-label">Candidate name</span>
          <h3>{offer.name}</h3>
        </div>
      </div>

      <div className="offer-details-grid">
        <div className="offer-detail">
          <span className="offers-field-label">Role</span>
          <strong>{offer.role || "—"}</strong>
        </div>
        <div className="offer-detail">
          <span className="offers-field-label">Package</span>
          <strong>{offer.package || "—"}</strong>
        </div>
        <div className="offer-detail">
          <span className="offers-field-label">Status</span>
          <span className={`status-badge ${offer.status.toLowerCase()}`}>
            {offer.status}
          </span>
        </div>
        <div className="offer-detail">
          <span className="offers-field-label">Joining date</span>
          <strong>{formatDate(offer.joining)}</strong>
        </div>
      </div>
    </div>

    <ModalFooter>
      <button className="offers-btn offers-btn-secondary" onClick={onClose}>
        Close
      </button>
      <button
        className="offers-btn offers-btn-primary"
        onClick={() => onDownload(offer)}
      >
        <Download size={16} /> Download offer
      </button>
    </ModalFooter>
  </Modal>
);

const EditOfferModal = ({ offer, onClose, onSave, saving }) => {
  const [form, setForm] = useState({
    name: offer.name || "",
    role: offer.role || "",
    package: offer.package || "",
    status: offer.status || "Pending",
    joining: toDateInput(offer.joining),
  });

  const [errors, setErrors] = useState({});

  const updateField = (field, value) => {
    setForm((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: "" }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    const nextErrors = {};

    if (!form.name.trim()) nextErrors.name = "Candidate name is required";
    if (!form.role.trim()) nextErrors.role = "Role is required";
    if (!form.package.trim()) nextErrors.package = "Package is required";
    if (!form.status) nextErrors.status = "Select an offer status";
    if (!form.joining) nextErrors.joining = "Joining date is required";

    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }

    onSave({
      ...offer,
      name: form.name.trim(),
      role: form.role.trim(),
      package: form.package.trim(),
      status: form.status,
      joining: form.joining,
      initials: getInitials(form.name),
    });
  };

  return (
    <Modal onClose={onClose} className="offers-form-modal">
      <form onSubmit={handleSubmit}>
        <ModalHeader
          title="Edit offer"
          subtitle="Update the candidate's offer information"
          onClose={onClose}
        />

        <div className="offers-modal-body offers-form-grid">
          <FormField label="Candidate name">
            <input value={form.name} readOnly />
          </FormField>

          <FormField label="Role" required error={errors.role}>
            <input
              value={form.role}
              onChange={(e) => updateField("role", e.target.value)}
              placeholder="Enter job role"
            />
          </FormField>

          <FormField label="Package" required error={errors.package}>
            <input
              value={form.package}
              onChange={(e) => updateField("package", e.target.value)}
              placeholder="Example: 8 LPA"
            />
          </FormField>

          <FormField label="Status" required error={errors.status}>
            <select
              value={form.status}
              onChange={(e) => updateField("status", e.target.value)}
            >
              {OFFER_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Joining date" required error={errors.joining}>
            <input
              type="date"
              value={form.joining}
              onChange={(e) => updateField("joining", e.target.value)}
            />
          </FormField>
        </div>

        <ModalFooter>
          <button
            type="button"
            className="offers-btn offers-btn-secondary"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="offers-btn offers-btn-primary"
            disabled={saving}
          >
            {saving ? "Saving..." : "Save changes"}
          </button>
        </ModalFooter>
      </form>
    </Modal>
  );
};

const CreateOfferModal = ({ onClose, onSave, saving }) => {
  const [candidates, setCandidates] = useState([]);
  const [loadingCandidates, setLoadingCandidates] = useState(true);
  const [candidateError, setCandidateError] = useState("");
  const [form, setForm] = useState({
    candidateId: "",
    package: "",
    status: "Pending",
    joining: "",
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    let active = true;

    const loadCandidates = async () => {
      try {
        setLoadingCandidates(true);
        setCandidateError("");

        const response = await api.get("/v1/company/candidates");
        const data =
          response.data?.data || response.data?.candidates || [];

        if (active) setCandidates(Array.isArray(data) ? data : []);
      } catch (error) {
        console.error("Candidate loading failed:", error);
        if (active) {
          setCandidateError("Unable to load candidates. Please try again.");
          toast.error("Failed to load candidates");
        }
      } finally {
        if (active) setLoadingCandidates(false);
      }
    };

    loadCandidates();

    return () => {
      active = false;
    };
  }, []);

  const updateField = (field, value) => {
    setForm((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: "" }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    const nextErrors = {};
    if (!form.candidateId) nextErrors.candidateId = "Select a candidate";
    if (!form.package.trim()) nextErrors.package = "Package is required";
    if (!form.status) nextErrors.status = "Select a status";

    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }

    onSave({
      candidateId: form.candidateId,
      package: form.package.trim(),
      status: form.status,
      joining: form.joining,
    });
  };

  return (
    <Modal onClose={onClose} className="offers-form-modal">
      <form onSubmit={handleSubmit}>
        <ModalHeader
          title="Generate offer"
          subtitle="Create a new candidate offer"
          onClose={onClose}
        />

        <div className="offers-modal-body offers-form-grid">
          <FormField label="Candidate" required error={errors.candidateId}>
            {loadingCandidates ? (
              <div className="offers-input-message">Loading candidates...</div>
            ) : candidateError ? (
              <div className="offers-input-message offers-error-text">
                {candidateError}
                <button
                  type="button"
                  className="offers-text-btn"
                  onClick={() => window.location.reload()}
                >
                  Reload
                </button>
              </div>
            ) : (
              <select
                value={form.candidateId}
                onChange={(e) => updateField("candidateId", e.target.value)}
              >
                <option value="">Select candidate</option>
                {candidates.map((candidate) => {
                  const id =
                    candidate.id ??
                    candidate.studentId ??
                    candidate.student_id;
                  const name =
                    candidate.name || candidate.candidateName || "Candidate";

                  return (
                    <option key={id} value={id}>
                      {name} ({candidate.email || candidate.college || "Applied"})
                    </option>
                  );
                })}
              </select>
            )}
          </FormField>

          <FormField label="Package" required error={errors.package}>
            <input
              value={form.package}
              onChange={(e) => updateField("package", e.target.value)}
              placeholder="Example: 8 LPA"
            />
          </FormField>

          <FormField label="Status" required error={errors.status}>
            <select
              value={form.status}
              onChange={(e) => updateField("status", e.target.value)}
            >
              {OFFER_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Joining date">
            <input
              type="date"
              value={form.joining}
              onChange={(e) => updateField("joining", e.target.value)}
            />
          </FormField>
        </div>

        <ModalFooter>
          <button
            type="button"
            className="offers-btn offers-btn-secondary"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="offers-btn offers-btn-primary"
            disabled={saving || loadingCandidates || candidates.length === 0}
          >
            {saving ? "Generating..." : "Generate offer"}
          </button>
        </ModalFooter>
      </form>
    </Modal>
  );
};

const DeleteOfferModal = ({ offer, onClose, onDelete, deleting }) => (
  <Modal onClose={onClose} className="offers-delete-modal">
    <div className="offers-modal-body">
      <div className="offers-delete-icon">
        <Trash2 size={23} />
      </div>
      <h2>Delete offer?</h2>
      <p>
        Are you sure you want to delete the offer for{" "}
        <strong>{offer.name}</strong>? This action cannot be undone.
      </p>
    </div>

    <ModalFooter>
      <button
        className="offers-btn offers-btn-secondary"
        onClick={onClose}
        disabled={deleting}
      >
        Cancel
      </button>
      <button
        className="offers-btn offers-btn-danger"
        onClick={onDelete}
        disabled={deleting}
      >
        {deleting ? "Deleting..." : "Delete offer"}
      </button>
    </ModalFooter>
  </Modal>
);

/* ---------- Mobile cards (phone view only) ---------- */

const OfferMobileCards = ({ offers, onView, onEdit, onDownload, onDelete }) => (
  <div className="p-3 space-y-3">
    {offers.map((offer) => (
      <div
        key={offer.id}
        className="rounded-2xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-[#162033] p-4"
      >
        <div className="flex items-start gap-3">
          <div className="offer-avatar shrink-0">{offer.initials}</div>

          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold break-words">{offer.name}</p>
            <p className="text-xs opacity-70 break-all mt-0.5">
              {offer.email || "Candidate"}
            </p>
          </div>

          <OfferActionsMenu
            offer={offer}
            onView={onView}
            onEdit={onEdit}
            onDownload={onDownload}
            onDelete={onDelete}
          />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-gray-100 dark:border-slate-700/70 pt-3">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider opacity-60">
              Role
            </p>
            <p className="mt-0.5 text-sm font-medium break-words">{offer.role}</p>
          </div>

          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider opacity-60">
              Package
            </p>
            <p className="mt-0.5 text-sm font-medium break-words">
              {offer.package || "—"}
            </p>
          </div>

          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider opacity-60">
              Status
            </p>
            <div className="mt-1">
              <span className={`status-badge ${offer.status.toLowerCase()}`}>
                <span className="status-dot" />
                {offer.status}
              </span>
            </div>
          </div>

          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider opacity-60">
              Joining date
            </p>
            <p className="mt-0.5 flex items-center gap-1.5 text-sm font-medium">
              <FiCalendar size={14} />
              {formatDate(offer.joining)}
            </p>
          </div>
        </div>
      </div>
    ))}
  </div>
);

/* ---------- Main page ---------- */

const Offers = () => {
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [loadError, setLoadError] = useState("");

  const [filters, setFilters] = useState({
    search: "",
    status: "",
    role: "",
  });

  const [activeModal, setActiveModal] = useState(null);
  const [selectedOffer, setSelectedOffer] = useState(null);

  const fetchOffers = async () => {
    try {
      setLoading(true);
      setLoadError("");

      const response = await api.get("/v1/company/offers");
      const data = response.data?.data || response.data?.offers || [];

      setOffers(Array.isArray(data) ? data.map(normalizeOffer) : []);
    } catch (error) {
      console.error("Failed to fetch offers:", error);
      setLoadError("Unable to load offers. Please try again.");
      setOffers([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOffers();
  }, []);

  const roles = useMemo(
    () =>
      [
        ...new Set(
          offers
            .map((offer) => offer.role)
            .filter((role) => role && role !== "—")
        ),
      ].sort(),
    [offers]
  );

  const filteredOffers = useMemo(() => {
    const query = filters.search.trim().toLowerCase();

    return offers.filter((offer) => {
      const matchesSearch =
        !query ||
        offer.name.toLowerCase().includes(query) ||
        offer.role.toLowerCase().includes(query) ||
        String(offer.package).toLowerCase().includes(query);

      const matchesStatus =
        !filters.status || offer.status === filters.status;

      const matchesRole = !filters.role || offer.role === filters.role;

      return matchesSearch && matchesStatus && matchesRole;
    });
  }, [offers, filters]);

  const stats = useMemo(
    () => ({
      total: offers.length,
      accepted: offers.filter((offer) => offer.status === "Accepted").length,
      pending: offers.filter((offer) => offer.status === "Pending").length,
    }),
    [offers]
  );

  const resetFilters = () => {
    setFilters({ search: "", status: "", role: "" });
  };

  const closeModal = () => {
    if (saving || deleting) return;
    setActiveModal(null);
    setSelectedOffer(null);
  };

  const openView = (item) => {
    setSelectedOffer(item);
    setActiveModal("view");
  };

  const openEdit = (item) => {
    setSelectedOffer(item);
    setActiveModal("edit");
  };

  const openDelete = (item) => {
    setSelectedOffer(item);
    setActiveModal("delete");
  };

  const handleDownload = async (offer) => {
    const candidateName = getCandidateName(offer);
    const safeName = candidateName.replace(/[^a-z0-9_-]/gi, "_");
    const filename = `Offer_Letter_${safeName}`;

    try {
      const response = await api.get(
        `/v1/company/offers/${offer.id}/download`,
        { responseType: "blob" }
      );

      const blob = response.data;
      const contentType =
        response.headers?.["content-type"] || blob.type || "";

      const extension = contentType.includes("pdf") ? "pdf" : "file";
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = `${filename}.${extension}`;
      document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
      toast.success("Offer downloaded successfully");
    } catch (error) {
      console.error("Offer download failed:", error);
      toast.error("Unable to download offer. Please try again.");
    }
  };

  // const handleCreate = async (newOffer) => {
  //   try {
  //     setSaving(true);

  //     await api.post("/v1/company/offers", {
  //       candidateId: newOffer.candidateId,
  //       package: newOffer.package,
  //       joining: newOffer.joining || null,
  //       status: newOffer.status.toUpperCase(),
  //     });

  //     toast.success("Offer generated successfully");
  //     setActiveModal(null);
  //     await fetchOffers();
  //   } catch (error) {
  //     console.error("Offer creation failed:", error);
  //     toast.error(
  //       error.response?.data?.error ||
  //       error.response?.data?.message ||
  //       "Failed to generate offer"
  //     );
  //   } finally {
  //     setSaving(false);
  //   }
  // };


  const handleCreate = async (newOffer) => {
    try {
      setSaving(true);

      const payload = {
        candidateId: Number(newOffer.candidateId),
        package: newOffer.package,
        joining: newOffer.joining || null,
        status: newOffer.status.toUpperCase(),
      };

      console.log("Creating offer:", payload);

      const response = await api.post(
        "/v1/company/offers",
        payload
      );

      console.log("Offer created:", response.data);

      if (!response.data?.success) {
        throw new Error(
          response.data?.message || "Offer creation failed"
        );
      }

      toast.success("Offer generated successfully");

      setActiveModal(null);
      setSelectedOffer(null);

      await fetchOffers();
    } catch (error) {
      console.error(
        "Offer creation failed:",
        error.response?.data || error
      );

      toast.error(
        error.response?.data?.error ||
        error.response?.data?.message ||
        error.message ||
        "Failed to generate offer"
      );
    } finally {
      setSaving(false);
    }
  };


  const handleEdit = async (updatedOffer) => {
    try {
      setSaving(true);

      await api.put(`/v1/company/offers/${updatedOffer.id}`, {
        role: updatedOffer.role,
        package: updatedOffer.package,
        status: updatedOffer.status.toUpperCase(),
        joining: updatedOffer.joining || null,
      });

      toast.success("Offer updated successfully");
      setActiveModal(null);
      setSelectedOffer(null);
      await fetchOffers();
    } catch (error) {
      console.error("Offer update failed:", error);
      toast.error(
        error.response?.data?.message ||
        "Failed to update offer. Check the backend update endpoint."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedOffer?.id) return;

    try {
      setDeleting(true);

      await api.delete(`/v1/company/offers/${selectedOffer.id}`);

      toast.success("Offer deleted successfully");
      setActiveModal(null);
      setSelectedOffer(null);
      await fetchOffers();
    } catch (error) {
      console.error("Offer deletion failed:", error);
      toast.error(
        error.response?.data?.message || "Failed to delete offer"
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <main className="offers-page">
      {/* ================= HERO ================= */}
      <OffersHeader
        total={stats.total}
        accepted={stats.accepted}
        pending={stats.pending}
        onGenerate={() => setActiveModal("create")}
      />

      {/* ================= TABLE CARD ================= */}
      <section className="offers-table-card">
        <div className="offers-section-heading">
          <div>
            <h2>Candidate offers</h2>
            <p>View and manage all generated offers.</p>
          </div>
          <span className="offers-result-count">
            {filteredOffers.length} result{filteredOffers.length !== 1 ? "s" : ""}
          </span>
        </div>

        <div className="offers-filters">
          <div className="offers-search">
            <FiSearch size={17} />
            <input
              type="search"
              placeholder="Search candidate, role, package..."
              value={filters.search}
              onChange={(event) =>
                setFilters((previous) => ({
                  ...previous,
                  search: event.target.value,
                }))
              }
            />
            {filters.search && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() =>
                  setFilters((previous) => ({ ...previous, search: "" }))
                }
              >
                <X size={15} />
              </button>
            )}
          </div>

          <div className="offers-filter-control">
            <FiFilter size={16} />
            <select
              aria-label="Filter by status"
              value={filters.status}
              onChange={(event) =>
                setFilters((previous) => ({
                  ...previous,
                  status: event.target.value,
                }))
              }
            >
              <option value="">All statuses</option>
              {OFFER_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>

          <div className="offers-filter-control">
            <FiFilter size={16} />
            <select
              aria-label="Filter by role"
              value={filters.role}
              onChange={(event) =>
                setFilters((previous) => ({
                  ...previous,
                  role: event.target.value,
                }))
              }
            >
              <option value="">All roles</option>
              {roles.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className="offers-reset-btn"
            onClick={resetFilters}
            disabled={!filters.search && !filters.status && !filters.role}
          >
            <RotateCcw size={15} />
            Reset
          </button>
        </div>

        <div className="offers-table-wrapper">
          {loading ? (
            <div className="offers-state">
              <span className="offers-spinner" />
              <p>Loading offers...</p>
            </div>
          ) : loadError ? (
            <div className="offers-state">
              <p>{loadError}</p>
              <button
                className="offers-btn offers-btn-primary"
                onClick={fetchOffers}
              >
                <FiRefreshCw /> Try again
              </button>
            </div>
          ) : filteredOffers.length === 0 ? (
            <div className="offers-state">
              <div className="offers-empty-icon">
                <FiFileText size={25} />
              </div>
              <h3>No offers found</h3>
              <p>
                {offers.length
                  ? "Try changing your search or filters."
                  : "Generate an offer to get started."}
              </p>
              {offers.length > 0 ? (
                <button
                  className="offers-btn offers-btn-secondary"
                  onClick={resetFilters}
                >
                  Clear filters
                </button>
              ) : (
                <button
                  className="offers-btn offers-btn-primary"
                  onClick={() => setActiveModal("create")}
                >
                  Generate offer
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Phone: cards */}
              <div className="block md:hidden">
                <OfferMobileCards
                  offers={filteredOffers}
                  onView={openView}
                  onEdit={openEdit}
                  onDownload={handleDownload}
                  onDelete={openDelete}
                />
              </div>

              {/* Desktop / tablet: table */}
              <div className="hidden md:block">
                <table className="offers-table">
                  <thead>
                    <tr>
                      <th>Candidate</th>
                      <th>Role</th>
                      <th>Package</th>
                      <th>Status</th>
                      <th>Joining date</th>
                      <th className="offers-actions-heading">Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredOffers.map((offer) => (
                      <tr key={offer.id}>
                        <td>
                          <div className="offers-candidate-cell">
                            <div className="offer-avatar">{offer.initials}</div>
                            <div className="offers-candidate-info">
                              <strong>{offer.name}</strong>
                              <small>{offer.email || "Candidate"}</small>
                            </div>
                          </div>
                        </td>
                        <td>{offer.role}</td>
                        <td className="offers-package">{offer.package || "—"}</td>
                        <td>
                          <span
                            className={`status-badge ${offer.status.toLowerCase()}`}
                          >
                            <span className="status-dot" />
                            {offer.status}
                          </span>
                        </td>
                        <td>
                          <span className="offers-joining-date">
                            <FiCalendar size={15} />
                            {formatDate(offer.joining)}
                          </span>
                        </td>
                        <td className="offers-actions-cell">
                          <OfferActionsMenu
                            offer={offer}
                            onView={openView}
                            onEdit={openEdit}
                            onDownload={handleDownload}
                            onDelete={openDelete}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </section>

      {activeModal === "view" && selectedOffer && (
        <ViewOfferModal
          offer={selectedOffer}
          onClose={closeModal}
          onDownload={handleDownload}
        />
      )}

      {activeModal === "edit" && selectedOffer && (
        <EditOfferModal
          offer={selectedOffer}
          onClose={closeModal}
          onSave={handleEdit}
          saving={saving}
        />
      )}

      {activeModal === "create" && (
        <CreateOfferModal
          onClose={closeModal}
          onSave={handleCreate}
          saving={saving}
        />
      )}

      {activeModal === "delete" && selectedOffer && (
        <DeleteOfferModal
          offer={selectedOffer}
          onClose={closeModal}
          onDelete={handleDelete}
          deleting={deleting}
        />
      )}
    </main>
  );
};

export default Offers;