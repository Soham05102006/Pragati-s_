import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import toast from "react-hot-toast";

import {
  FiUpload,
  FiSave,
  FiAlertCircle,
  FiMapPin,
  FiMail,
  FiGlobe,
  FiBriefcase,
  FiX,
} from "react-icons/fi";

import { FaBuilding } from "react-icons/fa";

import {
  UserPlus,
  UserX,
  ToggleLeft,
  ToggleRight,
  Edit2,
  Trash2,
  Users,
  Settings as SettingsIcon,
} from "lucide-react";

import {
  companySettingsSchema,
  logoUploadSchema,
} from "../validation/settingsSchema";

import {
  getCompanySettings,
  updateCompanySettings,
  uploadCompanyLogo,
  getCompanyTeam,
  addCompanyTeamMember,
  updateCompanyTeamMember,
  deleteCompanyTeamMember,
} from "../services/companyService";

// =========================================
// DEFAULT COMPANY LOGO
// Place uptoskills-logo.png inside public/
// =========================================

const DEFAULT_COMPANY_LOGO = "/uptoskills-logo.png";

// =========================================
// DEFAULT SETTINGS
// =========================================

const DEFAULT_SETTINGS = {
  companyName: "Pragati Technologies",
  description: "",
  industry: "Information Technology",
  website: "https://www.pragati.tech",
  contactEmail: "contact@pragati.tech",
  companyAddress:
    "123 Tech Park, Whitefield, Bangalore, Karnataka 560066, India",
  defaultWorkMode: "Hybrid",
  probationPeriod: 3,
  noticePeriod: 30,
  currency: "INR",
  notifications: {
    emailNotifications: true,
    interviewReminders: true,
    weeklyAnalyticsReport: false,
    offerNotifications: true,
  },
};

// =========================================
// REUSABLE STYLES
// =========================================

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-900 dark:text-white";

const labelClass =
  "mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-300";

const iconInputClass =
  "pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400";

// =========================================
// HEADER
// =========================================

const SettingsHeader = () => (
  <div className="relative mb-6 overflow-hidden rounded-3xl bg-gradient-to-r from-indigo-600 via-violet-600 to-blue-600 px-5 py-7 shadow-xl shadow-indigo-600/20 sm:px-8 sm:py-9 dark:from-slate-950 dark:via-indigo-950 dark:to-blue-950">
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 opacity-30"
      style={{
        backgroundImage:
          "radial-gradient(rgba(255,255,255,0.5) 1px, transparent 1px)",
        backgroundSize: "22px 22px",
      }}
    />

    <div className="relative">
      <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/15 px-3 py-1.5">
        <SettingsIcon size={14} className="text-white" />
        <span className="text-xs font-semibold text-white">
          Settings Center
        </span>
      </div>

      <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
        Company Settings
      </h1>

      <p className="mt-2 max-w-xl text-sm leading-6 text-white/85">
        Manage your company profile, recruitment preferences and team access.
      </p>
    </div>
  </div>
);

// =========================================
// SECTION HEADING
// =========================================

const SectionHeading = ({ title, description }) => (
  <div className="mb-6">
    <h2 className="text-lg font-bold text-slate-900 dark:text-white">
      {title}
    </h2>
    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
      {description}
    </p>
  </div>
);

// =========================================
// FORM FIELD
// =========================================

const FormField = ({ label, error, children }) => (
  <div className="min-w-0">
    <label className={labelClass}>{label}</label>
    {children}
    {error && (
      <p className="mt-1.5 text-xs font-medium text-red-500">
        {error.message}
      </p>
    )}
  </div>
);

// =========================================
// MAIN COMPONENT
// =========================================

const CompanySettings = () => {
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);

  const [logoPreview, setLogoPreview] = useState(DEFAULT_COMPANY_LOGO);

  // 0 = try the current logo, 1 = try the default logo, 2 = show placeholder
  const [logoStage, setLogoStage] = useState(0);

  const [showLogoViewer, setShowLogoViewer] = useState(false);
  const [errorBanner, setErrorBanner] = useState(null);
  const [activeTab, setActiveTab] = useState("profile");

  // Team states
  const [team, setTeam] = useState([]);
  const [loadingTeam, setLoadingTeam] = useState(false);
  const [teamActionLoading, setTeamActionLoading] = useState(false);
  const [busyMemberId, setBusyMemberId] = useState(null);

  const [showTeamModal, setShowTeamModal] = useState(false);
  const [editingMember, setEditingMember] = useState(null);

  const [teamForm, setTeamForm] = useState({
    name: "",
    email: "",
    role: "Recruiter",
  });

  const logoInputRef = useRef(null);

  // =========================================
  // LOGO DISPLAY HELPERS
  // =========================================

  // Whenever the logo changes (new upload / loaded from API / removed),
  // start fresh. This is what fixes the "black box after upload" bug.
  useEffect(() => {
    setLogoStage(0);
  }, [logoPreview]);

  const hasCustomLogo =
    Boolean(logoPreview) && logoPreview !== DEFAULT_COMPANY_LOGO;

  const logoSrc =
    logoStage === 0 ? logoPreview || DEFAULT_COMPANY_LOGO : DEFAULT_COMPANY_LOGO;

  const showLogoImage = logoStage < 2;

  const handleLogoError = () => {
    setLogoStage((current) => {
      if (current === 0 && hasCustomLogo) return 1; // custom failed -> default
      return 2; // default failed too -> placeholder
    });
  };

  // =========================================
  // REACT HOOK FORM
  // =========================================

  const {
    control,
    handleSubmit,
    formState: { errors, isDirty },
    reset,
  } = useForm({
    resolver: zodResolver(companySettingsSchema),
    defaultValues: DEFAULT_SETTINGS,
  });

  // =========================================
  // LOAD COMPANY SETTINGS
  // =========================================

  useEffect(() => {
    let isMounted = true;

    const loadSettings = async () => {
      try {
        setIsLoading(true);

        const response = await getCompanySettings();
        const data = response?.data || response || {};

        if (!isMounted) return;

        reset({
          ...DEFAULT_SETTINGS,
          ...data,
          notifications: {
            ...DEFAULT_SETTINGS.notifications,
            ...(data.notifications || {}),
          },
        });

        setLogoPreview(
          data.companyLogo || data.logoUrl || DEFAULT_COMPANY_LOGO
        );
      } catch (error) {
        console.error("Error loading company settings:", error);

        if (isMounted) {
          setErrorBanner(
            error.response?.data?.message ||
              "Unable to load company settings. Please check your connection."
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    loadSettings();

    return () => {
      isMounted = false;
    };
  }, [reset]);

  // =========================================
  // LOGO VIEWER
  // =========================================

  const handleOpenLogoViewer = () => {
    if (!showLogoImage || isUploadingLogo) return;
    setShowLogoViewer(true);
  };

  const handleCloseLogoViewer = () => {
    setShowLogoViewer(false);
  };

  useEffect(() => {
    if (!showLogoViewer) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setShowLogoViewer(false);
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [showLogoViewer]);

  // =========================================
  // LOGO UPLOAD
  // =========================================

  const handleLogoUpload = async (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    const validation = logoUploadSchema.safeParse({ file });

    if (!validation.success) {
      toast.error(validation.error.errors[0].message);
      event.target.value = "";
      return;
    }

    try {
      setIsUploadingLogo(true);

      const response = await uploadCompanyLogo(file);

      const uploadedLogo =
        response?.logoUrl ||
        response?.data?.logoUrl ||
        response?.data?.companyLogo ||
        response?.data?.logo ||
        response?.logo;

      if (!uploadedLogo) {
        throw new Error("Logo URL was not returned by the server.");
      }

      // Cache-bust so the browser never shows a stale / failed cached image
      // (skipped for data: and blob: URLs)
      const isInlineUrl = /^(data|blob):/i.test(uploadedLogo);
      const separator = uploadedLogo.includes("?") ? "&" : "?";
      const freshLogo = isInlineUrl
        ? uploadedLogo
        : `${uploadedLogo}${separator}v=${Date.now()}`;

      setLogoPreview(freshLogo);
      toast.success("Company logo uploaded successfully!");
    } catch (error) {
      console.error("Logo upload error:", error);

      toast.error(
        error.response?.data?.message ||
          error.message ||
          "Failed to upload company logo."
      );
    } finally {
      setIsUploadingLogo(false);
      event.target.value = "";
    }
  };

  // =========================================
  // SAVE COMPANY SETTINGS
  // =========================================

  const onSubmit = async (data) => {
    try {
      setIsSaving(true);
      setErrorBanner(null);

      await updateCompanySettings(data);

      reset(data);
      toast.success("Company settings saved successfully.");
    } catch (error) {
      console.error("Error saving company settings:", error);

      const message =
        error.response?.data?.message ||
        "Failed to save settings. Please try again.";

      setErrorBanner(message);
      toast.error(message);
    } finally {
      setIsSaving(false);
    }
  };

  // =========================================
  // FETCH TEAM MEMBERS
  // =========================================

  const fetchTeam = async () => {
    try {
      setLoadingTeam(true);

      const response = await getCompanyTeam();

      const members = Array.isArray(response)
        ? response
        : response?.data || [];

      setTeam(Array.isArray(members) ? members : []);
    } catch (error) {
      console.error("Error fetching team:", error);

      toast.error(
        error.response?.data?.message || "Failed to load team members."
      );
    } finally {
      setLoadingTeam(false);
    }
  };

  useEffect(() => {
    if (activeTab === "team") {
      fetchTeam();
    }
  }, [activeTab]);

  // =========================================
  // ADD TEAM MEMBER
  // =========================================

  const handleAddMember = () => {
    setEditingMember(null);

    setTeamForm({
      name: "",
      email: "",
      role: "Recruiter",
    });

    setShowTeamModal(true);
  };

  // =========================================
  // EDIT TEAM MEMBER
  // =========================================

  const handleEditMember = (member) => {
    setEditingMember(member);

    setTeamForm({
      name: member.full_name || "",
      email: member.email || "",
      role: member.role || "Recruiter",
    });

    setShowTeamModal(true);
  };

  // =========================================
  // CLOSE TEAM MODAL
  // =========================================

  const handleCloseModal = () => {
    if (teamActionLoading) return;

    setShowTeamModal(false);
    setEditingMember(null);

    setTeamForm({
      name: "",
      email: "",
      role: "Recruiter",
    });
  };

  // =========================================
  // TEAM MODAL ESCAPE KEY
  // =========================================

  useEffect(() => {
    if (!showTeamModal) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        handleCloseModal();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [showTeamModal, teamActionLoading]);

  // =========================================
  // ADD / UPDATE TEAM MEMBER
  // =========================================

  const handleTeamFormSubmit = async (event) => {
    event.preventDefault();

    if (teamActionLoading) return;

    if (!teamForm.name.trim() || !teamForm.email.trim()) {
      toast.error("Please enter name and email.");
      return;
    }

    try {
      setTeamActionLoading(true);

      if (editingMember) {
        await updateCompanyTeamMember(editingMember.id, {
          role: teamForm.role,
          is_active: editingMember.is_active,
        });

        toast.success("Recruiter role updated successfully!");
      } else {
        await addCompanyTeamMember({
          full_name: teamForm.name.trim(),
          email: teamForm.email.trim(),
          role: teamForm.role,
        });

        toast.success("Recruiter added successfully!");
      }

      setShowTeamModal(false);
      setEditingMember(null);

      setTeamForm({
        name: "",
        email: "",
        role: "Recruiter",
      });

      await fetchTeam();
    } catch (error) {
      console.error("Error saving team member:", error);

      toast.error(
        error.response?.data?.message || "Failed to save team member."
      );
    } finally {
      setTeamActionLoading(false);
    }
  };

  // =========================================
  // ACTIVATE / DEACTIVATE TEAM MEMBER
  // =========================================

  const handleToggleActive = async (member) => {
    if (busyMemberId !== null) return;

    try {
      setBusyMemberId(member.id);

      await updateCompanyTeamMember(member.id, {
        role: member.role,
        is_active: !member.is_active,
      });

      toast.success(
        member.is_active
          ? "Recruiter deactivated successfully."
          : "Recruiter activated successfully."
      );

      await fetchTeam();
    } catch (error) {
      console.error("Error updating recruiter status:", error);

      toast.error(
        error.response?.data?.message || "Failed to update recruiter status."
      );
    } finally {
      setBusyMemberId(null);
    }
  };

  // =========================================
  // DELETE TEAM MEMBER
  // =========================================

  const handleDeleteMember = async (id) => {
    if (busyMemberId !== null) return;

    const confirmed = window.confirm(
      "Are you sure you want to remove this recruiter?"
    );

    if (!confirmed) return;

    try {
      setBusyMemberId(id);

      await deleteCompanyTeamMember(id);

      toast.success("Recruiter removed from team.");

      await fetchTeam();
    } catch (error) {
      console.error("Error deleting recruiter:", error);

      toast.error(
        error.response?.data?.message || "Failed to remove recruiter."
      );
    } finally {
      setBusyMemberId(null);
    }
  };

  // =========================================
  // LOADING UI
  // =========================================

  if (isLoading) {
    return (
      <div className="flex min-h-[400px] flex-col items-center justify-center gap-4 rounded-2xl bg-slate-50 dark:bg-slate-950">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-100 border-t-indigo-600" />
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
          Loading company settings...
        </p>
      </div>
    );
  }

  // =========================================
  // MAIN UI
  // =========================================

  return (
    <div className="min-w-0 space-y-6 pb-8">
      <SettingsHeader />

      {/* ERROR BANNER */}

      {errorBanner && (
        <div
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300"
          role="alert"
        >
          <FiAlertCircle className="mt-0.5 shrink-0 text-lg" />

          <span className="flex-1">{errorBanner}</span>

          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            aria-label="Close error message"
            className="rounded-lg p-1 transition hover:bg-red-100 dark:hover:bg-red-900/40"
          >
            <FiX />
          </button>
        </div>
      )}

      {/* TABS */}

      <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setActiveTab("profile")}
          className={`rounded-xl px-5 py-3 text-sm font-semibold transition ${
            activeTab === "profile"
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
              : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          }`}
        >
          Company Profile
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("team")}
          className={`rounded-xl px-5 py-3 text-sm font-semibold transition ${
            activeTab === "team"
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
              : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          }`}
        >
          Team Management
        </button>
      </div>

      {/* =====================================
          COMPANY PROFILE
      ====================================== */}

      {activeTab === "profile" && (
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="space-y-6">
            {/* COMPANY LOGO */}

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 dark:border-slate-800 dark:bg-slate-900">
              <SectionHeading
                title="Company Logo"
                description="Upload and manage your company logo."
              />

              <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center">
                {/* White background so white / transparent logos are visible in dark mode */}
                <div className="relative flex h-36 w-36 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-700">
                  {showLogoImage ? (
                    <button
                      type="button"
                      onClick={handleOpenLogoViewer}
                      title="Click to view full logo"
                      aria-label="View company logo"
                      disabled={isUploadingLogo}
                      className="flex h-full w-full items-center justify-center disabled:cursor-not-allowed"
                    >
                      <img
                        key={logoSrc}
                        src={logoSrc}
                        alt="Company Logo"
                        onError={handleLogoError}
                        className="h-full w-full cursor-zoom-in object-contain"
                      />
                    </button>
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-300">
                      <FaBuilding size={36} />
                      <span className="text-[11px] font-medium text-slate-400">
                        No logo
                      </span>
                    </div>
                  )}

                  {isUploadingLogo && (
                    <div className="absolute inset-0 flex items-center justify-center bg-white/80 dark:bg-slate-900/80">
                      <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-100 border-t-indigo-600" />
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/jpg"
                    onChange={handleLogoUpload}
                    disabled={isUploadingLogo}
                    hidden
                  />

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={isUploadingLogo}
                      onClick={() => logoInputRef.current?.click()}
                      className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-md shadow-indigo-600/20 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <FiUpload />
                      {isUploadingLogo ? "Uploading..." : "Upload New Logo"}
                    </button>

                  </div>

                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Recommended size: 512 × 512px, PNG or JPG.
                  </p>

                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Click on the logo to view it in full size.
                  </p>
                </div>
              </div>
            </section>

            {/* COMPANY INFORMATION */}

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 dark:border-slate-800 dark:bg-slate-900">
              <SectionHeading
                title="Company Information"
                description="Update your company's basic information."
              />

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <FormField label="Company Name" error={errors.companyName}>
                  <div className="relative">
                    <FaBuilding className={iconInputClass} />

                    <Controller
                      name="companyName"
                      control={control}
                      render={({ field }) => (
                        <input
                          {...field}
                          type="text"
                          placeholder="Enter company name"
                          className={`${inputClass} pl-11 ${
                            errors.companyName ? "border-red-400" : ""
                          }`}
                        />
                      )}
                    />
                  </div>
                </FormField>

                <FormField label="Industry" error={errors.industry}>
                  <div className="relative">
                    <FiBriefcase className={iconInputClass} />

                    <Controller
                      name="industry"
                      control={control}
                      render={({ field }) => (
                        <select {...field} className={`${inputClass} pl-11`}>
                          <option value="">Select Industry</option>
                          <option value="Information Technology">
                            Information Technology
                          </option>
                          <option value="Financial">Financial</option>
                          <option value="Healthcare">Healthcare</option>
                          <option value="E-commerce">E-commerce</option>
                          <option value="Manufacturing">Manufacturing</option>
                          <option value="Education">Education</option>
                        </select>
                      )}
                    />
                  </div>
                </FormField>

                <FormField label="Website" error={errors.website}>
                  <div className="relative">
                    <FiGlobe className={iconInputClass} />

                    <Controller
                      name="website"
                      control={control}
                      render={({ field }) => (
                        <input
                          {...field}
                          type="url"
                          placeholder="https://example.com"
                          className={`${inputClass} pl-11`}
                        />
                      )}
                    />
                  </div>
                </FormField>

                <FormField label="Contact Email" error={errors.contactEmail}>
                  <div className="relative">
                    <FiMail className={iconInputClass} />

                    <Controller
                      name="contactEmail"
                      control={control}
                      render={({ field }) => (
                        <input
                          {...field}
                          type="email"
                          placeholder="company@example.com"
                          className={`${inputClass} pl-11`}
                        />
                      )}
                    />
                  </div>
                </FormField>

                <div className="md:col-span-2">
                  <FormField
                    label="Company Address"
                    error={errors.companyAddress}
                  >
                    <div className="relative">
                      <FiMapPin className="absolute left-4 top-4 text-slate-400" />

                      <Controller
                        name="companyAddress"
                        control={control}
                        render={({ field }) => (
                          <textarea
                            {...field}
                            rows={3}
                            placeholder="Enter company address"
                            className={`${inputClass} resize-y pl-11`}
                          />
                        )}
                      />
                    </div>
                  </FormField>
                </div>

                <div className="md:col-span-2">
                  <FormField
                    label="Company Description"
                    error={errors.description}
                  >
                    <Controller
                      name="description"
                      control={control}
                      render={({ field }) => (
                        <textarea
                          {...field}
                          rows={4}
                          placeholder="Tell us about your company, core business, culture, etc."
                          className={`${inputClass} resize-y`}
                        />
                      )}
                    />
                  </FormField>
                </div>
              </div>
            </section>

            {/* RECRUITMENT PREFERENCES */}

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 dark:border-slate-800 dark:bg-slate-900">
              <SectionHeading
                title="Recruitment Preferences"
                description="Configure your default recruitment preferences."
              />

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <FormField
                  label="Default Work Mode"
                  error={errors.defaultWorkMode}
                >
                  <Controller
                    name="defaultWorkMode"
                    control={control}
                    render={({ field }) => (
                      <select {...field} className={inputClass}>
                        <option value="Hybrid">Hybrid</option>
                        <option value="Remote">Remote</option>
                        <option value="On-site">On-site</option>
                      </select>
                    )}
                  />
                </FormField>

                <FormField
                  label="Probation Period (Months)"
                  error={errors.probationPeriod}
                >
                  <Controller
                    name="probationPeriod"
                    control={control}
                    render={({ field }) => (
                      <input
                        type="number"
                        min="0"
                        max="12"
                        value={field.value ?? ""}
                        onChange={(event) =>
                          field.onChange(
                            event.target.value === ""
                              ? ""
                              : Number(event.target.value)
                          )
                        }
                        onBlur={field.onBlur}
                        ref={field.ref}
                        name={field.name}
                        className={inputClass}
                      />
                    )}
                  />
                </FormField>

                <FormField
                  label="Notice Period (Days)"
                  error={errors.noticePeriod}
                >
                  <Controller
                    name="noticePeriod"
                    control={control}
                    render={({ field }) => (
                      <input
                        type="number"
                        min="0"
                        max="180"
                        value={field.value ?? ""}
                        onChange={(event) =>
                          field.onChange(
                            event.target.value === ""
                              ? ""
                              : Number(event.target.value)
                          )
                        }
                        onBlur={field.onBlur}
                        ref={field.ref}
                        name={field.name}
                        className={inputClass}
                      />
                    )}
                  />
                </FormField>

                <FormField label="Currency" error={errors.currency}>
                  <Controller
                    name="currency"
                    control={control}
                    render={({ field }) => (
                      <select {...field} className={inputClass}>
                        <option value="INR">INR (₹)</option>
                        <option value="USD">USD ($)</option>
                        <option value="EUR">EUR (€)</option>
                        <option value="GBP">GBP (£)</option>
                      </select>
                    )}
                  />
                </FormField>
              </div>
            </section>

            {/* NOTIFICATION SETTINGS */}

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 dark:border-slate-800 dark:bg-slate-900">
              <SectionHeading
                title="Notification Settings"
                description="Manage the notifications you want to receive."
              />

              <div className="space-y-4">
                {[
                  {
                    name: "notifications.emailNotifications",
                    id: "emailNotif",
                    label: "Email notifications for new applications",
                    description:
                      "Get notified when candidates submit applications.",
                  },
                  {
                    name: "notifications.interviewReminders",
                    id: "interviewReminders",
                    label: "Interview reminders",
                    description:
                      "Receive reminders before scheduled interviews.",
                  },
                  {
                    name: "notifications.weeklyAnalyticsReport",
                    id: "weeklyAnalytics",
                    label: "Weekly analytics report",
                    description:
                      "Get a weekly summary of recruitment metrics.",
                  },
                  {
                    name: "notifications.offerNotifications",
                    id: "offerNotif",
                    label: "Offer acceptance/decline notifications",
                    description:
                      "Get notified when candidates respond to offers.",
                  },
                ].map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col gap-3 rounded-xl border border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800"
                  >
                    <div>
                      <label
                        htmlFor={item.id}
                        className="cursor-pointer text-sm font-semibold text-slate-800 dark:text-slate-200"
                      >
                        {item.label}
                      </label>

                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {item.description}
                      </p>
                    </div>

                    <Controller
                      name={item.name}
                      control={control}
                      render={({ field }) => (
                        <button
                          type="button"
                          role="switch"
                          aria-checked={Boolean(field.value)}
                          aria-label={item.label}
                          onClick={() => field.onChange(!field.value)}
                          className={`relative h-7 w-12 shrink-0 rounded-full transition ${
                            field.value
                              ? "bg-indigo-600"
                              : "bg-slate-300 dark:bg-slate-700"
                          }`}
                        >
                          <span
                            className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${
                              field.value ? "left-6" : "left-1"
                            }`}
                          />
                        </button>
                      )}
                    />
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* SAVE BUTTON */}

          <div className="mt-6 flex justify-end">
            <button
              type="submit"
              disabled={!isDirty || isSaving}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  Saving...
                </>
              ) : (
                <>
                  <FiSave />
                  Save Changes
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* =====================================
          TEAM MANAGEMENT
      ====================================== */}

      {activeTab === "team" && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-4 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400">
                <Users size={22} />
              </div>

              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Recruiter & Team Management
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Configure recruiter roles and manage team access.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleAddMember}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              <UserPlus size={16} />
              Add Recruiter
            </button>
          </div>

          {loadingTeam ? (
            <div className="flex min-h-[220px] flex-col items-center justify-center gap-3">
              <div className="h-9 w-9 animate-spin rounded-full border-4 border-indigo-100 border-t-indigo-600" />
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Loading team members...
              </p>
            </div>
          ) : team.length === 0 ? (
            <div className="flex min-h-[280px] flex-col items-center justify-center px-5 text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800">
                <UserX size={32} />
              </div>

              <h3 className="text-lg font-bold text-slate-800 dark:text-white">
                No Recruiters Found
              </h3>

              <p className="mt-2 max-w-sm text-sm text-slate-500 dark:text-slate-400">
                Click Add Recruiter to add your first team member.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[650px] text-left">
                <thead className="bg-slate-50 dark:bg-slate-800/70">
                  <tr>
                    <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Name & Email
                    </th>
                    <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Role
                    </th>
                    <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Status
                    </th>
                    <th className="px-6 py-4 text-right text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {team.map((member) => {
                    const isActive =
                      member.is_active === true || member.is_active === 1;

                    const memberName = member.full_name || "Unknown Member";

                    return (
                      <tr
                        key={member.id}
                        className="transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                              {memberName.charAt(0).toUpperCase()}
                            </div>

                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-slate-800 dark:text-white">
                                {memberName}
                              </p>
                              <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
                                {member.email}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-6 py-4">
                          <span className="inline-flex rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
                            {member.role}
                          </span>
                        </td>

                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${
                              isActive
                                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400"
                                : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                            }`}
                          >
                            <span
                              className={`h-2 w-2 rounded-full ${
                                isActive ? "bg-emerald-500" : "bg-slate-400"
                              }`}
                            />
                            {isActive ? "Active" : "Inactive"}
                          </span>
                        </td>

                        <td className="px-6 py-4">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              title="Edit recruiter"
                              aria-label={`Edit ${memberName}`}
                              onClick={() => handleEditMember(member)}
                              className="rounded-lg p-2 text-slate-500 transition hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-950"
                            >
                              <Edit2 size={16} />
                            </button>

                            <button
                              type="button"
                              title={
                                isActive
                                  ? "Deactivate recruiter"
                                  : "Activate recruiter"
                              }
                              aria-label={
                                isActive
                                  ? `Deactivate ${memberName}`
                                  : `Activate ${memberName}`
                              }
                              disabled={busyMemberId === member.id}
                              onClick={() =>
                                handleToggleActive({
                                  ...member,
                                  is_active: isActive,
                                })
                              }
                              className="rounded-lg p-2 text-slate-500 transition hover:bg-emerald-50 hover:text-emerald-600 disabled:opacity-40 dark:hover:bg-emerald-950"
                            >
                              {isActive ? (
                                <ToggleRight
                                  size={20}
                                  className="text-emerald-600"
                                />
                              ) : (
                                <ToggleLeft size={20} />
                              )}
                            </button>

                            <button
                              type="button"
                              title="Remove recruiter"
                              aria-label={`Remove ${memberName}`}
                              disabled={busyMemberId === member.id}
                              onClick={() => handleDeleteMember(member.id)}
                              className="rounded-lg p-2 text-slate-500 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-40 dark:hover:bg-red-950"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* =====================================
          ADD / EDIT TEAM MEMBER MODAL
      ====================================== */}

      {showTeamModal && (
        <div
          className="fixed inset-0 z-[9990] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              handleCloseModal();
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="team-modal-title"
            className="my-auto w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-slate-900"
          >
            <div className="flex items-start justify-between border-b border-slate-200 p-5 sm:p-6 dark:border-slate-800">
              <div>
                <h3
                  id="team-modal-title"
                  className="text-xl font-bold text-slate-900 dark:text-white"
                >
                  {editingMember ? "Edit Recruiter" : "Add Recruiter"}
                </h3>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Configure recruiter access rights.
                </p>
              </div>

              <button
                type="button"
                onClick={handleCloseModal}
                disabled={teamActionLoading}
                aria-label="Close modal"
                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <FiX size={20} />
              </button>
            </div>

            <form onSubmit={handleTeamFormSubmit}>
              <div className="space-y-5 p-5 sm:p-6">
                <div>
                  <label htmlFor="teamMemberName" className={labelClass}>
                    Full Name
                  </label>

                  <input
                    id="teamMemberName"
                    type="text"
                    required
                    disabled={Boolean(editingMember)}
                    value={teamForm.name}
                    onChange={(event) =>
                      setTeamForm((previous) => ({
                        ...previous,
                        name: event.target.value,
                      }))
                    }
                    placeholder="Enter full name"
                    className={`${inputClass} disabled:cursor-not-allowed disabled:bg-slate-100 dark:disabled:bg-slate-800`}
                  />
                </div>

                <div>
                  <label htmlFor="teamMemberEmail" className={labelClass}>
                    Email Address
                  </label>

                  <input
                    id="teamMemberEmail"
                    type="email"
                    required
                    disabled={Boolean(editingMember)}
                    value={teamForm.email}
                    onChange={(event) =>
                      setTeamForm((previous) => ({
                        ...previous,
                        email: event.target.value,
                      }))
                    }
                    placeholder="Enter email address"
                    className={`${inputClass} disabled:cursor-not-allowed disabled:bg-slate-100 dark:disabled:bg-slate-800`}
                  />
                </div>

                <div>
                  <label htmlFor="teamMemberRole" className={labelClass}>
                    Access Role
                  </label>

                  <select
                    id="teamMemberRole"
                    value={teamForm.role}
                    onChange={(event) =>
                      setTeamForm((previous) => ({
                        ...previous,
                        role: event.target.value,
                      }))
                    }
                    className={inputClass}
                  >
                    <option value="HR Manager">HR Manager</option>
                    <option value="Recruiter">Recruiter</option>
                    <option value="Interviewer">Interviewer</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-slate-200 bg-slate-50 p-5 sm:flex-row sm:justify-end sm:p-6 dark:border-slate-800 dark:bg-slate-950/50">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  disabled={teamActionLoading}
                  className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 transition hover:bg-white disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={teamActionLoading}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
                >
                  {teamActionLoading ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                      Saving...
                    </>
                  ) : editingMember ? (
                    "Save Changes"
                  ) : (
                    "Invite Recruiter"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================
          FULL SIZE LOGO VIEWER
      ====================================== */}

      {showLogoViewer &&
        showLogoImage &&
        createPortal(
          <div
            className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                handleCloseLogoViewer();
              }
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Company logo preview"
              className="relative max-h-[90vh] max-w-[90vw] rounded-2xl bg-white p-4 shadow-2xl sm:p-5"
            >
              <button
                type="button"
                onClick={handleCloseLogoViewer}
                aria-label="Close logo preview"
                className="absolute -right-3 -top-3 flex h-10 w-10 items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg transition hover:bg-indigo-700"
              >
                <FiX size={21} />
              </button>

              <img
                key={logoSrc}
                src={logoSrc}
                alt="Company Logo Full Size"
                onError={handleLogoError}
                className="block h-56 w-56 max-h-[50vh] max-w-[70vw] rounded-lg object-contain sm:h-64 sm:w-64"
              />

              <p className="mt-4 text-center text-xs font-medium text-slate-500">
                Company Logo Preview
              </p>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default CompanySettings;