import { useState, useEffect, useRef, useMemo } from "react";
import toast from "react-hot-toast";
import {
  Mail,
  Users,
  Send,
  CheckSquare,
  Square,
  Calendar,
  Clock,
  History,
  MessageSquare,
  Search,
  ChevronDown,
} from "lucide-react";
import api from "../../../services/api";
import "../styles/companyDashboard.css";

const templates = {
  custom: { subject: "", message: "" },
  interview: {
    subject: "Interview Invitation - {company_name}",
    message:
      "Dear {candidate_name},\n\nWe are pleased to invite you for an interview for the {position} position. Your interview is scheduled for {interview_date}.\n\nPlease let us know if this time works for you.\n\nBest regards,\n{company_name}",
  },
  reminder: {
    subject: "Pending Assessment Reminder - {company_name}",
    message:
      "Dear {candidate_name},\n\nThis is a reminder to complete your pending assessment for the {position} position. Please complete it before the deadline.\n\nBest regards,\n{company_name}",
  },
  offer: {
    subject: "Job Offer: {position} - {company_name}",
    message:
      "Dear {candidate_name},\n\nCongratulations! We are thrilled to offer you the position of {position} at {company_name}.\n\nPlease find the detailed offer letter attached. We look forward to having you on board!\n\nBest regards,\n{company_name}",
  },
  rejection: {
    subject: "Application Update - {company_name}",
    message:
      "Dear {candidate_name},\n\nThank you for your interest in the {position} position at {company_name}. After careful consideration, we regret to inform you that we will not be moving forward with your application.\n\nWe wish you all the best in your future endeavors.\n\nBest regards,\n{company_name}",
  },
};

const previewData = {
  candidate_name: "Rahul Patil",
  interview_date: "May 15, 2026",
  position: "Software Engineer",
  company_name: "Your Company",
};

const getLocalDateTime = (date) => {
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 16);
};

// Pending / failed / kuch bhi ho -> sirf "sent" ya "scheduled" return karta h
/* ---------- Schedule tracking (backend schedule time na bheje tab bhi kaam karta h) ---------- */

const SCHEDULE_STORE_KEY = "company_scheduled_notifications";
let scheduleStore = null;

const loadScheduleStore = () => {
  if (scheduleStore) return scheduleStore;
  try {
    const raw = localStorage.getItem(SCHEDULE_STORE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    scheduleStore = Array.isArray(parsed) ? parsed : [];
  } catch {
    scheduleStore = [];
  }
  return scheduleStore;
};

const saveScheduleStore = (list) => {
  scheduleStore = list;
  try {
    localStorage.setItem(SCHEDULE_STORE_KEY, JSON.stringify(list.slice(-200)));
  } catch {
    /* ignore */
  }
};

// Jab user "Schedule" dabata h tab entry save hoti h (id ki zarurat nahi, title + message + time se match hota h)
const addScheduledEntry = ({ title, message, scheduleTime }) => {
  saveScheduleStore([
    ...loadScheduleStore(),
    { title, message, scheduleTime, savedAt: Date.now() },
  ]);
};

const normalizeText = (v) => String(v || "").replace(/\s+/g, " ").trim();

// Mail us hi waqt bani honi chahiye jab schedule dabaya tha (sirf 2 min ka fark, ya server time zone ka fark)
const timeMatches = (diff) => {
  const tolerance = 2 * 60 * 1000;
  const tzShift = Math.abs(new Date().getTimezoneOffset()) * 60 * 1000;
  return diff <= tolerance || Math.abs(diff - tzShift) <= tolerance;
};

const getStoredSchedule = (log) => {
  const store = loadScheduleStore();
  if (!store.length) return null;

  const title = normalizeText(log.title || log.subject);
  const message = normalizeText(log.message);
  const created = new Date(
    log.createdAt || log.created_at || log.sentAt || log.sent_at || 0
  ).getTime();

  let best = null;
  let bestDiff = Infinity;

  store.forEach((entry) => {
    if (normalizeText(entry.title) !== title) return;
    if (normalizeText(entry.message) !== message) return;

    if (!created) {
      if (bestDiff === Infinity) best = entry;
      return;
    }

    const diff = Math.abs(created - entry.savedAt);
    if (timeMatches(diff) && diff < bestDiff) {
      best = entry;
      bestDiff = diff;
    }
  });

  return best ? best.scheduleTime : null;
};

// Log m se schedule time dhundta h (kisi bhi naam se: scheduledAt, schedule_time, scheduled_for, sendAt...)
const getScheduleValue = (log) => {
  if (!log || typeof log !== "object") return null;

  const stored = getStoredSchedule(log);
  if (stored) return stored;

  const knownKeys = [
    "scheduledAt", "scheduled_at", "scheduleTime", "schedule_time",
    "scheduledFor", "scheduled_for", "scheduledTime", "scheduled_time",
    "scheduleDate", "schedule_date", "scheduledDate", "scheduled_date",
    "sendAt", "send_at", "sendTime", "send_time", "sendOn", "send_on",
  ];
  for (const k of knownKeys) {
    if (log[k]) return log[k];
  }

  // koi bhi key jisme "schedul" ho aur value valid date ho
  for (const k of Object.keys(log)) {
    if (/schedul/i.test(k) && log[k] && !Number.isNaN(new Date(log[k]).getTime())) {
      return log[k];
    }
  }
  return null;
};

const getDisplayStatus = (log) => {
  const st = String(log.status || "").toLowerCase();

  // Jo mail is page se "Schedule for Later" se bheji gayi, jab tak time nahi aata tab tak Scheduled
  const storedSchedule = getStoredSchedule(log);
  if (storedSchedule) {
    const sd = new Date(storedSchedule);
    if (!Number.isNaN(sd.getTime()) && sd.getTime() > Date.now()) return "scheduled";
  }

  // Backend ne already sent bol diya
  if (st === "sent" || st === "delivered" || st === "completed") return "sent";

  // Backend ne scheduled bol diya
  if (st === "scheduled" || st === "queued") return "scheduled";

  // Pending / failed / unknown: schedule time dekho
  const scheduledValue = getScheduleValue(log);
  if (scheduledValue) {
    const d = new Date(scheduledValue);
    if (!Number.isNaN(d.getTime()) && d.getTime() > Date.now()) return "scheduled";
  }

  // Schedule time nahi h ya nikal chuka h
  return "sent";
};

const cardClass =
  "w-full min-w-0 bg-white dark:bg-[#0b1220] rounded-3xl border border-slate-200 dark:border-slate-600/70 shadow-sm";

const inputClass =
  "block w-full min-w-0 bg-white dark:bg-[#111a2e] border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 text-sm";

const labelClass =
  "block text-sm font-bold text-slate-700 dark:text-slate-200";

// ---------- Header (same design as TrainingHeader) ----------

const MessagesHeader = ({ total, sent, scheduled }) => {
  const stats = [
    { label: "Total", value: total },
    { label: "Sent", value: sent },
    { label: "Scheduled", value: scheduled },
  ].filter((item) => typeof item.value === "number");

  return (
    <div
      className="
        messages-hero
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
            <MessageSquare size={14} style={{ color: "#ffffff" }} />
            <span
              className="text-xs font-semibold"
              style={{ color: "#ffffff" }}
            >
              Communication center
            </span>
          </div>

          <h1
            className="text-3xl font-extrabold tracking-tight sm:text-4xl"
            style={{ color: "#ffffff" }}
          >
            Communication Center
          </h1>

          <p
            className="mt-2 max-w-xl text-sm leading-6"
            style={{ color: "rgba(255,255,255,0.85)" }}
          >
            Send notifications and messages to candidates
          </p>
        </div>

        {/* Right: stat boxes */}
        {stats.length > 0 && (
          <div className="flex shrink-0 gap-3">
            {stats.map((item) => (
              <div
                key={item.label}
                className="min-w-[110px] flex-1 rounded-2xl border border-white/25 bg-white/15 px-4 py-4 text-center sm:flex-none sm:px-5"
              >
                <strong
                  className="block text-3xl font-extrabold leading-tight"
                  style={{ color: "#ffffff" }}
                >
                  {item.value}
                </strong>
                <span
                  className="text-xs font-medium"
                  style={{ color: "rgba(255,255,255,0.8)" }}
                >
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

// ---------- Small components ----------

const ChannelButton = ({ checked, onClick, label }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={checked}
    className="flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300 cursor-pointer whitespace-nowrap"
  >
    {checked ? (
      <CheckSquare size={20} className="text-indigo-500 dark:text-indigo-400 shrink-0" />
    ) : (
      <Square size={20} className="text-slate-300 dark:text-slate-500 shrink-0" />
    )}
    {label}
  </button>
);

const StatusBadge = ({ status }) => {
  const s = String(status || "").toLowerCase();
  const isSent = s === "sent";

  const label = isSent ? "Sent" : "Scheduled";

  const cls = isSent
    ? "bg-emerald-50 text-emerald-600 border-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/30"
    : "bg-cyan-50 text-cyan-600 border-cyan-100 dark:bg-cyan-500/10 dark:text-cyan-300 dark:border-cyan-500/30";

  return (
    <span
      className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap border ${cls}`}
    >
      {label}
    </span>
  );
};

// ---------- Main component ----------

const CompanyMessages = () => {
  const [recipientGroup, setRecipientGroup] = useState("");
  const [channels, setChannels] = useState({ email: true, sms: false, inApp: true });
  const [templateKey, setTemplateKey] = useState("custom");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isImmediate, setIsImmediate] = useState(true);
  const [scheduleTime, setScheduleTime] = useState("");

  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [tick, setTick] = useState(0); // har 30 sec m status dobara check karne ke liye

  const textareaRef = useRef(null);

  const minimumScheduleTime = getLocalDateTime(new Date(Date.now() + 60000));

  const fetchHistory = async () => {
    try {
      setLoadingHistory(true);
      const res = await api.get("/v1/company/notifications");
      const data = res.data?.data;
      // TEMP DEBUG: browser console (F12) m dekho, sahi ho jaye to ye line hata dena
      console.log("NOTIFICATION HISTORY SAMPLE:", Array.isArray(data) ? data.slice(0, 3) : data);
      const list = Array.isArray(data) ? data : [];
      setHistory(list);
    } catch (err) {
      console.error("Error loading notification history:", err);
      toast.error("Unable to load notification history.");
      setHistory([]);
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  // Har 30 second m Scheduled -> Sent apne aap update hota rahe
  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 30000);
    return () => clearInterval(timer);
  }, []);

  const stats = useMemo(() => {
    const count = (st) => history.filter((h) => getDisplayStatus(h) === st).length;
    return {
      total: history.length,
      sent: count("sent"),
      scheduled: count("scheduled"),
    };
  }, [history, tick]);

  const filteredHistory = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return history.filter((log) => {
      const st = getDisplayStatus(log);
      if (statusFilter !== "all" && st !== statusFilter) return false;
      if (!term) return true;
      const text = `${log.title || log.subject || ""} ${log.message || ""}`.toLowerCase();
      return text.includes(term);
    });
  }, [history, searchTerm, statusFilter, tick]);

  const formatNotificationDate = (log) => {
    const status = getDisplayStatus(log);
    const dateValue =
      status === "sent"
        ? log.sentAt || log.sent_at || log.createdAt || log.created_at
        : getScheduleValue(log) || log.createdAt || log.created_at;

    if (!dateValue) return "Date not available";
    const date = new Date(dateValue);
    if (Number.isNaN(date.getTime())) return "Date not available";
    return date.toLocaleString();
  };

  const handleTemplateChange = (e) => {
    const key = e.target.value;
    setTemplateKey(key);
    const selected = templates[key];
    if (selected) {
      setSubject(selected.subject);
      setMessage(selected.message);
    }
  };

  const handleToolbarClick = (action) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;
    const selectedText = text.substring(start, end);

    let replacement = "";
    switch (action) {
      case "bold":
        replacement = `**${selectedText || "text"}**`;
        break;
      case "italic":
        replacement = `*${selectedText || "text"}*`;
        break;
      case "underline":
        replacement = `<u>${selectedText || "text"}</u>`;
        break;
      case "link":
        replacement = `[${selectedText || "Link Text"}](https://example.com)`;
        break;
      case "list":
        replacement = `\n- ${selectedText || "Item"}`;
        break;
      default:
        return;
    }

    setMessage(text.substring(0, start) + replacement + text.substring(end));

    requestAnimationFrame(() => {
      textarea.focus();
      const pos = start + replacement.length;
      textarea.setSelectionRange(pos, pos);
    });
  };

  const toggleChannel = (channel) =>
    setChannels((prev) => ({ ...prev, [channel]: !prev[channel] }));

  const resetForm = () => {
    setSubject("");
    setMessage("");
    setRecipientGroup("");
    setTemplateKey("custom");
    setScheduleTime("");
    setIsImmediate(true);
    setChannels({ email: true, sms: false, inApp: true });
  };

  const handleSend = async () => {
    if (!recipientGroup.trim()) {
      toast.error("Please select a recipient.");
      return;
    }

    const activeChannels = Object.keys(channels).filter((k) => channels[k]);

    if (activeChannels.length === 0) {
      toast.error("Please select at least one transmission channel.");
      return;
    }
    if (!subject.trim() && channels.email) {
      toast.error("Please enter a subject line for your email.");
      return;
    }
    if (!message.trim()) {
      toast.error("Please compose a message before sending.");
      return;
    }
    if (!isImmediate) {
      if (!scheduleTime) {
        toast.error("Please select a schedule date and time.");
        return;
      }
      if (new Date(scheduleTime).getTime() <= Date.now()) {
        toast.error("Please select a future date and time.");
        return;
      }
    }

    setIsSending(true);

    try {
      if (isImmediate) {
        await api.post("/v1/company/notifications/send", {
          title: subject,
          message,
          recipientGroup,
          channels: activeChannels,
        });
        toast.success("Notification sent successfully!");
      } else {
        const scheduleRes = await api.post("/v1/company/notifications/schedule", {
          title: subject,
          message,
          recipientGroup,
          channels: activeChannels,
          scheduleTime,
        });

        console.log("SCHEDULE RESPONSE:", scheduleRes?.data);
        addScheduledEntry({
          title: subject,
          message,
          scheduleTime,
        });

        toast.success("Notification scheduled successfully!");
      }

      resetForm();
      await fetchHistory();
    } catch (err) {
      console.error("Notification error:", err);
      toast.error(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Failed to submit notification."
      );
    } finally {
      setIsSending(false);
    }
  };

  const toolbarBtn =
    "text-xs font-bold text-slate-500 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white px-2 py-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700";

  return (
    <div className="company-messages-page w-full min-w-0 max-w-full mx-auto space-y-5 md:space-y-6">
      {/* ================= HERO ================= */}
      <MessagesHeader
        total={stats.total}
        sent={stats.sent}
        scheduled={stats.scheduled}
      />

      {/* ================= COMPOSE CARD ================= */}
      <div className={`${cardClass} p-4 sm:p-5 md:p-8 space-y-5 md:space-y-6`}>
        {/* RECIPIENTS */}
        <div className="space-y-2 min-w-0">
          <label className={labelClass}>Recipients</label>

          <div className="relative min-w-0">
            <span className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400">
              <Users size={18} />
            </span>

            <select
              value={recipientGroup}
              onChange={(e) => setRecipientGroup(e.target.value)}
              className={`${inputClass} pl-12 pr-10 py-3 appearance-none cursor-pointer`}
            >
              <option value="">Select a recipient...</option>
              <option value="all">All Applied Candidates</option>
              <option value="shortlisted">Shortlisted Candidates</option>
              <option value="interview">Interview Scheduled</option>
              <option value="offer">Offer Selection</option>
              <option value="custom">Custom Selection</option>
            </select>

            <span className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none text-slate-400">
              <ChevronDown size={16} />
            </span>
          </div>
        </div>

        {/* SEND VIA + TEMPLATE */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 md:gap-6 min-w-0">
          <div className="space-y-3 min-w-0">
            <label className={labelClass}>Send Via</label>
            <div className="flex flex-wrap items-center gap-4 sm:gap-6">
              <ChannelButton
                checked={channels.email}
                onClick={() => toggleChannel("email")}
                label="Email"
              />
              <ChannelButton
                checked={channels.sms}
                onClick={() => toggleChannel("sms")}
                label="SMS"
              />
              <ChannelButton
                checked={channels.inApp}
                onClick={() => toggleChannel("inApp")}
                label="In-App"
              />
            </div>
          </div>

          <div className="space-y-2 min-w-0">
            <label className={labelClass}>Template</label>
            <div className="relative">
              <select
                value={templateKey}
                onChange={handleTemplateChange}
                className={`${inputClass} px-4 pr-10 py-3 appearance-none cursor-pointer`}
              >
                <option value="custom">Custom Message</option>
                <option value="interview">Interview Invitation</option>
                <option value="reminder">Assessment Reminder</option>
                <option value="offer">Offer Letter</option>
                <option value="rejection">Rejection Notice</option>
              </select>
              <span className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none text-slate-400">
                <ChevronDown size={16} />
              </span>
            </div>
          </div>
        </div>

        {/* SUBJECT */}
        <div className="space-y-2 min-w-0">
          <label className={labelClass}>Subject</label>
          <div className="relative min-w-0">
            <span className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400">
              <Mail size={16} />
            </span>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Enter email subject..."
              className={`${inputClass} pl-12 pr-4 py-3`}
            />
          </div>
        </div>

        {/* MESSAGE */}
        <div className="space-y-2 min-w-0">
          <label className={labelClass}>Message</label>

          <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden shadow-sm min-w-0 w-full">
            <div className="bg-slate-50 dark:bg-[#111a2e] border-b border-slate-200 dark:border-slate-700 px-3 sm:px-4 py-2 flex items-center gap-2 sm:gap-4 flex-wrap">
              <button type="button" onClick={() => handleToolbarClick("bold")} className={toolbarBtn} title="Bold">
                B
              </button>
              <button type="button" onClick={() => handleToolbarClick("italic")} className={`${toolbarBtn} italic`} title="Italic">
                I
              </button>
              <button type="button" onClick={() => handleToolbarClick("underline")} className={`${toolbarBtn} underline`} title="Underline">
                U
              </button>

              <div className="h-4 w-px bg-slate-300 dark:bg-slate-600" />

              <button type="button" onClick={() => handleToolbarClick("link")} className={toolbarBtn} title="Link">
                Link
              </button>
              <button type="button" onClick={() => handleToolbarClick("list")} className={toolbarBtn} title="List">
                List
              </button>
            </div>

            <textarea
              ref={textareaRef}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={`Compose your message here...\n\nYou can use the following placeholders:\n{candidate_name}, {position}, {interview_date}, {company_name}`}
              rows={8}
              className="block w-full min-w-0 max-w-full p-3 sm:p-4 bg-white dark:bg-[#111a2e] border-0 text-slate-700 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 font-medium focus:outline-none focus:ring-0 text-sm leading-relaxed resize-y"
            />
          </div>
        </div>

        {/* PREVIEW VARIABLES */}
        <div className="bg-slate-50 dark:bg-[#0f172a] rounded-2xl p-4 sm:p-5 border border-slate-200 dark:border-slate-700 space-y-3 min-w-0">
          <h4 className="text-xs font-bold text-slate-500 dark:text-slate-300 uppercase tracking-wider">
            Preview Variables
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 min-w-0">
            {Object.entries(previewData).map(([key, value]) => (
              <div
                key={key}
                className="flex flex-wrap items-center gap-2 sm:gap-3 text-sm font-semibold text-slate-700 dark:text-slate-200 min-w-0"
              >
                <code className="bg-slate-200/60 dark:bg-slate-700 px-2 py-1 rounded text-slate-600 dark:text-slate-200 font-mono text-xs font-medium break-all">
                  {`{${key}}`}
                </code>
                <span className="text-slate-400 dark:text-slate-500 font-normal">→</span>
                <span className="break-words">{value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* DISPATCH SCHEDULE */}
        <div className="p-4 sm:p-5 border border-slate-200 dark:border-slate-700 rounded-2xl bg-slate-50/50 dark:bg-[#0f172a] space-y-4 min-w-0">
          <label className={labelClass}>Dispatch Schedule</label>

          <div className="flex flex-col sm:flex-row flex-wrap items-start sm:items-center gap-4 sm:gap-6">
            <ChannelButton
              checked={isImmediate}
              onClick={() => setIsImmediate(true)}
              label="Send Immediately"
            />
            <ChannelButton
              checked={!isImmediate}
              onClick={() => setIsImmediate(false)}
              label="Schedule for Later"
            />
          </div>

          {!isImmediate && (
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4 pt-2 min-w-0">
              <div className="w-full sm:w-auto min-w-0 relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 dark:text-slate-500">
                  <Calendar size={15} />
                </span>
                <input
                  type="datetime-local"
                  value={scheduleTime}
                  min={minimumScheduleTime}
                  onChange={(e) => setScheduleTime(e.target.value)}
                  className={`${inputClass} sm:w-auto pl-10 pr-2 sm:pr-4 py-2`}
                />
              </div>

              <p className="text-xs font-medium text-slate-400 flex items-center gap-1">
                <Clock size={12} className="shrink-0" />
                Choose the exact date and time for dispatch.
              </p>
            </div>
          )}
        </div>

        {/* ACTION BAR */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-4 border-t border-slate-100 dark:border-slate-700">
          <p className="text-sm font-semibold text-slate-500 dark:text-slate-400 text-center sm:text-left">
            {recipientGroup
              ? "Dispatching to selected candidate segments"
              : "Please select a recipient to dispatch"}
          </p>

          <button
            type="button"
            onClick={handleSend}
            disabled={isSending}
            className="w-full sm:w-auto flex items-center justify-center gap-2.5 px-6 py-3 text-white text-sm font-bold rounded-xl shadow-lg shadow-indigo-500/20 active:scale-95 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed hover:brightness-110"
            style={{ background: "linear-gradient(90deg, #6366f1, #8b5cf6)" }}
          >
            {isSending ? (
              <span className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
            ) : isImmediate ? (
              <Send size={15} />
            ) : (
              <Calendar size={15} />
            )}

            {isSending
              ? "Processing..."
              : isImmediate
                ? "Send Notification"
                : "Schedule Notification"}
          </button>
        </div>
      </div>

      {/* ================= HISTORY ================= */}
      <div className={`${cardClass} overflow-hidden`}>
        {/* SEARCH + FILTER BAR */}
        <div className="p-4 sm:p-5 flex flex-col md:flex-row gap-3 md:gap-4 border-b border-slate-100 dark:border-slate-700">
          <div className="relative flex-1 min-w-0">
            <span className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400">
              <Search size={18} />
            </span>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search notifications..."
              className={`${inputClass} pl-12 pr-4 py-3.5`}
            />
          </div>

          <div className="relative md:w-48">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={`${inputClass} px-4 pr-10 py-3.5 appearance-none cursor-pointer font-semibold`}
            >
              <option value="all">Status</option>
              <option value="sent">Sent</option>
              <option value="scheduled">Scheduled</option>
            </select>
            <span className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none text-slate-400">
              <ChevronDown size={16} />
            </span>
          </div>
        </div>

        {/* HEADER */}
        <div className="flex items-center gap-2 px-4 sm:px-6 pt-5 min-w-0">
          <History className="text-indigo-500 w-5 h-5 shrink-0" />
          <h2 className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-100 break-words">
            Notification Dispatch History
          </h2>
        </div>

        <div className="p-4 sm:p-6">
          {loadingHistory ? (
            <div className="flex justify-center py-8">
              <span className="animate-spin rounded-full h-8 w-8 border-2 border-indigo-500 border-t-transparent" />
            </div>
          ) : filteredHistory.length === 0 ? (
            <p className="text-slate-400 dark:text-slate-500 text-sm text-center py-6">
              No dispatch logs found.
            </p>
          ) : (
            <>
              {/* MOBILE CARDS */}
              <div className="grid grid-cols-1 gap-3 md:hidden">
                {filteredHistory.map((log, index) => (
                  <div
                    key={log.notificationId || log.id || index}
                    className="w-full min-w-0 border border-slate-200 dark:border-slate-700 rounded-xl p-3 sm:p-4 space-y-3 bg-white dark:bg-[#111a2e]"
                  >
                    <div className="flex items-start justify-between gap-3 min-w-0">
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 break-words">
                          {log.title || log.subject || "Untitled notification"}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 whitespace-pre-wrap break-words line-clamp-4">
                          {log.message || "No message available"}
                        </p>
                      </div>
                      <StatusBadge status={getDisplayStatus(log)} />
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400 min-w-0">
                      <Clock size={13} className="shrink-0" />
                      <span className="break-words">{formatNotificationDate(log)}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* DESKTOP TABLE */}
              <div className="hidden md:block w-full max-w-full overflow-x-auto company-history-scroll">
                <table className="w-full min-w-[500px] text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-700 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      <th className="pb-3 pl-2 pr-4">Subject / Message</th>
                      <th className="pb-3 px-3">Status</th>
                      <th className="pb-3 px-3">Time</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-50 dark:divide-slate-700/60">
                    {filteredHistory.map((log, index) => (
                      <tr
                        key={log.notificationId || log.id || index}
                        className="text-sm hover:bg-slate-50/50 dark:hover:bg-slate-700/30 transition"
                      >
                        <td className="py-4 pl-2 pr-4 max-w-xs">
                          <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                            {log.title || log.subject || "Untitled notification"}
                          </p>
                          <p className="text-xs text-slate-400 dark:text-slate-500 truncate mt-1">
                            {log.message || "No message available"}
                          </p>
                        </td>

                        <td className="py-4 px-3">
                          <StatusBadge status={getDisplayStatus(log)} />
                        </td>

                        <td className="py-4 px-3 text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {formatNotificationDate(log)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default CompanyMessages;