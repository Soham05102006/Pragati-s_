
import { useState, useEffect, useRef } from "react";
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
} from "lucide-react";
import api from "../../../services/api";
import "../styles/companyDashboard.css";

const templates = {
  custom: {
    subject: "",
    message: "",
  },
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

// Returns a local datetime string suitable for datetime-local inputs.
const getLocalDateTime = (date) => {
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000)
    .toISOString()
    .slice(0, 16);
};

const CompanyMessages = () => {
  const [recipientGroup, setRecipientGroup] = useState("");

  const [channels, setChannels] = useState({
    email: true,
    sms: false,
    inApp: true,
  });

  const [templateKey, setTemplateKey] = useState("custom");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [isSending, setIsSending] = useState(false);

  const [isImmediate, setIsImmediate] = useState(true);
  const [scheduleTime, setScheduleTime] = useState("");

  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const textareaRef = useRef(null);

  const minimumScheduleTime = getLocalDateTime(
    new Date(Date.now() + 60000)
  );

  // FETCH NOTIFICATION HISTORY
  const fetchHistory = async () => {
    try {
      setLoadingHistory(true);

      const res = await api.get("/v1/company/notifications");

      const notificationData = res.data?.data;

      setHistory(
        Array.isArray(notificationData) ? notificationData : []
      );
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

  // FORMAT NOTIFICATION DATE
  const formatNotificationDate = (log) => {
    const status = String(log.status || "").toLowerCase();

    const dateValue =
      status === "sent"
        ? log.sentAt ||
          log.sent_at ||
          log.createdAt ||
          log.created_at
        : log.scheduledAt ||
          log.scheduled_at ||
          log.createdAt ||
          log.created_at;

    if (!dateValue) {
      return "Date not available";
    }

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
      return "Date not available";
    }

    return date.toLocaleString();
  };

  // TEMPLATE CHANGE
  const handleTemplateChange = (e) => {
    const key = e.target.value;

    setTemplateKey(key);

    const selected = templates[key];

    if (selected) {
      setSubject(selected.subject);
      setMessage(selected.message);
    }
  };

  // TOOLBAR FUNCTIONALITY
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

    const updatedText =
      text.substring(0, start) +
      replacement +
      text.substring(end);

    setMessage(updatedText);

    requestAnimationFrame(() => {
      textarea.focus();

      const newCursorPos = start + replacement.length;

      textarea.setSelectionRange(newCursorPos, newCursorPos);
    });
  };

  // CHANNEL TOGGLE
  const toggleChannel = (channel) => {
    setChannels((prev) => ({
      ...prev,
      [channel]: !prev[channel],
    }));
  };

  // RESET FORM
  const resetForm = () => {
    setSubject("");
    setMessage("");
    setRecipientGroup("");
    setTemplateKey("custom");
    setScheduleTime("");
    setIsImmediate(true);

    setChannels({
      email: true,
      sms: false,
      inApp: true,
    });
  };

  // SEND NOTIFICATION
  const handleSend = async () => {
    if (!recipientGroup.trim()) {
      toast.error("Please select a recipient.");
      return;
    }

    const activeChannels = Object.keys(channels).filter(
      (key) => channels[key]
    );

    if (activeChannels.length === 0) {
      toast.error(
        "Please select at least one transmission channel."
      );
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
        await api.post("/v1/company/notifications/schedule", {
          title: subject,
          message,
          recipientGroup,
          channels: activeChannels,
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

  // CHANNEL BUTTON
  const ChannelButton = ({ channel, label }) => (
    <button
      type="button"
      onClick={() => toggleChannel(channel)}
      aria-pressed={channels[channel]}
      className="flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300 cursor-pointer whitespace-nowrap"
    >
      {channels[channel] ? (
        <CheckSquare
          size={20}
          className="text-blue-500 dark:text-blue-400 shrink-0"
          fill="#eff6ff"
        />
      ) : (
        <Square
          size={20}
          className="text-slate-300 dark:text-slate-500 shrink-0"
        />
      )}

      {label}
    </button>
  );

  // STATUS BADGE
  const StatusBadge = ({ status }) => {
    const normalizedStatus = String(status || "").toLowerCase();

    const isSent = normalizedStatus === "sent";
    const isFailed = normalizedStatus === "failed";
    const isScheduled = normalizedStatus === "scheduled";

    const label = isSent
      ? "Sent"
      : isFailed
        ? "Failed"
        : isScheduled
          ? "Scheduled"
          : status || "Pending";

    const badgeClass = isSent
      ? "bg-emerald-50 text-emerald-700 border-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900"
      : isFailed
        ? "bg-red-50 text-red-700 border-red-100 dark:bg-red-950/40 dark:text-red-400 dark:border-red-900"
        : "bg-amber-50 text-amber-700 border-amber-100 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900";

    return (
      <span
        className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold whitespace-nowrap border ${badgeClass}`}
      >
        {label}
      </span>
    );
  };

  return (
    <div className="company-messages-page w-full min-w-0 max-w-full mx-auto space-y-5 md:space-y-6">

      {/* HEADER */}
      <div className="min-w-0">
        <h1 className="text-2xl sm:text-3xl font-black text-slate-800 dark:text-slate-100 tracking-tight break-words">
          Communication Center
        </h1>

        <p className="text-xs sm:text-sm font-semibold text-slate-400 dark:text-slate-400 mt-1">
          Send notifications and messages to candidates
        </p>
      </div>

      {/* MAIN CARD */}
      <div className="w-full min-w-0 bg-white dark:bg-[#1e293b] rounded-2xl md:rounded-[24px] border border-slate-100 dark:border-slate-700 p-4 sm:p-5 md:p-8 shadow-sm space-y-5 md:space-y-6">

        {/* RECIPIENTS */}
        <div className="space-y-2 min-w-0">
          <label className="block text-sm font-bold text-slate-700 dark:text-slate-200">
            Recipients
          </label>

          <div className="relative min-w-0">
            <span className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400">
              <Users size={18} />
            </span>

            <select
              value={recipientGroup}
              onChange={(e) => setRecipientGroup(e.target.value)}
              className="block w-full min-w-0 pl-12 pr-10 py-3 bg-white dark:bg-[#172235] border border-slate-200 dark:border-slate-600 rounded-xl text-slate-700 dark:text-slate-100 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm appearance-none cursor-pointer"
            >
              <option value="">Select a recipient...</option>
              <option value="all">All Applied Candidates</option>
              <option value="shortlisted">Shortlisted Candidates</option>
              <option value="interview">Interview Scheduled</option>
              <option value="offer">Offer Selection</option>
              <option value="custom">Custom Selection</option>
            </select>

            <div className="absolute inset-y-0 right-0 flex items-center pr-4 pointer-events-none text-slate-400">
              <svg
                className="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M19 9l-7 7-7-7"
                />
              </svg>
            </div>
          </div>
        </div>

        {/* SEND VIA + TEMPLATE */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 md:gap-6 min-w-0">

          {/* SEND VIA */}
          <div className="space-y-3 min-w-0">
            <label className="block text-sm font-bold text-slate-700 dark:text-slate-200">
              Send Via
            </label>

            <div className="flex flex-wrap items-center gap-4 sm:gap-6">
              <ChannelButton channel="email" label="Email" />
              <ChannelButton channel="sms" label="SMS" />
              <ChannelButton channel="inApp" label="In-App" />
            </div>
          </div>

          {/* TEMPLATE */}
          <div className="space-y-2 min-w-0">
            <label className="block text-sm font-bold text-slate-700 dark:text-slate-200">
              Template
            </label>

            <div className="relative">
              <select
                value={templateKey}
                onChange={handleTemplateChange}
                className="block w-full min-w-0 px-4 py-3 bg-white dark:bg-[#172235] border border-slate-200 dark:border-slate-600 rounded-xl text-slate-700 dark:text-slate-100 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm appearance-none cursor-pointer"
              >
                <option value="custom">Custom Message</option>
                <option value="interview">Interview Invitation</option>
                <option value="reminder">Assessment Reminder</option>
                <option value="offer">Offer Letter</option>
                <option value="rejection">Rejection Notice</option>
              </select>

              <div className="absolute inset-y-0 right-0 flex items-center pr-4 pointer-events-none text-slate-400">
                <svg
                  className="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* SUBJECT */}
        <div className="space-y-2 min-w-0">
          <label className="block text-sm font-bold text-slate-700 dark:text-slate-200">
            Subject
          </label>

          <div className="relative min-w-0">
            <span className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400">
              <Mail size={16} />
            </span>

            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Enter email subject..."
              className="block w-full min-w-0 pl-12 pr-4 py-3 bg-white dark:bg-[#172235] border border-slate-200 dark:border-slate-600 rounded-xl text-slate-800 dark:text-slate-100 placeholder-slate-400 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm"
            />
          </div>
        </div>

        {/* MESSAGE EDITOR */}
        <div className="space-y-2 min-w-0">
          <label className="block text-sm font-bold text-slate-700 dark:text-slate-200">
            Message
          </label>

          <div className="border border-slate-200 dark:border-slate-600 rounded-xl overflow-hidden shadow-sm min-w-0 w-full">

            {/* TOOLBAR */}
            <div className="bg-slate-50 dark:bg-[#172235] border-b border-slate-200 dark:border-slate-600 px-3 sm:px-4 py-2 flex items-center gap-2 sm:gap-4 flex-wrap">
              <button
                type="button"
                onClick={() => handleToolbarClick("bold")}
                className="text-xs font-bold text-slate-500 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white px-2 py-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                title="Bold"
              >
                B
              </button>

              <button
                type="button"
                onClick={() => handleToolbarClick("italic")}
                className="text-xs font-bold italic text-slate-500 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white px-2 py-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                title="Italic"
              >
                I
              </button>

              <button
                type="button"
                onClick={() => handleToolbarClick("underline")}
                className="text-xs font-bold underline text-slate-500 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white px-2 py-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                title="Underline"
              >
                U
              </button>

              <div className="h-4 w-px bg-slate-300 dark:bg-slate-600" />

              <button
                type="button"
                onClick={() => handleToolbarClick("link")}
                className="text-xs font-bold text-slate-500 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white px-2 py-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                title="Link"
              >
                Link
              </button>

              <button
                type="button"
                onClick={() => handleToolbarClick("list")}
                className="text-xs font-bold text-slate-500 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white px-2 py-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                title="List"
              >
                List
              </button>
            </div>

            {/* TEXTAREA */}
            <textarea
              ref={textareaRef}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={`Compose your message here...\n\nYou can use the following placeholders:\n{candidate_name}, {position}, {interview_date}, {company_name}`}
              rows={8}
              className="block w-full min-w-0 max-w-full p-3 sm:p-4 bg-white dark:bg-[#172235] border-0 text-slate-700 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 font-medium focus:outline-none focus:ring-0 text-sm leading-relaxed resize-y"
            />
          </div>
        </div>

        {/* PREVIEW VARIABLES */}
        <div className="bg-slate-50 dark:bg-[#111827] rounded-2xl p-4 sm:p-5 border border-slate-100 dark:border-slate-700 space-y-3 min-w-0">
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

                <span className="text-slate-400 dark:text-slate-500 font-normal">
                  →
                </span>

                <span className="break-words">
                  {value}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* DISPATCH SETTINGS */}
        <div className="p-4 sm:p-5 border border-slate-200 dark:border-slate-700 rounded-2xl bg-slate-50/50 dark:bg-[#111827] space-y-4 min-w-0">
          <label className="block text-sm font-bold text-slate-700 dark:text-slate-200">
            Dispatch Schedule
          </label>

          <div className="flex flex-col sm:flex-row flex-wrap items-start sm:items-center gap-4 sm:gap-6">
            <button
              type="button"
              onClick={() => setIsImmediate(true)}
              aria-pressed={isImmediate}
              className="flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              {isImmediate ? (
                <CheckSquare
                  size={20}
                  className="text-blue-500 dark:text-blue-400"
                  fill="#eff6ff"
                />
              ) : (
                <Square
                  size={20}
                  className="text-slate-300 dark:text-slate-500"
                />
              )}
              Send Immediately
            </button>

            <button
              type="button"
              onClick={() => setIsImmediate(false)}
              aria-pressed={!isImmediate}
              className="flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              {!isImmediate ? (
                <CheckSquare
                  size={20}
                  className="text-blue-500 dark:text-blue-400"
                  fill="#eff6ff"
                />
              ) : (
                <Square
                  size={20}
                  className="text-slate-300 dark:text-slate-500"
                />
              )}
              Schedule for Later
            </button>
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
                  className="block w-full sm:w-auto min-w-0 pl-10 pr-2 sm:pr-4 py-2 border border-slate-200 dark:border-slate-600 rounded-xl text-slate-700 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white dark:bg-[#1a233a]"
                />
              </div>

              <p className="text-xs font-medium text-slate-400 dark:text-slate-400 flex items-center gap-1">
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
            className="w-full sm:w-auto flex items-center justify-center gap-2.5 px-6 py-3 bg-[#06b6d4] hover:bg-[#0891b2] active:scale-95 transition-all text-white text-sm font-bold rounded-xl shadow-lg shadow-cyan-500/10 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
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

      {/* NOTIFICATION HISTORY */}
      <div className="w-full min-w-0 bg-white dark:bg-[#1e293b] rounded-2xl md:rounded-[24px] border border-slate-100 dark:border-slate-700 p-4 sm:p-5 md:p-8 shadow-sm space-y-5 md:space-y-6">

        {/* HISTORY HEADER */}
        <div className="flex items-center gap-2 pb-4 border-b border-slate-100 dark:border-slate-700 min-w-0">
          <History className="text-blue-500 w-5 h-5 shrink-0" />

          <h2 className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-100 break-words">
            Notification Dispatch History
          </h2>
        </div>

        {/* LOADING */}
        {loadingHistory ? (
          <div className="flex justify-center py-8">
            <span className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent" />
          </div>
        ) : history.length === 0 ? (
          <p className="text-slate-400 dark:text-slate-500 text-sm text-center py-6">
            No dispatch logs found.
          </p>
        ) : (
          <>
            {/* MOBILE HISTORY CARDS */}
            <div className="grid grid-cols-1 gap-3 md:hidden">
              {history.map((log, index) => (
                <div
                  key={log.notificationId || log.id || index}
                  className="w-full min-w-0 border border-slate-200 dark:border-slate-700 rounded-xl p-3 sm:p-4 space-y-3 bg-white dark:bg-[#172235]"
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

                    <StatusBadge status={log.status} />
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400 min-w-0">
                    <Clock size={13} className="shrink-0" />

                    <span className="break-words">
                      {formatNotificationDate(log)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* DESKTOP HISTORY TABLE */}
            <div className="hidden md:block w-full max-w-full overflow-x-auto company-history-scroll">
              <table className="w-full min-w-[500px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-700 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    <th className="pb-3 pl-2 pr-4">
                      Subject / Message
                    </th>

                    <th className="pb-3 px-3">
                      Status
                    </th>

                    <th className="pb-3 px-3">
                      Time
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-50 dark:divide-slate-700">
                  {history.map((log, index) => (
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
                        <StatusBadge status={log.status} />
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
  );
};

export default CompanyMessages;
