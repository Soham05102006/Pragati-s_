import React, { useEffect, useState } from "react";
import {
  CheckCheck,
  Clock,
  Download,
  Eye,
  Paperclip,
  Send,
  ShieldCheck,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  downloadRequestAttachment,
  getRequestDetails,
  replyToRequest,
  updateRequestStatus,
} from "./requestService";

const STATUS_STYLES = {
  Submitted: "bg-slate-500/15 text-slate-500 dark:text-slate-300 border-slate-500/30",
  Seen: "bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30",
  "In Progress": "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
  Responded: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30",
  Resolved: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
  Closed: "bg-zinc-500/15 text-zinc-600 dark:text-zinc-400 border-zinc-500/30",
};

const ADMIN_STATUS_STYLES = {
  Submitted: "bg-gray-500/10 border-gray-500/25 text-gray-500 dark:text-gray-300",
  Seen: "bg-orange-500/10 border-orange-500/25 text-orange-500 dark:text-orange-400",
  "In Progress": "bg-amber-500/10 border-amber-500/25 text-amber-600 dark:text-amber-400",
  Responded: "bg-sky-500/10 border-sky-500/25 text-sky-600 dark:text-sky-400",
  Resolved: "bg-emerald-500/10 border-emerald-500/25 text-emerald-600 dark:text-emerald-400",
  Closed: "bg-zinc-500/10 border-zinc-500/25 text-zinc-500 dark:text-zinc-400",
};

const PRIORITY_STYLES = {
  High: "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30",
  Medium: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
  Low: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
};

const ADMIN_PRIORITY_STYLES = {
  High: "bg-rose-500/10 border-rose-500/25 text-rose-500 dark:text-rose-400",
  Medium: "bg-amber-500/10 border-amber-500/25 text-amber-600 dark:text-amber-400",
  Low: "bg-emerald-500/10 border-emerald-500/25 text-emerald-600 dark:text-emerald-400",
};

const formatDateTime = (value) => {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

export default function RequestDetailDrawer({
  requestId,
  actorRole,
  isDark,
  onClose,
  onUpdated,
}) {
  const isAdminTheme = actorRole === "admin";
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [replyText, setReplyText] = useState("");
  const [replyFile, setReplyFile] = useState(null);
  const [sendingReply, setSendingReply] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  useEffect(() => {
    if (!requestId) return;
    let active = true;
    setLoading(true);
    getRequestDetails(requestId)
      .then((data) => {
        if (!active) return;
        setDetail(data);
        onUpdated?.(data?.request);
      })
      .catch((err) => {
        if (!active) return;
        toast.error(err?.response?.data?.message || "Failed to load request details");
        onClose?.();
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [requestId]);

  useEffect(() => {
    if (!requestId) return undefined;
    const handleKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [requestId, onClose]);

  if (!requestId) return null;

  const req = detail?.request;
  const messages = detail?.messages || [];
  const recipients = detail?.recipients || [];

  const availableStatuses = (() => {
    if (!req) return [];
    if (actorRole === "admin" || req.isRecipient) {
      return ["Seen", "In Progress", "Responded", "Resolved", "Closed"];
    }
    if (req.isSender) {
      return ["In Progress", "Resolved", "Closed"];
    }
    return [];
  })();

  const handleStatusChange = async (nextStatus) => {
    if (!req || nextStatus === req.status) return;
    try {
      setUpdatingStatus(true);
      const updated = await updateRequestStatus(req.id, nextStatus);
      setDetail(updated);
      onUpdated?.(updated?.request);
      toast.success(`Status updated to ${nextStatus}`);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update status");
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleReplySubmit = async (e) => {
    e.preventDefault();
    if (!replyText.trim()) {
      toast.error("Please enter a reply message");
      return;
    }
    try {
      setSendingReply(true);
      const updated = await replyToRequest(req.id, replyText.trim(), replyFile);
      setDetail(updated);
      setReplyText("");
      setReplyFile(null);
      onUpdated?.(updated?.request);
      toast.success("Reply sent");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to send reply");
    } finally {
      setSendingReply(false);
    }
  };

  const handleDownload = async (url, name) => {
    try {
      await downloadRequestAttachment(url, name);
    } catch {
      toast.error("Failed to download attachment");
    }
  };

  const mutedText = isDark ? "text-gray-400" : "text-gray-500";
  const drawerBg = isAdminTheme
    ? isDark
      ? "bg-[#242424] border-[#383838] text-white"
      : "bg-white border-gray-200 text-gray-900"
    : isDark
      ? "bg-slate-900 border-slate-800 text-slate-100"
      : "bg-white border-slate-200 text-slate-900";

  const barBg = isAdminTheme
    ? isDark
      ? "border-[#383838] bg-[#1E1E1E]/95 text-white"
      : "border-gray-200 bg-white/95 text-gray-900 shadow-xs"
    : isDark
      ? "border-slate-800 bg-slate-900"
      : "border-slate-100 bg-slate-50/80";

  const sectionBg = isAdminTheme
    ? isDark
      ? "border-[#383838] bg-[#1E1E1E]"
      : "border-gray-200 bg-gray-50"
    : isDark
      ? "border-slate-800 bg-slate-800/40"
      : "border-slate-200 bg-slate-50/70";

  const subCardBg = isAdminTheme
    ? isDark
      ? "border-[#383838] bg-[#242424]"
      : "border-gray-200 bg-white"
    : isDark
      ? "border-slate-700/70 bg-slate-900/40"
      : "border-slate-200 bg-white";

  const statusMap = isAdminTheme ? ADMIN_STATUS_STYLES : STATUS_STYLES;
  const priorityMap = isAdminTheme ? ADMIN_PRIORITY_STYLES : PRIORITY_STYLES;
  const accentText = isAdminTheme ? "text-orange-500" : "text-blue-500";
  const accentBtn = isAdminTheme ? "bg-orange-500 hover:bg-orange-600 text-white" : "bg-blue-600 hover:bg-blue-700 text-white";

  return (
    <div
      className={`fixed inset-0 flex justify-end transition-opacity ${
        isAdminTheme ? "z-[70] bg-black/60 backdrop-blur-sm" : "z-[1200] bg-black/55 backdrop-blur-xs"
      }`}
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className={`h-full flex flex-col border-l shadow-2xl ${
          isAdminTheme ? "w-full md:w-[650px]" : "w-full max-w-2xl"
        } ${drawerBg}`}
      >
        {/* Header */}
        <div
          className={`flex items-start justify-between gap-4 px-6 py-5 border-b shrink-0 backdrop-blur-md ${barBg}`}
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-xs font-mono font-bold uppercase tracking-wider ${accentText}`}
              >
                {req?.requestCode || `#${requestId}`}
              </span>
              {req && (
                <>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                      statusMap[req.status] || statusMap.Submitted
                    }`}
                  >
                    {req.status}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                      priorityMap[req.priority] || priorityMap.Medium
                    }`}
                  >
                    {req.priority} Priority
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                      isAdminTheme
                        ? isDark
                          ? "bg-[#242424] border-[#383838] text-gray-300"
                          : "bg-gray-100 border-gray-200 text-gray-700"
                        : isDark
                          ? "bg-slate-800 border-slate-700 text-slate-300"
                          : "bg-slate-100 border-slate-200 text-slate-700"
                    }`}
                  >
                    {req.category}
                  </span>
                </>
              )}
            </div>
            <h3 className="text-lg sm:text-xl font-bold mt-1.5 truncate">
              {req?.title || "Loading request..."}
            </h3>
            {req?.subject && (
              <p className={`text-xs mt-0.5 ${mutedText}`}>
                Subject: {req.subject}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`shrink-0 transition cursor-pointer ${
              isAdminTheme
                ? `px-3 py-1.5 rounded-xl border text-xs font-semibold ${
                    isDark
                      ? "border-[#383838] text-gray-300 hover:bg-[#2A2A2A] hover:text-white"
                      : "border-gray-200 text-gray-700 hover:bg-gray-100"
                  }`
                : `p-2 rounded-lg ${
                    isDark ? "hover:bg-slate-800 text-slate-400" : "hover:bg-slate-200 text-slate-600"
                  }`
            }`}
            aria-label="Close drawer"
          >
            {isAdminTheme ? "Close" : <X className="w-5 h-5" />}
          </button>
        </div>

        {/* Body */}
        <div
          className={`flex-1 overflow-y-auto p-6 space-y-5 [scrollbar-width:thin] ${
            isDark ? "[scrollbar-color:#444444_transparent]" : "[scrollbar-color:#cbd5e1_transparent]"
          }`}
        >
          {loading ? (
            <div className="space-y-4 animate-pulse">
              <div className={`h-24 rounded-2xl ${isDark ? "bg-[#2C2C2C]" : "bg-gray-200"}`} />
              <div className={`h-36 rounded-2xl ${isDark ? "bg-[#2C2C2C]" : "bg-gray-200"}`} />
              <div className={`h-24 rounded-2xl ${isDark ? "bg-[#2C2C2C]" : "bg-gray-200"}`} />
            </div>
          ) : req ? (
            <>
              {/* Participants & Read Receipt Tracking */}
              <section className={`rounded-2xl border p-5 space-y-4 ${sectionBg}`}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className={`rounded-2xl border p-3.5 shadow-xs ${subCardBg}`}>
                    <span className={`block uppercase text-[10px] font-bold tracking-wider ${accentText}`}>
                      From (Sender)
                    </span>
                    <div className="font-bold text-sm mt-1 flex flex-wrap items-center gap-1.5">
                      <span>{req.senderName}</span>
                      <span
                        className={`uppercase text-[10px] px-2 py-0.5 rounded-full font-bold border ${
                          isAdminTheme
                            ? "bg-orange-500/10 border-orange-500/20 text-orange-400"
                            : "bg-blue-500/15 border-blue-500/20 text-blue-500"
                        }`}
                      >
                        {req.senderRole}
                      </span>
                    </div>
                    <span className={`block mt-0.5 truncate ${mutedText}`}>{req.senderEmail}</span>
                  </div>

                  <div className={`rounded-2xl border p-3.5 shadow-xs ${subCardBg}`}>
                    <span className={`block uppercase text-[10px] font-bold tracking-wider ${accentText}`}>
                      To (Receiver)
                    </span>
                    <div className="font-bold text-sm mt-1 flex flex-wrap items-center gap-1.5">
                      <span>{req.receiverName}</span>
                      <span
                        className={`uppercase text-[10px] px-2 py-0.5 rounded-full font-bold border ${
                          isAdminTheme
                            ? "bg-orange-500/10 border-orange-500/20 text-orange-400"
                            : "bg-indigo-500/15 border-indigo-500/20 text-indigo-500"
                        }`}
                      >
                        {req.receiverRole}
                      </span>
                    </div>
                    {req.receiverEmail && (
                      <span className={`block mt-0.5 truncate ${mutedText}`}>{req.receiverEmail}</span>
                    )}
                  </div>
                </div>

                {/* Read Receipts Timeline */}
                <div
                  className={`flex flex-wrap items-center gap-x-5 gap-y-2 pt-3 border-t text-xs ${
                    isDark ? "border-[#383838]" : "border-gray-200"
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <Clock className={`w-3.5 h-3.5 ${mutedText}`} />
                    <span className={mutedText}>Sent:</span>
                    <span className="font-semibold">{formatDateTime(req.createdAt)}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCheck className={`w-3.5 h-3.5 ${accentText}`} />
                    <span className={mutedText}>Delivered:</span>
                    <span className="font-semibold">{formatDateTime(req.deliveredAt)}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Eye
                      className={`w-3.5 h-3.5 ${
                        req.seenAt ? "text-emerald-500" : mutedText
                      }`}
                    />
                    <span className={mutedText}>Seen:</span>
                    <span
                      className={`font-semibold ${
                        req.seenAt ? "text-emerald-500" : "text-amber-500"
                      }`}
                    >
                      {req.seenAt ? formatDateTime(req.seenAt) : "Not yet seen by receiver"}
                    </span>
                  </div>
                </div>

                {recipients.length > 1 && (req.isSender || actorRole === "admin") && (
                  <div
                    className={`pt-3 border-t text-xs ${
                      isDark ? "border-[#383838]" : "border-gray-200"
                    }`}
                  >
                    <span className="font-semibold block mb-1.5">
                      Group Read Receipts ({req.readRecipientCount}/{req.recipientCount} seen)
                    </span>
                    <div className="max-h-28 overflow-y-auto space-y-1">
                      {recipients.map((rec) => (
                        <div
                          key={rec.userId}
                          className="flex items-center justify-between text-[11px]"
                        >
                          <span>
                            {rec.name} ({rec.role})
                          </span>
                          <span className={rec.readAt ? "text-emerald-500 font-medium" : mutedText}>
                            {rec.readAt ? `Seen ${formatDateTime(rec.readAt)}` : "Delivered"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Status Control */}
                {availableStatuses.length > 0 && (
                  <div
                    className={`flex flex-wrap items-center justify-between gap-2 pt-3 border-t ${
                      isDark ? "border-[#383838]" : "border-gray-200"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <ShieldCheck className={`w-4 h-4 ${accentText}`} />
                      <span>Update Request Status:</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {availableStatuses.map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={updatingStatus || req.status === st}
                          onClick={() => handleStatusChange(st)}
                          className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold border transition cursor-pointer ${
                            req.status === st
                              ? isAdminTheme
                                ? "bg-orange-500 text-white border-orange-500 shadow-xs"
                                : "bg-blue-600 text-white border-blue-600"
                              : isAdminTheme
                                ? isDark
                                  ? "bg-[#242424] border-[#383838] text-gray-300 hover:bg-[#2C2C2C] hover:text-white"
                                  : "bg-white border-gray-200 text-gray-700 hover:bg-gray-100"
                                : isDark
                                  ? "bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-700"
                                  : "bg-white border-slate-300 text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              {/* Initial Description */}
              <section className={`rounded-2xl border p-5 space-y-3 ${sectionBg}`}>
                <div className={`text-xs font-bold uppercase tracking-wider ${accentText}`}>
                  Initial Request Details
                </div>
                <p className={`text-sm whitespace-pre-wrap leading-relaxed ${isDark ? "text-gray-200" : "text-gray-800"}`}>
                  {req.description}
                </p>
                {req.hasAttachment && (
                  <button
                    type="button"
                    onClick={() => handleDownload(req.attachmentUrl, req.attachmentName)}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                      isAdminTheme
                        ? "bg-orange-500/10 border-orange-500/20 text-orange-400 hover:bg-orange-500/20"
                        : "bg-blue-500/10 border-blue-500/20 text-blue-500 hover:bg-blue-500/20"
                    }`}
                  >
                    <Download className="w-3.5 h-3.5" />
                    {req.attachmentName || "Download Attachment"}
                  </button>
                )}
              </section>

              {/* Conversation History */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className={`text-xs font-bold uppercase tracking-wider ${accentText}`}>
                    Conversation History ({messages.length})
                  </h4>
                </div>

                {messages.length === 0 ? (
                  <div
                    className={`rounded-2xl border border-dashed p-5 text-center text-xs ${
                      isAdminTheme
                        ? isDark
                          ? "border-[#383838] bg-[#1E1E1E] text-gray-400"
                          : "border-gray-200 bg-gray-50 text-gray-500"
                        : isDark
                          ? "border-slate-800 text-slate-400"
                          : "border-slate-200 text-slate-500"
                    }`}
                  >
                    No replies yet. Add a reply below to continue this conversation thread.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`rounded-2xl border p-4 text-sm ${
                          msg.isMine
                            ? isAdminTheme
                              ? isDark
                                ? "bg-orange-500/10 border-orange-500/25 ml-4"
                                : "bg-orange-50 border-orange-200 ml-4"
                              : isDark
                                ? "bg-blue-950/30 border-blue-800/60 ml-4"
                                : "bg-blue-50/70 border-blue-200 ml-4"
                            : isAdminTheme
                              ? isDark
                                ? "bg-[#1E1E1E] border-[#383838] mr-4"
                                : "bg-gray-50 border-gray-200 mr-4"
                              : isDark
                                ? "bg-slate-800/50 border-slate-700 mr-4"
                                : "bg-slate-50 border-slate-200 mr-4"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                          <div className="flex items-center gap-2 font-semibold">
                            <span>{msg.senderName}</span>
                            <span
                              className={`uppercase text-[10px] px-2 py-0.5 rounded-full border ${
                                isAdminTheme
                                  ? "bg-orange-500/10 border-orange-500/20 text-orange-400"
                                  : "bg-gray-500/15 border-transparent"
                              }`}
                            >
                              {msg.senderRole}
                            </span>
                          </div>
                          <span className={`text-[11px] ${mutedText}`}>
                            {formatDateTime(msg.createdAt)}
                          </span>
                        </div>
                        <p className={`whitespace-pre-wrap leading-relaxed text-sm ${isDark ? "text-gray-200" : "text-gray-800"}`}>
                          {msg.message}
                        </p>
                        {msg.hasAttachment && (
                          <button
                            type="button"
                            onClick={() => handleDownload(msg.attachmentUrl, msg.attachmentName)}
                            className={`mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold border ${
                              isAdminTheme
                                ? "bg-orange-500/10 border-orange-500/20 text-orange-400 hover:bg-orange-500/20"
                                : "bg-blue-500/10 border-blue-500/20 text-blue-500 hover:bg-blue-500/20"
                            }`}
                          >
                            <Download className="w-3.5 h-3.5" />
                            {msg.attachmentName || "Download Attachment"}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          ) : null}
        </div>

        {/* Footer Reply Box */}
        {req && (
          <div className={`px-6 py-4 border-t shrink-0 ${barBg}`}>
            {req.status === "Closed" ? (
              <div className={`text-xs text-center py-1 ${mutedText}`}>
                This request is closed. Change status above if you need to reopen the conversation.
              </div>
            ) : (
              <form onSubmit={handleReplySubmit} className="space-y-2.5">
                <textarea
                  rows={2}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write a reply under this request thread..."
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none resize-none transition ${
                    isAdminTheme
                      ? isDark
                        ? "bg-[#242424] border-[#383838] text-white placeholder:text-gray-500 focus:border-orange-500"
                        : "bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400 focus:border-orange-500"
                      : isDark
                        ? "bg-slate-800 border-slate-700 text-white placeholder:text-slate-400 focus:border-blue-500"
                        : "bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-blue-600"
                  }`}
                />
                <div className="flex items-center justify-between gap-2">
                  <label className={`inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer hover:underline ${accentText}`}>
                    <Paperclip className="w-3.5 h-3.5" />
                    <span>{replyFile ? replyFile.name : "Attach file"}</span>
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => setReplyFile(e.target.files?.[0] || null)}
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={sendingReply}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold disabled:opacity-50 transition cursor-pointer shadow-sm ${accentBtn}`}
                  >
                    <Send className="w-3.5 h-3.5" />
                    {sendingReply ? "Sending..." : "Send Reply"}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
