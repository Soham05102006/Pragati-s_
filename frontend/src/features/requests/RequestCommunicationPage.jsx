import React, { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  CheckCircle2,
  Clock,
  Eye,
  Filter,
  Flame,
  Inbox,
  MailWarning,
  MessageSquarePlus,
  RefreshCw,
  Search,
  Send,
} from "lucide-react";
import toast from "react-hot-toast";
import { useTheme } from "../../context/ThemeContext";
import { useAuth } from "../../context/AuthContext";
import { getRequestMetadata, getRequests } from "./requestService";
import CreateRequestModal from "./CreateRequestModal";
import RequestDetailDrawer from "./RequestDetailDrawer";

const STATUS_TABS = [
  { id: "all", label: "All Requests" },
  { id: "received", label: "Received" },
  { id: "sent", label: "Sent" },
  { id: "unread", label: "Unread" },
  { id: "resolved", label: "Resolved" },
];

const STATUS_BADGE = {
  Submitted: "bg-slate-500/15 text-slate-600 dark:text-slate-300",
  Seen: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
  "In Progress": "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  Responded: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400",
  Resolved: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  Closed: "bg-zinc-500/15 text-zinc-600 dark:text-zinc-400",
};

const PRIORITY_BADGE = {
  High: "bg-rose-500/15 text-rose-600 dark:text-rose-400",
  Medium: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  Low: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
};

const ROLE_SUBTITLE = {
  student:
    "Submit academic, mentorship, or technical support requests to your College, Mentor, or Admin and track responses in real time.",
  college:
    "Communicate securely with your college students, associated mentors, partner companies, and Admin.",
  mentor:
    "Manage student queries, drive coordination requests, and communicate with colleges, companies, and Admin.",
  company:
    "Coordinate placement drives, training evaluations, and campus communications with Mentors, Colleges, and Admin.",
  admin:
    "Monitor platform-wide requests, resolve escalations, manage communication workflows, and broadcast notices to any role.",
};

const formatShortDate = (value) => {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
};

export default function RequestCommunicationPage() {
  const { isDark } = useTheme();
  const { userRole } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [metadata, setMetadata] = useState(null);
  const [stats, setStats] = useState(null);
  const [requests, setRequests] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [loadingRecipients, setLoadingRecipients] = useState(false);
  const recipientsLoadedRef = useRef(false);

  const [activeTab, setActiveTab] = useState("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [senderRoleFilter, setSenderRoleFilter] = useState("all");
  const [receiverRoleFilter, setReceiverRoleFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [page, setPage] = useState(1);

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [selectedRequestId, setSelectedRequestId] = useState(() => {
    const qId = searchParams.get("requestId");
    return qId ? Number(qId) : null;
  });

  const actorRole = metadata?.actor?.role || userRole || "student";
  const isAdmin = actorRole === "admin";
  const isCompany = actorRole === "company";

  useEffect(() => {
    const qId = searchParams.get("requestId");
    if (qId && Number(qId) !== selectedRequestId) {
      setSelectedRequestId(Number(qId));
    }
  }, [searchParams]);

  // Debounce search input to prevent firing an API call on every keystroke
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Load lightweight role categories/actor metadata once on mount
  useEffect(() => {
    let active = true;
    getRequestMetadata(null, { includeRecipients: false })
      .then((metaRes) => {
        if (active) setMetadata(metaRes);
      })
      .catch((err) => {
        if (active) {
          toast.error(err?.response?.data?.message || "Failed to load communication settings");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const loadRequests = useCallback(
    async ({ withStats = true, signal } = {}) => {
      try {
        setLoading(true);
        const res = await getRequests(
          {
            tab: activeTab,
            status: statusFilter,
            priority: priorityFilter,
            category: categoryFilter,
            senderRole: senderRoleFilter,
            receiverRole: receiverRoleFilter,
            dateFrom,
            dateTo,
            search: debouncedSearch,
            sortBy,
            page,
            limit: 12,
            includeStats: withStats ? "true" : undefined,
          },
          { signal }
        );
        setRequests(res?.requests || []);
        setPagination(res?.pagination || { page: 1, limit: 12, total: 0, totalPages: 1 });
        if (res?.stats) {
          setStats(res.stats);
        }
      } catch (err) {
        if (err?.name === "CanceledError" || err?.code === "ERR_CANCELED") return;
        toast.error(err?.response?.data?.message || "Failed to load requests");
      } finally {
        setLoading(false);
      }
    },
    [
      activeTab,
      statusFilter,
      priorityFilter,
      categoryFilter,
      senderRoleFilter,
      receiverRoleFilter,
      dateFrom,
      dateTo,
      debouncedSearch,
      sortBy,
      page,
    ]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadRequests({ withStats: stats === null, signal: controller.signal });
    return () => controller.abort();
  }, [loadRequests]);

  const handleOpenCreateModal = async () => {
    setCreateModalOpen(true);
    if (!recipientsLoadedRef.current && !loadingRecipients) {
      try {
        setLoadingRecipients(true);
        const fullMeta = await getRequestMetadata(null, { includeRecipients: true });
        setMetadata(fullMeta);
        recipientsLoadedRef.current = true;
      } catch (err) {
        toast.error(err?.response?.data?.message || "Failed to load authorized recipients");
      } finally {
        setLoadingRecipients(false);
      }
    }
  };

  const handleOpenRequest = (id) => {
    setSelectedRequestId(id);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("requestId", String(id));
      return next;
    });
  };

  const handleCloseDrawer = () => {
    setSelectedRequestId(null);
    if (searchParams.has("requestId")) {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete("requestId");
        return next;
      });
    }
  };

  const handleResetFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setStatusFilter("all");
    setPriorityFilter("all");
    setCategoryFilter("all");
    setSenderRoleFilter("all");
    setReceiverRoleFilter("all");
    setDateFrom("");
    setDateTo("");
    setSortBy("newest");
    setPage(1);
  };

  const handleRefreshAll = () => {
    loadRequests({ withStats: true });
  };

  const cardSurface = isAdmin
    ? isDark
      ? "bg-[#242424] border-[#383838] text-white"
      : "bg-white border-gray-200 text-gray-900"
    : isDark
      ? "bg-slate-900/90 border-slate-800 text-slate-100"
      : "bg-white border-slate-200 text-slate-900";

  // Company module only: header colour + dotted pattern same as Drives header
  const headerSurface = isCompany
    ? `text-white ${isDark ? "border-indigo-900" : "border-transparent"}`
    : cardSurface;
  const headerStyle = isCompany
    ? {
        backgroundImage: `radial-gradient(rgba(255,255,255,${isDark ? 0.096 : 0.16}) 1.5px, transparent 1.5px), ${
          isDark
            ? "linear-gradient(to right, #1e1b4b, #2e2a7a, #3b1d6e)"
            : "linear-gradient(to right, #4f46e5, #6d5df0, #7c3aed)"
        }`,
        backgroundSize: "22px 22px, 100% 100%",
        boxShadow: isDark
          ? "0 10px 15px -3px rgba(0,0,0,0.3)"
          : "0 10px 15px -3px rgba(79,70,229,0.2)",
      }
    : undefined;

  const controlSurface = isAdmin
    ? `rounded-xl border px-3 py-2 text-xs outline-none transition ${isDark
      ? "bg-[#1E1E1E] border-[#383838] text-white placeholder:text-gray-500 focus:border-orange-500"
      : "bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400 focus:border-orange-500"
    }`
    : `rounded-xl border px-3 py-2 text-xs outline-none transition ${isDark
      ? "bg-slate-800 border-slate-700 text-slate-100 focus:border-blue-500"
      : "bg-white border-slate-300 text-slate-800 focus:border-blue-600"
    }`;

  const statCards = isAdmin
    ? [
      { label: "Total Requests", value: stats?.total ?? 0, icon: Inbox, color: "text-orange-500" },
      { label: "Pending Requests", value: stats?.pending ?? 0, icon: Clock, color: "text-amber-500" },
      { label: "In Progress", value: stats?.inProgress ?? 0, icon: RefreshCw, color: "text-sky-500" },
      { label: "Resolved Requests", value: stats?.resolved ?? 0, icon: CheckCircle2, color: "text-emerald-500" },
      { label: "Unread Requests", value: stats?.platformUnread ?? 0, icon: MailWarning, color: "text-orange-400" },
      { label: "High-Priority", value: stats?.highPriority ?? 0, icon: Flame, color: "text-rose-500" },
    ]
    : [
      { label: "Total Requests", value: stats?.total ?? 0, icon: Inbox, color: "text-blue-500" },
      { label: "Pending", value: stats?.pending ?? 0, icon: Clock, color: "text-amber-500" },
      { label: "Unread", value: stats?.unread ?? 0, icon: MailWarning, color: "text-indigo-500" },
      { label: "Resolved", value: stats?.resolved ?? 0, icon: CheckCircle2, color: "text-emerald-500" },
      { label: "High-Priority", value: stats?.highPriority ?? 0, icon: Flame, color: "text-rose-500" },
    ];

  return (
    <div className={isAdmin ? "space-y-6 pb-6" : "p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6"}>
      {/* Header */}
      <div
        style={headerStyle}
        className={`rounded-2xl border p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 ${isCompany ? "" : "shadow-sm"} ${headerSurface}`}
      >
        <div>
          <div
            className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider mb-2 ${isAdmin
              ? "bg-orange-500/10 text-orange-400 border border-orange-500/20"
              : isCompany
                ? "bg-white/15 text-white border border-white/30"
                : "bg-blue-500/10 text-blue-500"
              }`}
          >
            <span>{actorRole} Portal</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Request & Communication
          </h1>
          <p
            className={`text-xs sm:text-sm mt-1 max-w-2xl ${isCompany
              ? "text-white/85"
              : isDark ? "text-gray-400" : "text-gray-500"
              }`}
          >
            {ROLE_SUBTITLE[actorRole] || ROLE_SUBTITLE.student}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleRefreshAll}
            className={`p-2.5 rounded-xl border transition cursor-pointer ${isAdmin
              ? isDark
                ? "bg-[#1E1E1E] border-[#383838] text-gray-300 hover:bg-[#2A2A2A] hover:text-white"
                : "bg-white border-gray-200 text-gray-700 hover:bg-gray-50"
              : isDark
                ? "border-slate-700 hover:bg-slate-800 text-slate-300"
                : "border-slate-300 hover:bg-slate-100 text-slate-700"
              }`}
            title="Refresh requests"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={handleOpenCreateModal}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white shadow-sm transition cursor-pointer ${isAdmin
              ? "bg-orange-500 hover:bg-orange-600"
              : isCompany
                ? "bg-white/10 border border-white/25 hover:bg-white/20 backdrop-blur-sm"
                : "bg-blue-600 hover:bg-blue-700 shadow-blue-600/20"
              }`}
          >
            <MessageSquarePlus className="w-4 h-4" />
            Create New Request
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div
        className={`grid gap-3 sm:gap-4 ${isAdmin ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5"
          }`}
      >
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className={`rounded-2xl border p-4 shadow-sm ${cardSurface}`}>
              <div className="flex items-center justify-between">
                <span className={`text-xs font-semibold ${isDark ? "text-gray-400" : "text-gray-500"}`}>
                  {card.label}
                </span>
                <Icon className={`w-4 h-4 ${card.color}`} />
              </div>
              {stats === null && loading ? (
                <div className={`h-7 w-12 mt-2 rounded-lg animate-pulse ${isDark ? "bg-[#333333]" : "bg-gray-200"}`} />
              ) : (
                <div className="text-2xl font-extrabold mt-2">{card.value}</div>
              )}
            </div>
          );
        })}
      </div>

      {/* Tabs + Filters */}
      <div className={`rounded-2xl border p-4 sm:p-5 space-y-4 shadow-sm ${cardSurface}`}>
        <div
          className={`flex flex-wrap items-center justify-between gap-3 border-b pb-3 ${isAdmin
            ? isDark ? "border-[#383838]" : "border-gray-200"
            : "border-slate-200 dark:border-slate-800"
            }`}
        >
          <div className="flex flex-wrap gap-1.5">
            {STATUS_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setPage(1);
                  }}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${active
                    ? isAdmin
                      ? "bg-orange-500 text-white shadow-xs"
                      : "bg-blue-600 text-white shadow-xs"
                    : isAdmin
                      ? isDark
                        ? "bg-[#1E1E1E] text-gray-300 border border-[#383838] hover:text-white"
                        : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                      : isDark
                        ? "text-slate-400 hover:text-white hover:bg-slate-800"
                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                    }`}
                >
                  {tab.label}
                  {tab.id === "unread" && Number(stats?.unread || 0) > 0 && (
                    <span className="ml-1.5 px-1.5 py-0.5 rounded-full text-[10px] bg-rose-500 text-white">
                      {stats.unread}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleResetFilters}
            className={`inline-flex items-center gap-1 text-xs font-semibold hover:underline cursor-pointer ${isAdmin ? "text-orange-500" : "text-blue-500"
              }`}
          >
            <Filter className="w-3.5 h-3.5" />
            Reset Filters
          </button>
        </div>

        {/* Filter Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div className="relative lg:col-span-2">
            <Search
              className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${isAdmin ? "text-orange-500" : "text-slate-400"
                }`}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by ID, title, subject, sender, receiver..."
              className={`${controlSurface} w-full pl-8`}
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className={controlSurface}
          >
            <option value="all">All Statuses</option>
            <option value="Pending">Pending (Open)</option>
            <option value="Submitted">Submitted</option>
            <option value="Seen">Seen</option>
            <option value="In Progress">In Progress</option>
            <option value="Responded">Responded</option>
            <option value="Resolved">Resolved</option>
            <option value="Closed">Closed</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
            className={controlSurface}
          >
            <option value="all">All Priorities</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className={controlSurface}
          >
            <option value="all">All Categories</option>
            {(metadata?.categories || []).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value);
              setPage(1);
            }}
            className={controlSurface}
          >
            <option value="newest">Sort: Newest</option>
            <option value="updated">Sort: Recently Updated</option>
            <option value="priority">Sort: Highest Priority</option>
            <option value="status">Sort: Status</option>
            <option value="oldest">Sort: Oldest</option>
          </select>
        </div>

        {/* Date + Role Filters */}
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-gray-400">From:</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className={controlSurface}
            />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-gray-400">To:</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className={controlSurface}
            />
          </div>

          {isAdmin && (
            <>
              <select
                value={senderRoleFilter}
                onChange={(e) => {
                  setSenderRoleFilter(e.target.value);
                  setPage(1);
                }}
                className={controlSurface}
              >
                <option value="all">Sender Role: All</option>
                <option value="student">Student</option>
                <option value="mentor">Mentor</option>
                <option value="college">College</option>
                <option value="company">Company</option>
                <option value="admin">Admin</option>
              </select>

              <select
                value={receiverRoleFilter}
                onChange={(e) => {
                  setReceiverRoleFilter(e.target.value);
                  setPage(1);
                }}
                className={controlSurface}
              >
                <option value="all">Receiver Role: All</option>
                <option value="student">Student</option>
                <option value="mentor">Mentor</option>
                <option value="college">College</option>
                <option value="company">Company</option>
                <option value="admin">Admin</option>
                <option value="multiple">Group / Multiple</option>
              </select>
            </>
          )}
        </div>

        {/* Table */}
        <div
          className={`overflow-x-auto rounded-xl border ${isAdmin
            ? isDark ? "border-[#383838]" : "border-gray-200"
            : "border-slate-200 dark:border-slate-800"
            }`}
        >
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr
                className={`border-b text-[11px] uppercase tracking-wider font-bold ${isAdmin
                  ? isDark
                    ? "bg-[#1c1c1c] border-[#383838] text-gray-400"
                    : "bg-gray-50 border-gray-200 text-gray-500"
                  : isDark
                    ? "bg-slate-800/70 border-slate-800 text-slate-400"
                    : "bg-slate-50 border-slate-200 text-slate-500"
                  }`}
              >
                <th className="py-3 px-4">Request ID</th>
                <th className="py-3 px-4">Sender</th>
                <th className="py-3 px-4">Receiver</th>
                <th className="py-3 px-4">Category & Subject</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Receipt</th>
                <th className="py-3 px-4">Updated</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody
              className={`divide-y ${isAdmin ? "divide-gray-100 dark:divide-[#333333]" : "divide-slate-200 dark:divide-slate-800"
                }`}
            >
              {loading ? (
                Array.from({ length: 4 }, (_, idx) => (
                  <tr key={idx}>
                    <td colSpan={9} className="py-3.5 px-4">
                      <div
                        className={`h-8 rounded-lg animate-pulse ${
                          isDark ? "bg-[#2C2C2C]" : "bg-gray-100"
                        }`}
                      />
                    </td>
                  </tr>
                ))
              ) : requests.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-gray-400">
                    No requests match your current view. Click{" "}
                    <button
                      type="button"
                      onClick={handleOpenCreateModal}
                      className={`font-semibold hover:underline cursor-pointer ${isAdmin ? "text-orange-500" : "text-blue-500"
                        }`}
                    >
                      Create New Request
                    </button>{" "}
                    to start a conversation.
                  </td>
                </tr>
              ) : (
                requests.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => handleOpenRequest(item.id)}
                    className={`cursor-pointer transition ${item.isUnread
                      ? isAdmin
                        ? isDark
                          ? "bg-orange-500/10 hover:bg-orange-500/15"
                          : "bg-orange-50/60 hover:bg-orange-50"
                        : isDark
                          ? "bg-blue-950/25 hover:bg-blue-950/40"
                          : "bg-blue-50/60 hover:bg-blue-50"
                      : isAdmin
                        ? isDark
                          ? "hover:bg-[#2A2A2A]"
                          : "hover:bg-gray-50"
                        : isDark
                          ? "hover:bg-slate-800/50"
                          : "hover:bg-slate-50"
                      }`}
                  >
                    <td
                      className={`py-3 px-4 font-mono text-xs font-bold whitespace-nowrap ${isAdmin ? "text-orange-500" : "text-blue-500"
                        }`}
                    >
                      <div className="flex items-center gap-1.5">
                        {item.isUnread && (
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${isAdmin ? "bg-orange-500" : "bg-blue-500"
                              }`}
                            title="Unread"
                          />
                        )}
                        <span>{item.requestCode}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-xs">{item.senderName}</div>
                      <span className="uppercase text-[10px] text-gray-400 font-bold">
                        {item.senderRole}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-xs">{item.receiverName}</div>
                      <span className="uppercase text-[10px] text-gray-400 font-bold">
                        {item.receiverRole}
                      </span>
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <div className="font-semibold text-xs truncate">{item.title}</div>
                      <div className="text-[11px] text-gray-400 truncate">
                        {item.category} • {item.subject}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${PRIORITY_BADGE[item.priority] || PRIORITY_BADGE.Medium
                          }`}
                      >
                        {item.priority}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${STATUS_BADGE[item.status] || STATUS_BADGE.Submitted
                          }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs">
                      {item.seenAt ? (
                        <span className="inline-flex items-center gap-1 text-emerald-500 font-semibold">
                          <Eye className="w-3.5 h-3.5" />
                          Seen
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-gray-400">
                          <Send className="w-3 h-3" />
                          Delivered
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs text-gray-400">
                      {formatShortDate(item.lastMessageAt || item.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenRequest(item.id);
                        }}
                        title={`${item.viewCount ?? 0} unique recipient view(s) • ${item.messageCount || 0} repl${(item.messageCount || 0) === 1 ? "y" : "ies"}`}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${isAdmin
                          ? "bg-orange-500/10 text-orange-500 hover:bg-orange-500 hover:text-white"
                          : "bg-blue-600/10 text-blue-500 hover:bg-blue-600 hover:text-white"
                          }`}
                      >
                        View ({item.viewCount ?? 0})
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between text-xs pt-1">
          <span className="text-gray-400">
            Showing {requests.length} of {pagination.total} request(s)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className={`px-3 py-1.5 rounded-lg border disabled:opacity-40 cursor-pointer ${isAdmin
                ? isDark
                  ? "border-[#383838] hover:bg-[#2C2C2C]"
                  : "border-gray-200 hover:bg-gray-100"
                : isDark
                  ? "border-slate-700 hover:bg-slate-800"
                  : "border-slate-300 hover:bg-slate-100"
                }`}
            >
              Previous
            </button>
            <span className="font-semibold">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              className={`px-3 py-1.5 rounded-lg border disabled:opacity-40 cursor-pointer ${isAdmin
                ? isDark
                  ? "border-[#383838] hover:bg-[#2C2C2C]"
                  : "border-gray-200 hover:bg-gray-100"
                : isDark
                  ? "border-slate-700 hover:bg-slate-800"
                  : "border-slate-300 hover:bg-slate-100"
                }`}
            >
              Next
            </button>
          </div>
        </div>
      </div>

      <CreateRequestModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        metadata={metadata}
        loadingRecipients={loadingRecipients}
        isDark={isDark}
        onCreated={() => {
          loadRequests({ withStats: true });
        }}
      />

      <RequestDetailDrawer
        requestId={selectedRequestId}
        actorRole={actorRole}
        isDark={isDark}
        onClose={handleCloseDrawer}
        onUpdated={(updated) => {
          if (updated?.id) {
            setRequests((prev) => prev.map((r) => (r.id === updated.id ? { ...r, ...updated } : r)));
          }
          loadRequests({ withStats: true });
        }}
      />
    </div>
  );
}