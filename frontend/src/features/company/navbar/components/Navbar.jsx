import "./../styles/navbar.css";

import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import toast from "react-hot-toast";

import { useAuth } from "../../../../context/AuthContext";
import api from "../../../../services/api";
import ThemeToggle from "../../../../components/common/ThemeToggle";

import { FiBell, FiSettings, FiSearch, FiMenu } from "react-icons/fi";

import {
  X,
  User,
  Settings,
  Lock,
  LogOut,
  CheckCheck,
  Bell,
  Mail,
  Edit2,
  Save,
  Eye,
  EyeOff,
  ChevronDown,
} from "lucide-react";

const formatNotifTime = (iso) => {
  if (!iso) return "Just now";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Just now";
  return d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
};

const mapCompanyNotif = (n) => ({
  id: n.notificationId ?? n.id,
  title: n.title || n.message || "Notification",
  message: n.message || "",
  timestamp: formatNotifTime(n.createdAt ?? n.created_at),
  read: Boolean(n.isRead ?? n.is_read),
  link: n.link || n.link_url || "",
});

const INITIAL_PROFILE = {
  name: "Admin User",
  email: "admin@pragati.com",
  role: "HR Manager",
  department: "Human Resources",
  phone: "+91 98765 43210",
};

// ==========================================
// OUTSIDE CLICK HOOK
// ==========================================

function useOutsideClick(ref, callback) {
  useEffect(() => {
    const handleClick = (event) => {
      if (
        ref.current &&
        !ref.current.contains(event.target)
      ) {
        callback();
      }
    };

    document.addEventListener("mousedown", handleClick);
    document.addEventListener("touchstart", handleClick);

    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("touchstart", handleClick);
    };
  }, [ref, callback]);
}

// ==========================================
// NOTIFICATION DROPDOWN
// ==========================================

const NotificationDropdown = ({
  notifications,
  onMarkRead,
  onMarkAllRead,
}) => {
  const unreadCount = notifications.filter(
    (item) => !item.read
  ).length;

  return (
    <div className="navbar-notification-dropdown">

      <div className="dropdown-header">
        <div>
          <h3>Notifications</h3>
          <p>You have {unreadCount} unread notifications</p>
        </div>

        <button
          type="button"
          className="mark-all-button"
          onClick={onMarkAllRead}
          disabled={unreadCount === 0}
        >
          <CheckCheck size={15} />
          <span>Mark all read</span>
        </button>
      </div>

      <div className="notification-list">

        {notifications.length > 0 ? (
          notifications.map((notification) => (
            <button
              type="button"
              key={notification.id}
              onClick={() => onMarkRead(notification.id)}
              className={`notification-item ${
                notification.read ? "is-read" : "is-unread"
              }`}
            >
              <span
                className={`notification-dot ${
                  notification.read ? "read" : "unread"
                }`}
              />

              <span className="notification-content">
                <span className="notification-title">
                  {notification.title}
                </span>

                <span className="notification-time">
                  {notification.timestamp}
                </span>
              </span>
            </button>
          ))
        ) : (
          <div className="notification-empty">
            <Bell size={25} />
            <p>No notifications available</p>
          </div>
        )}

      </div>

      <div className="dropdown-footer">
        {unreadCount} unread notification
        {unreadCount !== 1 ? "s" : ""}
      </div>

    </div>
  );
};

// ==========================================
// PROFILE DROPDOWN
// ==========================================

const ProfileDropdown = ({ onSelect, profile }) => {

  const items = [
    {
      id: "profile",
      icon: User,
      label: "My Profile",
    },
    {
      id: "settings",
      icon: Settings,
      label: "Account Settings",
    },
    {
      id: "password",
      icon: Lock,
      label: "Change Password",
    },
    {
      id: "logout",
      icon: LogOut,
      label: "Logout",
      danger: true,
    },
  ];

  return (
    <div className="navbar-profile-dropdown">

      <div className="profile-dropdown-header">
        <div className="profile-dropdown-avatar">
          {profile.name.charAt(0).toUpperCase()}
        </div>

        <div className="profile-dropdown-info">
          <p>{profile.name}</p>
          <span>{profile.email}</span>
        </div>
      </div>

      <div className="profile-dropdown-items">

        {items.map((item) => {
          const Icon = item.icon;

          return (
            <button
              type="button"
              key={item.id}
              className={`profile-dropdown-item ${
                item.danger ? "danger" : ""
              }`}
              onClick={() => onSelect(item.id)}
            >
              <Icon size={17} />
              <span>{item.label}</span>
            </button>
          );
        })}

      </div>

    </div>
  );
};

// ==========================================
// COMMON MODAL
// ==========================================

const Modal = ({
  title,
  subtitle,
  onClose,
  children,
  footer,
  size = "default",
}) => {

  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, [onClose]);

  return (
    <div
      className="responsive-modal-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className={`responsive-modal-panel ${
          size === "small" ? "modal-small" : ""
        }`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >

        <div className="responsive-modal-header">
          <div>
            <h3>{title}</h3>
            {subtitle && <p>{subtitle}</p>}
          </div>

          <button
            type="button"
            className="modal-close-button"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={20} />
          </button>
        </div>

        <div className="responsive-modal-body">
          {children}
        </div>

        {footer && (
          <div className="responsive-modal-footer">
            {footer}
          </div>
        )}

      </div>
    </div>
  );
};

// ==========================================
// PROFILE MODAL
// ==========================================

const ProfileModal = ({
  profile,
  onClose,
  onSave,
}) => {

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ ...profile });

  const fields = [
    { label: "Full Name", field: "name" },
    { label: "Email Address", field: "email" },
    { label: "Role", field: "role" },
    { label: "Department", field: "department" },
    { label: "Phone Number", field: "phone" },
  ];

  const handleSave = () => {
    if (!form.name.trim() || !form.email.trim()) {
      toast.error("Name and email are required");
      return;
    }

    onSave(form);
    setEditing(false);
    toast.success("Profile updated locally");
  };

  return (
    <Modal
      title="My Profile"
      subtitle="Manage your account information"
      onClose={onClose}
      footer={
        editing ? (
          <>
            <button
              type="button"
              className="modal-button secondary"
              onClick={() => {
                setForm({ ...profile });
                setEditing(false);
              }}
            >
              Cancel
            </button>

            <button
              type="button"
              className="modal-button primary"
              onClick={handleSave}
            >
              <Save size={15} />
              Save Changes
            </button>
          </>
        ) : (
          <button
            type="button"
            className="modal-button primary"
            onClick={() => setEditing(true)}
          >
            <Edit2 size={15} />
            Edit Profile
          </button>
        )
      }
    >

      <div className="profile-modal-avatar">
        <div className="profile-large-avatar">
          {profile.name.charAt(0).toUpperCase()}
        </div>

        <div>
          <h4>{profile.name}</h4>
          <p>{profile.role}</p>
        </div>
      </div>

      <div className="profile-form-grid">

        {fields.map(({ label, field }) => (
          <div className="profile-field" key={field}>
            <label>{label}</label>

            {editing ? (
              <input
                type={field === "email" ? "email" : "text"}
                value={form[field] || ""}
                onChange={(event) =>
                  setForm((previous) => ({
                    ...previous,
                    [field]: event.target.value,
                  }))
                }
              />
            ) : (
              <p>{profile[field] || "Not provided"}</p>
            )}
          </div>
        ))}

      </div>
    </Modal>
  );
};

// ==========================================
// ACCOUNT SETTINGS MODAL
// ==========================================

const AccountSettingsModal = ({ onClose }) => {

  const [settings, setSettings] = useState({
    notifications: true,
    emailAlerts: true,
  });

  const [saved, setSaved] = useState(false);

  const options = [
    {
      field: "notifications",
      label: "Notifications",
      description: "Receive in-app notifications",
      icon: Bell,
    },
    {
      field: "emailAlerts",
      label: "Email Alerts",
      description: "Receive updates through email",
      icon: Mail,
    },
  ];

  const handleSave = () => {
    // Connect this to your account preferences API.
    toast("Settings are currently stored locally only.");
    setSaved(true);
  };

  return (
    <Modal
      title="Account Settings"
      subtitle="Manage your account preferences"
      onClose={onClose}
      footer={
        <button
          type="button"
          className="modal-button primary"
          onClick={handleSave}
        >
          <Save size={15} />
          {saved ? "Saved" : "Save Settings"}
        </button>
      }
    >

      <div className="settings-options">

        {options.map((option) => {
          const Icon = option.icon;

          return (
            <div className="settings-option" key={option.field}>

              <div className="settings-option-left">
                <div className="settings-option-icon">
                  <Icon size={18} />
                </div>

                <div>
                  <h4>{option.label}</h4>
                  <p>{option.description}</p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={settings[option.field]}
                aria-label={option.label}
                className={`settings-switch ${
                  settings[option.field] ? "active" : ""
                }`}
                onClick={() => {
                  setSettings((previous) => ({
                    ...previous,
                    [option.field]: !previous[option.field],
                  }));
                  setSaved(false);
                }}
              >
                <span />
              </button>

            </div>
          );
        })}

      </div>

      <div className="settings-theme-note">
        <div className="settings-option-icon">
          <Settings size={18} />
        </div>
        <div>
          <h4>Appearance</h4>
          <p>
            Use the theme switch in the navbar to change
            between light and dark mode.
          </p>
        </div>
      </div>

    </Modal>
  );
};

// ==========================================
// CHANGE PASSWORD MODAL
// ==========================================

const ChangePasswordModal = ({ onClose }) => {

  const [form, setForm] = useState({
    current: "",
    newPass: "",
    confirm: "",
  });

  const [show, setShow] = useState({
    current: false,
    newPass: false,
    confirm: false,
  });

  const [errors, setErrors] = useState({});

  const handleChange = (field, value) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [field]: "",
    }));
  };

  const validate = () => {
    const validationErrors = {};

    if (!form.current) {
      validationErrors.current = "Current password is required";
    }

    if (!form.newPass) {
      validationErrors.newPass = "New password is required";
    } else if (form.newPass.length < 8) {
      validationErrors.newPass =
        "Password must contain at least 8 characters";
    }

    if (!form.confirm) {
      validationErrors.confirm =
        "Please confirm your password";
    } else if (form.newPass !== form.confirm) {
      validationErrors.confirm = "Passwords do not match";
    }

    if (
      form.current &&
      form.newPass &&
      form.current === form.newPass
    ) {
      validationErrors.newPass =
        "New password must be different";
    }

    return validationErrors;
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    const validationErrors = validate();

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    // IMPORTANT:
    // Connect your authenticated password update API here.
    // Do not show success until the backend confirms the update.

    toast.error(
      "Password update API is not connected yet."
    );
  };

  const passwordFields = [
    { label: "Current Password", field: "current" },
    { label: "New Password", field: "newPass" },
    { label: "Confirm New Password", field: "confirm" },
  ];

  return (
    <Modal
      title="Change Password"
      subtitle="Keep your account secure"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="modal-button secondary"
            onClick={onClose}
          >
            Cancel
          </button>

          <button
            type="submit"
            form="change-password-form"
            className="modal-button primary"
          >
            <Lock size={15} />
            Update Password
          </button>
        </>
      }
    >

      <form
        id="change-password-form"
        onSubmit={handleSubmit}
        className="password-form"
      >

        {passwordFields.map(({ label, field }) => (
          <div className="password-field" key={field}>

            <label htmlFor={`password-${field}`}>
              {label}
            </label>

            <div className="password-input-wrapper">
              <input
                id={`password-${field}`}
                type={show[field] ? "text" : "password"}
                value={form[field]}
                onChange={(event) =>
                  handleChange(field, event.target.value)
                }
                placeholder="Enter password"
                autoComplete="off"
                className={errors[field] ? "input-error" : ""}
              />

              <button
                type="button"
                aria-label={
                  show[field] ? "Hide password" : "Show password"
                }
                onClick={() =>
                  setShow((previous) => ({
                    ...previous,
                    [field]: !previous[field],
                  }))
                }
              >
                {show[field] ? (
                  <EyeOff size={17} />
                ) : (
                  <Eye size={17} />
                )}
              </button>
            </div>

            {errors[field] && (
              <p className="field-error">{errors[field]}</p>
            )}

          </div>
        ))}

      </form>

    </Modal>
  );
};

// ==========================================
// LOGOUT MODAL
// ==========================================

const LogoutModal = ({ onClose }) => {

  const navigate = useNavigate();
  const { logout } = useAuth();

  const [loading, setLoading] = useState(false);

  const handleLogout = async () => {
    if (loading) return;

    try {
      setLoading(true);

      await Promise.resolve(logout());

      toast.success("Logged out successfully");

      onClose();
      navigate("/login", { replace: true });

    } catch (error) {
      console.error("Logout error:", error);
      toast.error("Unable to logout. Please try again.");
      setLoading(false);
    }
  };

  return (
    <Modal
      title="Confirm Logout"
      subtitle="You are about to sign out of your account."
      onClose={onClose}
      size="small"
      footer={
        <>
          <button
            type="button"
            className="modal-button secondary"
            onClick={onClose}
            disabled={loading}
          >
            Cancel
          </button>

          <button
            type="button"
            className="modal-button danger"
            onClick={handleLogout}
            disabled={loading}
          >
            <LogOut size={15} />
            {loading ? "Logging out..." : "Logout"}
          </button>
        </>
      }
    >

      <div className="logout-content">
        <div className="logout-icon">
          <LogOut size={25} />
        </div>

        <p>
          Are you sure you want to logout? You will need to
          sign in again to access your account.
        </p>
      </div>

    </Modal>
  );
};

// ==========================================
// MAIN NAVBAR
// ==========================================
const SEARCH_PAGES = [
  { label: "Dashboard", path: "/company/dashboard", hint: "Overview and stats" },
  { label: "Recruitment Drives", path: "/company/drives", hint: "Create and manage drives" },
  { label: "Candidate Management", path: "/company/candidates", hint: "All candidates" },
  { label: "Assessments", path: "/company/assessments", hint: "Tests and results" },
  { label: "Interviews", path: "/company/interviews", hint: "Schedule and feedback" },
  { label: "Training Management", path: "/company/training", hint: "Training programs" },
  { label: "Messages", path: "/company/messages", hint: "Inbox" },
  { label: "Offers", path: "/company/offers", hint: "Offer letters" },
  { label: "Reports & Analytics", path: "/company/reports", hint: "Charts and exports" },
  { label: "Settings", path: "/company/settings", hint: "Company settings" },
];
const RECENT_KEY = "company_recent_searches";
const loadRecent = () => {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY)) || []; }
  catch { return []; }
};

// Read/unread state of notifications is persisted here (array of read IDs)
const NOTIF_READ_KEY = "company_notifications_read";
const loadNotifications = () => {
  try {
    const readIds = JSON.parse(localStorage.getItem(NOTIF_READ_KEY)) || [];
    return INITIAL_NOTIFICATIONS.map((notification) => ({
      ...notification,
      read: readIds.includes(notification.id),
    }));
  } catch {
    return INITIAL_NOTIFICATIONS;
  }
};

const Navbar = ({ openSidebar, setOpenSidebar }) => {

  const navigate = useNavigate();
  const location = useLocation();

  // ----------------------------------------
  // PAGE TITLE
  // ----------------------------------------

  const getPageTitle = () => {
    const path = location.pathname;

    const pages = [
      ["/dashboard", "Dashboard"],
      ["/drives", "Recruitment Drives"],
      ["/candidates", "Candidate Management"],
      ["/assessments", "Assessments"],
      ["/interviews", "Interviews"],
      ["/training", "Training Management"],
      ["/messages", "Messages"],
      ["/offers", "Offers"],
      ["/reports", "Reports & Analytics"],
      ["/settings", "Settings"],
    ];

    const currentPage = pages.find(([route]) =>
      path.includes(route)
    );

    return currentPage?.[1] || "Company Portal";
  };

  // ----------------------------------------
  // STATES
  // ----------------------------------------

  const [notifications, setNotifications] = useState([]);

  const fetchCompanyNotifications = useCallback(async () => {
    try {
      const { data } = await api.get("/api/v1/company/notifications");
      const list = Array.isArray(data?.notifications)
        ? data.notifications
        : Array.isArray(data?.data)
          ? data.data
          : Array.isArray(data)
            ? data
            : [];
      setNotifications(list.map(mapCompanyNotif));
    } catch (err) {
      console.warn("Failed to load company notifications:", err?.message || err);
    }
  }, []);

  const [bellOpen, setBellOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  useEffect(() => {
    fetchCompanyNotifications();
    const timer = setInterval(fetchCompanyNotifications, 30000);
    return () => clearInterval(timer);
  }, [fetchCompanyNotifications]);

  useEffect(() => {
    if (bellOpen) fetchCompanyNotifications();
  }, [bellOpen, fetchCompanyNotifications]);

  const [searchQuery, setSearchQuery] = useState("");
  const [isGlobalSearchOpen, setIsGlobalSearchOpen] =
    useState(false);

  const [mobileSearchOpen, setMobileSearchOpen] =
    useState(false);

  const [activeModal, setActiveModal] = useState(null);

  const [profileData, setProfileData] = useState(
    INITIAL_PROFILE
  );
  const [recentSearches, setRecentSearches] = useState(loadRecent);
const [recentOpen, setRecentOpen] = useState(false);

  // ----------------------------------------
  // REFS
  // ----------------------------------------

  const bellRef = useRef(null);
  const profileRef = useRef(null);
  const searchInputRef = useRef(null);
  const searchRef = useRef(null);

  // ----------------------------------------
  // OUTSIDE CLICK
  // ----------------------------------------

 const closeBell = useCallback(() => {
  setBellOpen(false);
}, []);

const closeProfile = useCallback(() => {
  setProfileOpen(false);
}, []);

const closeSearchPanel = useCallback(() => {
  setMobileSearchOpen(false);
  setIsGlobalSearchOpen(false);
  setRecentOpen(false);
  setSearchQuery("");
}, []);

useOutsideClick(bellRef, closeBell);
useOutsideClick(profileRef, closeProfile);
useOutsideClick(searchRef, closeSearchPanel, ["click"]);

  // ----------------------------------------
  // ESCAPE KEY
  // ----------------------------------------

  useEffect(() => {
  const handleEscape = (event) => {
    if (event.key === "Escape") {
      setBellOpen(false);
      setProfileOpen(false);
      setMobileSearchOpen(false);
      setIsGlobalSearchOpen(false);
      setRecentOpen(false);
      setSearchQuery("");
    }
  };

  document.addEventListener("keydown", handleEscape);

  return () => {
    document.removeEventListener("keydown", handleEscape);
  };
}, []);

  // ----------------------------------------
  // CLOSE DROPDOWNS ON NAVIGATION
  // ----------------------------------------

  useEffect(() => {
    setBellOpen(false);
    setProfileOpen(false);
    setMobileSearchOpen(false);
    setIsGlobalSearchOpen(false);
    setSearchQuery("");
  }, [location.pathname]);

  // ----------------------------------------
  // NOTIFICATIONS
  // ----------------------------------------

  const unreadCount = notifications.filter(
    (notification) => !notification.read
  ).length;

  // Persist read notifications so they stay read after refresh
  useEffect(() => {
    try {
      const readIds = notifications
        .filter((notification) => notification.read)
        .map((notification) => notification.id);

      localStorage.setItem(NOTIF_READ_KEY, JSON.stringify(readIds));
    } catch {}
  }, [notifications]);

  const handleMarkRead = async (id) => {
    setNotifications((previous) =>
      previous.map((notification) =>
        notification.id === id
          ? { ...notification, read: true }
          : notification
      )
    );
    try {
      await api.patch(`/api/v1/company/notifications/${id}/read`);
    } catch (err) {
      console.warn("Failed to mark notification read:", err?.message || err);
    }
  };

  const handleMarkAllRead = async () => {
    setNotifications((previous) =>
      previous.map((notification) => ({
        ...notification,
        read: true,
      }))
    );
    try {
      await api.patch("/api/v1/company/notifications/read-all");
    } catch (err) {
      console.warn("Failed to mark all notifications read:", err?.message || err);
    }
  };

  // ----------------------------------------
  // PROFILE
  // ----------------------------------------

  const handleProfileSelect = (id) => {
    setProfileOpen(false);
    setActiveModal(id);
  };

  const closeModal = useCallback(() => {
    setActiveModal(null);
  }, []);

  // ----------------------------------------
  // SEARCH
  // ----------------------------------------

  
  const saveRecent = (term) => {
    const value = (term || "").trim();
    if (value.length < 2) return;

    setRecentSearches((previous) => {
      const next = [
        value,
        ...previous.filter((item) => item.toLowerCase() !== value.toLowerCase()),
      ].slice(0, 6);

      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {}

      return next;
    });
  };

  const removeRecent = (term) => {
    setRecentSearches((previous) => {
      const next = previous.filter((item) => item !== term);

      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {}

      return next;
    });
  };

  const clearRecent = () => {
    setRecentSearches([]);

    try {
      localStorage.removeItem(RECENT_KEY);
    } catch {}
  };

  const showSuggestions = () => {
    if (searchQuery.trim().length > 0) {
      setIsGlobalSearchOpen(true);
      setRecentOpen(false);
    } else if (recentSearches.length > 0) {
      setRecentOpen(true);
    }
  };

  const handleSearchChange = (event) => {
    const value = event.target.value;
    setSearchQuery(value);
    setIsGlobalSearchOpen(value.trim().length > 0);
    setRecentOpen(value.trim().length === 0 && recentSearches.length > 0);
  };

  const handleSearchKeyDown = (event) => {
    if (event.key === "Enter") saveRecent(searchQuery);

    if (window.__globalSearchKeyDown) {
      window.__globalSearchKeyDown(event);
    }
  };

  const handleSearchFocus = () => showSuggestions();

  const pickRecent = (term) => {
    setSearchQuery(term);
    setRecentOpen(false);
    setIsGlobalSearchOpen(true);
    searchInputRef.current?.focus();
  };

  const closeSearch = () => {
    saveRecent(searchQuery);
    setIsGlobalSearchOpen(false);
    setRecentOpen(false);
    setSearchQuery("");
    setMobileSearchOpen(false);
  };

  const searchResults = searchQuery.trim()
    ? SEARCH_PAGES.filter((page) =>
        `${page.label} ${page.hint}`
          .toLowerCase()
          .includes(searchQuery.trim().toLowerCase())
      )
    : [];

  const openResult = (page) => {
    saveRecent(page.label);
    navigate(page.path);
    setIsGlobalSearchOpen(false);
    setRecentOpen(false);
    setSearchQuery("");
    setMobileSearchOpen(false);
  };

  const toggleMobileSearch = () => {
    setBellOpen(false);
    setProfileOpen(false);

    if (mobileSearchOpen) {
      setMobileSearchOpen(false);
      setIsGlobalSearchOpen(false);
      setRecentOpen(false);
      return;
    }

    setMobileSearchOpen(true);
  };

  useEffect(() => {
    if (mobileSearchOpen) {
      searchInputRef.current?.focus();

      if (!searchQuery.trim() && recentSearches.length > 0) {
        setRecentOpen(true);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mobileSearchOpen]);

  useEffect(() => {
    const value = searchQuery.trim();
    if (value.length < 2) return;

    const timer = setTimeout(() => saveRecent(value), 1200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery]);
  // ----------------------------------------
  // RENDER
  // ----------------------------------------

  return (
    <>
      <header className="navbar">

        {/* LEFT SECTION */}

        <div className="navbar-left">

          <button
            type="button"
            className="navbar-menu-button"
            onClick={() =>
              setOpenSidebar?.((previous) => !previous)
            }
            aria-label="Toggle sidebar"
            title="Toggle Sidebar"
          >
            <FiMenu size={21} />
          </button>

          <div className="navbar-logo-area">
            <img
              src="https://uptoskills.com/logo.png"
              alt="UptoSkills"
            />
          </div>

          <div className="navbar-page-title">
            <span>{getPageTitle()}</span>
          </div>

        </div>


   {/* RIGHT SECTION */}
               

        <div className="navbar-right">

          
  {/* SEARCH (magnifying glass + dropdown) */}
  
          <div className="navbar-action-wrapper" ref={searchRef}>

            <button
              type="button"
              className={`nav-icon mobile-search-toggle ${
                mobileSearchOpen ? "active" : ""
              }`}
              onClick={toggleMobileSearch}
              aria-label="Toggle search"
              aria-expanded={mobileSearchOpen}
            >
              {mobileSearchOpen ? (
                <X size={19} />
              ) : (
                <FiSearch size={19} />
              )}
            </button>

            {mobileSearchOpen && (
              <div className="gs-panel">
                <div className="gs-inner">
                  

                  <div className="gs-box">
                    <FiSearch size={17} className="gs-icon" />

                    <input
                      ref={searchInputRef}
                      type="search"
                      className="gs-input"
                      placeholder="Search candidates, drives, assessments..."
                      value={searchQuery}
                      onChange={handleSearchChange}
                      onKeyDown={handleSearchKeyDown}
                      onFocus={handleSearchFocus}
                      aria-label="Global search"
                    />

                    {searchQuery && (
                      <button
                        type="button"
                        className="gs-clear"
                        onClick={() => {
                          setSearchQuery("");
                          setIsGlobalSearchOpen(false);
                          setRecentOpen(recentSearches.length > 0);
                          searchInputRef.current?.focus();
                        }}
                        aria-label="Clear search"
                      >
                        <X size={15} />
                      </button>
                    )}
                  </div>

                                    {searchQuery.trim() && (
                    <div className="gs-recent">
                      <div className="gs-recent-header">
                        <span>Results</span>
                      </div>

                      {searchResults.length > 0 ? (
                        searchResults.map((page) => (
                          <div className="gs-recent-item" key={page.path}>
                            <button
                              type="button"
                              className="gs-recent-term"
                              onClick={() => openResult(page)}
                            >
                              <FiSearch size={14} />
                              <span>{page.label}</span>
                            </button>
                          </div>
                        ))
                      ) : (
                        <div className="gs-empty">
                          No results for "{searchQuery}"
                        </div>
                      )}
                    </div>
                  )}

                  {recentOpen && !searchQuery && recentSearches.length > 0 && (
                    <div className="gs-recent">
                      <div className="gs-recent-header">
                        <span>Recent searches</span>
                        <button type="button" onClick={clearRecent}>
                          Clear all
                        </button>
                      </div>

                      {recentSearches.map((term) => (
                        <div className="gs-recent-item" key={term}>
                          <button
                            type="button"
                            className="gs-recent-term"
                            onClick={() => pickRecent(term)}
                          >
                            <FiSearch size={14} />
                            <span>{term}</span>
                          </button>

                          <button
                            type="button"
                            className="gs-recent-remove"
                            onClick={() => removeRecent(term)}
                            aria-label={`Remove ${term}`}
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                    {!searchQuery && recentSearches.length === 0 && (
                    <div className="gs-empty">Start typing to search</div>
                    )}
                </div>
              </div>
            )}

          </div>

          {/* NOTIFICATIONS */}

          <div className="navbar-action-wrapper" ref={bellRef}>

            <button
              type="button"
              className={`nav-icon ${
                bellOpen ? "active" : ""
              }`}
              onClick={() => {
                setBellOpen((previous) => !previous);
                setProfileOpen(false);
                setMobileSearchOpen(false);
              }}
              aria-label="Notifications"
              aria-expanded={bellOpen}
            >
              <FiBell size={19} />

              {unreadCount > 0 && (
                <span className="notification-badge">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}

            </button>

            {bellOpen && (
              <NotificationDropdown
                notifications={notifications}
                onMarkRead={handleMarkRead}
                onMarkAllRead={handleMarkAllRead}
              />
            )}

          </div>

          {/* THEME */}

          <div className="navbar-theme-wrapper">
            <ThemeToggle />
          </div>

          {/* SETTINGS */}

          <button
            type="button"
            className="nav-icon navbar-settings-button"
            onClick={() => navigate("/company/settings")}
            aria-label="Settings"
            title="Settings"
          >
            <FiSettings size={19} />
          </button>

          {/* PROFILE */}

          <div className="navbar-action-wrapper" ref={profileRef}>

            <button
              type="button"
              className={`navbar-profile-trigger ${
                profileOpen ? "active" : ""
              }`}
              onClick={() => {
                setProfileOpen((previous) => !previous);
                setBellOpen(false);
                setMobileSearchOpen(false);
              }}
              aria-label="Open profile menu"
              aria-expanded={profileOpen}
            >
              <span className="profile-circle">
                {profileData.name.charAt(0).toUpperCase()}
              </span>

              <span className="profile-trigger-info">
                <span className="profile-trigger-name">
                  {profileData.name}
                </span>
                <span className="profile-trigger-role">
                  {profileData.role}
                </span>
              </span>

              <ChevronDown
                size={15}
                className="profile-chevron"
              />
            </button>

            {profileOpen && (
              <ProfileDropdown
                profile={profileData}
                onSelect={handleProfileSelect}
              />
            )}

          </div>

        </div>

      </header>

      {/* ======================================
          MODALS
      ====================================== */}

      {activeModal === "profile" && (
        <ProfileModal
          profile={profileData}
          onClose={closeModal}
          onSave={setProfileData}
        />
      )}

      {activeModal === "settings" && (
        <AccountSettingsModal onClose={closeModal} />
      )}

      {activeModal === "password" && (
        <ChangePasswordModal onClose={closeModal} />
      )}

      {activeModal === "logout" && (
        <LogoutModal onClose={closeModal} />
      )}

    </>
  );
};
export default Navbar;