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

import "./../styles/companySettings.css";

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
// HEADER (same design as TrainingHeader)
// =========================================

const SettingsHeader = () => (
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

    <div className="relative min-w-0">
      <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/15 px-3 py-1.5">
        <SettingsIcon size={14} className="text-white" />
        <span className="text-xs font-semibold text-white">
          Settings center
        </span>
      </div>

      <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
        Company Settings
      </h1>

      <p className="mt-2 max-w-xl text-sm leading-6 text-white/85">
        Manage your company profile and preferences.
      </p>
    </div>
  </div>
);

// =========================================
// DEFAULT COMPANY SETTINGS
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

const CompanySettings = () => {
  // =========================================
  // STATES
  // =========================================

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);

  const [logoPreview, setLogoPreview] = useState(null);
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
  const temporaryLogoUrl = useRef(null);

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

        setLogoPreview(data.companyLogo || null);
      } catch (error) {
        console.error("Error loading company settings:", error);

        if (isMounted) {
          setErrorBanner(
            error.response?.data?.message ||
            "Unable to load company settings."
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
  // CLEANUP TEMPORARY LOGO URL
  // =========================================

  useEffect(() => {
    return () => {
      if (temporaryLogoUrl.current) {
        URL.revokeObjectURL(temporaryLogoUrl.current);
      }
    };
  }, []);

  // =========================================
  // LOGO VIEWER (OPEN / CLOSE)
  // =========================================

  const handleOpenLogoViewer = () => {
    if (!logoPreview || isUploadingLogo) return;
    setShowLogoViewer(true);
  };

  const handleCloseLogoViewer = () => {
    setShowLogoViewer(false);
  };

  // Close viewer on Escape + lock page scroll while open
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

      console.log("Logo upload response:", response);

      const uploadedLogo =
        response?.logoUrl ||
        response?.data?.logoUrl ||
        response?.data?.logo ||
        response?.logo;

      if (uploadedLogo) {
        setLogoPreview(uploadedLogo);
        toast.success("Company logo uploaded successfully!");
      } else {
        toast.error("Logo uploaded, but image URL was not returned.");
      }
    } catch (error) {
      console.error("Logo upload error:", error);
      toast.error("Failed to upload company logo.");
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
        error.response?.data?.message ||
        "Failed to load team members."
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
  // OPEN ADD MEMBER MODAL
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
  // OPEN EDIT MEMBER MODAL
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
  // CLOSE MEMBER MODAL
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
  // ESCAPE KEY TO CLOSE MODAL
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
        error.response?.data?.message ||
        "Failed to save team member."
      );
    } finally {
      setTeamActionLoading(false);
    }
  };

  // =========================================
  // ACTIVATE / DEACTIVATE TEAM MEMBER
  // =========================================

  const handleToggleActive = async (member) => {
    if (busyMemberId) return;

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
        error.response?.data?.message ||
        "Failed to update recruiter status."
      );
    } finally {
      setBusyMemberId(null);
    }
  };

  // =========================================
  // DELETE TEAM MEMBER
  // =========================================

  const handleDeleteMember = async (id) => {
    if (busyMemberId) return;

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
        error.response?.data?.message ||
        "Failed to remove recruiter."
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
      <div className="company-settings">
        <div className="team-loading">
          <span className="spinner" />
          <p>Loading company settings...</p>
        </div>
      </div>
    );
  }

  // =========================================
  // MAIN COMPONENT
  // =========================================

  return (
    <div className="company-settings">

      {/* HEADER */}
      <SettingsHeader />

      {/* ERROR BANNER */}
      {errorBanner && (
        <div className="error-banner" role="alert">
          <FiAlertCircle className="error-icon" />

          <span>{errorBanner}</span>

          <button
            type="button"
            className="error-close"
            onClick={() => setErrorBanner(null)}
            aria-label="Close error message"
          >
            <FiX />
          </button>
        </div>
      )}

      {/* TABS */}
      <div className="settings-tabs">
        <button
          type="button"
          className={activeTab === "profile" ? "active" : ""}
          onClick={() => setActiveTab("profile")}
        >
          Company Profile
        </button>

        <button
          type="button"
          className={activeTab === "team" ? "active" : ""}
          onClick={() => setActiveTab("team")}
        >
          Team Management
        </button>
      </div>

      {/* =====================================
          COMPANY PROFILE TAB
      ====================================== */}

      {activeTab === "profile" && (
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="settings-container">

            {/* COMPANY LOGO */}
            <section className="settings-section">
              <div className="section-heading">
                <h2>Company Logo</h2>
                <p>Upload your company logo.</p>
              </div>

              <div className="logo-section">
                <div className="logo-box">
                  {logoPreview ? (
                    <button
                      type="button"
                      onClick={handleOpenLogoViewer}
                      title="Click to view full logo"
                      aria-label="View company logo in full size"
                      style={{
                        width: "100%",
                        height: "100%",
                        padding: 0,
                        margin: 0,
                        border: "none",
                        background: "transparent",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <img
                        src={logoPreview}
                        alt="Company Logo"
                        className="company-logo-preview"
                      />
                    </button>
                  ) : (
                    <FaBuilding size={40} />
                  )}

                  {isUploadingLogo && (
                    <div className="logo-loading">
                      <span className="spinner" />
                    </div>
                  )}
                </div>

                <div className="logo-upload">
                  <input
                    ref={logoInputRef}
                    id="logo-input"
                    type="file"
                    accept="image/png,image/jpeg,image/jpg"
                    onChange={handleLogoUpload}
                    disabled={isUploadingLogo}
                    hidden
                  />

                  <button
                    type="button"
                    className="upload-btn"
                    disabled={isUploadingLogo}
                    onClick={() =>
                      logoInputRef.current?.click()
                    }
                  >
                    <FiUpload />

                    {isUploadingLogo
                      ? "Uploading..."
                      : "Upload New Logo"}
                  </button>

                  <p className="logo-hint">
                    Recommended: 512x512px, PNG or JPG.
                  </p>
                </div>
              </div>
            </section>

            <div className="section-divider" />

            {/* COMPANY INFORMATION */}
            <section className="settings-section">
              <div className="section-heading">
                <h2>Company Information</h2>
                <p>
                  Update your company's basic information.
                </p>
              </div>

              <div className="section-content">

                {/* COMPANY NAME AND INDUSTRY */}
                <div className="form-row">

                  <div className="form-group">
                    <label htmlFor="companyName">
                      Company Name
                    </label>

                    <div className="input-wrapper">
                      <FaBuilding className="input-icon" />

                      <Controller
                        name="companyName"
                        control={control}
                        render={({ field }) => (
                          <input
                            {...field}
                            id="companyName"
                            type="text"
                            placeholder="Enter company name"
                            className={`form-input ${errors.companyName ? "error" : ""
                              }`}
                          />
                        )}
                      />
                    </div>

                    {errors.companyName && (
                      <p className="error-message">
                        {errors.companyName.message}
                      </p>
                    )}
                  </div>

                  <div className="form-group">
                    <label htmlFor="industry">
                      Industry
                    </label>

                    <div className="input-wrapper">
                      <FiBriefcase className="input-icon" />

                      <Controller
                        name="industry"
                        control={control}
                        render={({ field }) => (
                          <select
                            {...field}
                            id="industry"
                            className={`form-input ${errors.industry ? "error" : ""
                              }`}
                          >
                            <option value="">
                              Select Industry
                            </option>
                            <option value="Information Technology">
                              Information Technology
                            </option>
                            <option value="Financial">
                              Financial
                            </option>
                            <option value="Healthcare">
                              Healthcare
                            </option>
                            <option value="E-commerce">
                              E-commerce
                            </option>
                            <option value="Manufacturing">
                              Manufacturing
                            </option>
                            <option value="Education">
                              Education
                            </option>
                          </select>
                        )}
                      />
                    </div>

                    {errors.industry && (
                      <p className="error-message">
                        {errors.industry.message}
                      </p>
                    )}
                  </div>
                </div>

                {/* WEBSITE AND EMAIL */}
                <div className="form-row">

                  <div className="form-group">
                    <label htmlFor="website">
                      Website
                    </label>

                    <div className="input-wrapper">
                      <FiGlobe className="input-icon" />

                      <Controller
                        name="website"
                        control={control}
                        render={({ field }) => (
                          <input
                            {...field}
                            id="website"
                            type="url"
                            placeholder="https://example.com"
                            className={`form-input ${errors.website ? "error" : ""
                              }`}
                          />
                        )}
                      />
                    </div>

                    {errors.website && (
                      <p className="error-message">
                        {errors.website.message}
                      </p>
                    )}
                  </div>

                  <div className="form-group">
                    <label htmlFor="contactEmail">
                      Contact Email
                    </label>

                    <div className="input-wrapper">
                      <FiMail className="input-icon" />

                      <Controller
                        name="contactEmail"
                        control={control}
                        render={({ field }) => (
                          <input
                            {...field}
                            id="contactEmail"
                            type="email"
                            placeholder="company@example.com"
                            className={`form-input ${errors.contactEmail ? "error" : ""
                              }`}
                          />
                        )}
                      />
                    </div>

                    {errors.contactEmail && (
                      <p className="error-message">
                        {errors.contactEmail.message}
                      </p>
                    )}
                  </div>
                </div>

                {/* COMPANY ADDRESS */}
                <div className="form-row full-width">
                  <div className="form-group">
                    <label htmlFor="companyAddress">
                      Company Address
                    </label>

                    <div className="input-wrapper">
                      <FiMapPin className="input-icon" />

                      <Controller
                        name="companyAddress"
                        control={control}
                        render={({ field }) => (
                          <textarea
                            {...field}
                            id="companyAddress"
                            rows={3}
                            placeholder="Enter company address"
                            className={`form-input ${errors.companyAddress ? "error" : ""
                              }`}
                          />
                        )}
                      />
                    </div>

                    {errors.companyAddress && (
                      <p className="error-message">
                        {errors.companyAddress.message}
                      </p>
                    )}
                  </div>
                </div>

                {/* DESCRIPTION */}
                <div className="form-row full-width">
                  <div className="form-group">
                    <label htmlFor="description">
                      Company Description
                    </label>

                    <Controller
                      name="description"
                      control={control}
                      render={({ field }) => (
                        <textarea
                          {...field}
                          id="description"
                          rows={4}
                          placeholder="Tell us about your company, core business, culture, etc."
                          className={`form-input ${errors.description ? "error" : ""
                            }`}
                        />
                      )}
                    />

                    {errors.description && (
                      <p className="error-message">
                        {errors.description.message}
                      </p>
                    )}
                  </div>
                </div>

              </div>
            </section>

            <div className="section-divider" />

            {/* RECRUITMENT PREFERENCES */}
            <section className="settings-section">
              <div className="section-heading">
                <h2>Recruitment Preferences</h2>
                <p>
                  Configure your default recruitment preferences.
                </p>
              </div>

              <div className="section-content">

                {/* WORK MODE AND PROBATION */}
                <div className="form-row">

                  <div className="form-group">
                    <label htmlFor="defaultWorkMode">
                      Default Work Mode
                    </label>

                    <Controller
                      name="defaultWorkMode"
                      control={control}
                      render={({ field }) => (
                        <select
                          {...field}
                          id="defaultWorkMode"
                          className={`form-input ${errors.defaultWorkMode ? "error" : ""
                            }`}
                        >
                          <option value="Hybrid">Hybrid</option>
                          <option value="Remote">Remote</option>
                          <option value="On-site">On-site</option>
                        </select>
                      )}
                    />

                    {errors.defaultWorkMode && (
                      <p className="error-message">
                        {errors.defaultWorkMode.message}
                      </p>
                    )}
                  </div>

                  <div className="form-group">
                    <label htmlFor="probationPeriod">
                      Probation Period (Months)
                    </label>

                    <Controller
                      name="probationPeriod"
                      control={control}
                      render={({ field }) => (
                        <input
                          id="probationPeriod"
                          type="number"
                          min="0"
                          max="12"
                          value={field.value ?? ""}
                          onBlur={field.onBlur}
                          ref={field.ref}
                          name={field.name}
                          onChange={(event) => {
                            const value = event.target.value;

                            field.onChange(
                              value === "" ? "" : Number(value)
                            );
                          }}
                          className={`form-input ${errors.probationPeriod ? "error" : ""
                            }`}
                        />
                      )}
                    />

                    {errors.probationPeriod && (
                      <p className="error-message">
                        {errors.probationPeriod.message}
                      </p>
                    )}
                  </div>

                </div>

                {/* NOTICE PERIOD AND CURRENCY */}
                <div className="form-row">

                  <div className="form-group">
                    <label htmlFor="noticePeriod">
                      Notice Period (Days)
                    </label>

                    <Controller
                      name="noticePeriod"
                      control={control}
                      render={({ field }) => (
                        <input
                          id="noticePeriod"
                          type="number"
                          min="0"
                          max="180"
                          value={field.value ?? ""}
                          onBlur={field.onBlur}
                          ref={field.ref}
                          name={field.name}
                          onChange={(event) => {
                            const value = event.target.value;

                            field.onChange(
                              value === "" ? "" : Number(value)
                            );
                          }}
                          className={`form-input ${errors.noticePeriod ? "error" : ""
                            }`}
                        />
                      )}
                    />

                    {errors.noticePeriod && (
                      <p className="error-message">
                        {errors.noticePeriod.message}
                      </p>
                    )}
                  </div>

                  <div className="form-group">
                    <label htmlFor="currency">
                      Currency
                    </label>

                    <Controller
                      name="currency"
                      control={control}
                      render={({ field }) => (
                        <select
                          {...field}
                          id="currency"
                          className={`form-input ${errors.currency ? "error" : ""
                            }`}
                        >
                          <option value="INR">INR (₹)</option>
                          <option value="USD">USD ($)</option>
                          <option value="EUR">EUR (€)</option>
                          <option value="GBP">GBP (£)</option>
                        </select>
                      )}
                    />

                    {errors.currency && (
                      <p className="error-message">
                        {errors.currency.message}
                      </p>
                    )}
                  </div>

                </div>
              </div>
            </section>

            <div className="section-divider" />

            {/* NOTIFICATION SETTINGS */}
            <section className="settings-section">
              <div className="section-heading">
                <h2>Notification Settings</h2>
                <p>
                  Manage the notifications you want to receive.
                </p>
              </div>

              <div className="section-content notification-section">

                {/* EMAIL NOTIFICATIONS */}
                <div className="notification-item">
                  <label
                    htmlFor="emailNotif"
                    className="checkbox-wrapper"
                  >
                    <Controller
                      name="notifications.emailNotifications"
                      control={control}
                      render={({ field }) => (
                        <input
                          type="checkbox"
                          id="emailNotif"
                          name={field.name}
                          ref={field.ref}
                          onBlur={field.onBlur}
                          checked={Boolean(field.value)}
                          onChange={(event) =>
                            field.onChange(event.target.checked)
                          }
                          className="checkbox-input"
                        />
                      )}
                    />

                    <span className="checkbox-label">
                      Email notifications for new applications
                    </span>
                  </label>

                  <p className="notification-desc">
                    Get notified when candidates submit applications.
                  </p>
                </div>

                {/* INTERVIEW REMINDERS */}
                <div className="notification-item">
                  <label
                    htmlFor="interviewReminders"
                    className="checkbox-wrapper"
                  >
                    <Controller
                      name="notifications.interviewReminders"
                      control={control}
                      render={({ field }) => (
                        <input
                          type="checkbox"
                          id="interviewReminders"
                          name={field.name}
                          ref={field.ref}
                          onBlur={field.onBlur}
                          checked={Boolean(field.value)}
                          onChange={(event) =>
                            field.onChange(event.target.checked)
                          }
                          className="checkbox-input"
                        />
                      )}
                    />

                    <span className="checkbox-label">
                      Interview reminders
                    </span>
                  </label>

                  <p className="notification-desc">
                    Receive reminders before scheduled interviews.
                  </p>
                </div>

                {/* WEEKLY ANALYTICS */}
                <div className="notification-item">
                  <label
                    htmlFor="weeklyAnalytics"
                    className="checkbox-wrapper"
                  >
                    <Controller
                      name="notifications.weeklyAnalyticsReport"
                      control={control}
                      render={({ field }) => (
                        <input
                          type="checkbox"
                          id="weeklyAnalytics"
                          name={field.name}
                          ref={field.ref}
                          onBlur={field.onBlur}
                          checked={Boolean(field.value)}
                          onChange={(event) =>
                            field.onChange(event.target.checked)
                          }
                          className="checkbox-input"
                        />
                      )}
                    />

                    <span className="checkbox-label">
                      Weekly analytics report
                    </span>
                  </label>

                  <p className="notification-desc">
                    Get a weekly summary of recruitment metrics.
                  </p>
                </div>

                {/* OFFER NOTIFICATIONS */}
                <div className="notification-item">
                  <label
                    htmlFor="offerNotif"
                    className="checkbox-wrapper"
                  >
                    <Controller
                      name="notifications.offerNotifications"
                      control={control}
                      render={({ field }) => (
                        <input
                          type="checkbox"
                          id="offerNotif"
                          name={field.name}
                          ref={field.ref}
                          onBlur={field.onBlur}
                          checked={Boolean(field.value)}
                          onChange={(event) =>
                            field.onChange(event.target.checked)
                          }
                          className="checkbox-input"
                        />
                      )}
                    />

                    <span className="checkbox-label">
                      Offer acceptance/decline notifications
                    </span>
                  </label>

                  <p className="notification-desc">
                    Get notified when candidates respond to offers.
                  </p>
                </div>

              </div>
            </section>
          </div>

          {/* SAVE BUTTON */}
          <div className="form-actions">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={!isDirty || isSaving}
            >
              {isSaving ? (
                <>
                  <span className="spinner" />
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
          TEAM MANAGEMENT TAB
      ====================================== */}

      {activeTab === "team" && (
        <div className="team-container">

          {/* TEAM HEADER */}
          <div className="team-header">
            <div className="team-heading">
              <div className="team-heading-icon">
                <Users size={21} />
              </div>

              <div>
                <h2>Recruiter & Team Management</h2>
                <p>
                  Configure recruiter roles and manage team access.
                </p>
              </div>
            </div>

            <button
              type="button"
              className="add-recruiter-btn"
              onClick={handleAddMember}
            >
              <UserPlus size={15} />
              Add Recruiter
            </button>
          </div>

          {/* TEAM LOADING */}
          {loadingTeam ? (
            <div className="team-loading">
              <span className="spinner" />
              <p>Loading team members...</p>
            </div>
          ) : team.length === 0 ? (

            /* EMPTY TEAM */
            <div className="team-empty">
              <UserX size={42} />

              <h3>No Recruiters Found</h3>

              <p>
                Click Add Recruiter to add your first team member.
              </p>
            </div>
          ) : (

            /* TEAM TABLE */
            <div className="team-table-wrapper">
              <table className="team-table">
                <thead>
                  <tr>
                    <th>Name & Email</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th style={{ textAlign: "right" }}>
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {team.map((member) => {
                    const isActive =
                      member.is_active === true ||
                      member.is_active === 1;

                    const memberName =
                      member.full_name || "Unknown Member";

                    return (
                      <tr key={member.id}>
                        <td>
                          <div className="member-info">
                            <div className="member-avatar">
                              {memberName.charAt(0).toUpperCase()}
                            </div>

                            <div>
                              <p className="member-name">
                                {memberName}
                              </p>

                              <p className="member-email">
                                {member.email}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td>
                          <span className="member-role">
                            {member.role}
                          </span>
                        </td>

                        <td>
                          <span
                            className={`member-status ${isActive ? "active" : "inactive"
                              }`}
                          >
                            <span className="status-dot" />
                            {isActive ? "Active" : "Inactive"}
                          </span>
                        </td>

                        <td>
                          <div className="team-actions">

                            {/* EDIT */}
                            <button
                              type="button"
                              title="Edit recruiter"
                              aria-label={`Edit ${memberName}`}
                              onClick={() =>
                                handleEditMember(member)
                              }
                            >
                              <Edit2 size={15} />
                            </button>

                            {/* ACTIVATE / DEACTIVATE */}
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
                            >
                              {isActive ? (
                                <ToggleRight
                                  size={19}
                                  color="#059669"
                                />
                              ) : (
                                <ToggleLeft size={19} />
                              )}
                            </button>

                            {/* DELETE */}
                            <button
                              type="button"
                              title="Remove recruiter"
                              aria-label={`Remove ${memberName}`}
                              disabled={busyMemberId === member.id}
                              onClick={() =>
                                handleDeleteMember(member.id)
                              }
                            >
                              <Trash2 size={15} />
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
          className="team-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              handleCloseModal();
            }
          }}
        >
          <div
            className="team-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="team-modal-title"
          >

            {/* MODAL HEADER */}
            <div className="team-modal-header">
              <div>
                <h3 id="team-modal-title">
                  {editingMember
                    ? "Edit Recruiter"
                    : "Add Recruiter"}
                </h3>

                <p>
                  Configure recruiter access rights.
                </p>
              </div>

              <button
                type="button"
                className="team-modal-close"
                onClick={handleCloseModal}
                disabled={teamActionLoading}
                aria-label="Close modal"
              >
                <FiX size={19} />
              </button>
            </div>

            {/* MODAL FORM */}
            <form onSubmit={handleTeamFormSubmit}>

              <div className="team-modal-body">

                {/* FULL NAME */}
                <div className="team-modal-field">
                  <label htmlFor="teamMemberName">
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
                  />
                </div>

                {/* EMAIL */}
                <div className="team-modal-field">
                  <label htmlFor="teamMemberEmail">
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
                  />
                </div>

                {/* ROLE */}
                <div className="team-modal-field">
                  <label htmlFor="teamMemberRole">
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
                  >
                    <option value="HR Manager">
                      HR Manager
                    </option>

                    <option value="Recruiter">
                      Recruiter
                    </option>

                    <option value="Interviewer">
                      Interviewer
                    </option>
                  </select>
                </div>

              </div>

              {/* MODAL FOOTER */}
              <div className="team-modal-footer">

                <button
                  type="button"
                  className="modal-btn cancel"
                  onClick={handleCloseModal}
                  disabled={teamActionLoading}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="modal-btn submit"
                  disabled={teamActionLoading}
                >
                  {teamActionLoading ? (
                    <>
                      <span className="spinner" />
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
          LOGO FULL-SIZE VIEWER (LIGHTBOX)
      ====================================== */}

      {showLogoViewer &&
        logoPreview &&
        createPortal(
          <div
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                handleCloseLogoViewer();
              }
            }}
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              width: "100vw",
              height: "100vh",
              zIndex: 99999,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "24px",
              background: "rgba(0, 0, 0, 0.8)",
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Company logo preview"
              style={{
                position: "relative",
                maxWidth: "90vw",
                maxHeight: "90vh",
                padding: "16px",
                borderRadius: "16px",
                background: "#ffffff",
                boxShadow: "0 20px 50px rgba(0,0,0,0.4)",
              }}
            >
              <button
                type="button"
                onClick={handleCloseLogoViewer}
                aria-label="Close logo preview"
                style={{
                  position: "absolute",
                  top: "-14px",
                  right: "-14px",
                  width: "36px",
                  height: "36px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  border: "none",
                  borderRadius: "50%",
                  background: "#4f46e5",
                  color: "#ffffff",
                  cursor: "pointer",
                }}
              >
                <FiX size={20} />
              </button>

              <img
                src={logoPreview}
                alt="Company Logo Full Size"
                style={{
                  display: "block",
                  maxWidth: "30vw",
                  maxHeight: "30vh",
                  objectFit: "contain",
                  borderRadius: "8px",
                }}
              />
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default CompanySettings;