import React, { useEffect, useMemo, useState } from "react";
import { Paperclip, Send, Users, UserCheck, X, AlertCircle } from "lucide-react";
import toast from "react-hot-toast";
import { createRequest } from "./requestService";

const ROLE_LABELS = {
  student: "Student",
  mentor: "Mentor",
  college: "College",
  company: "Company",
  admin: "Admin",
};

export default function CreateRequestModal({
  isOpen,
  onClose,
  metadata,
  loadingRecipients = false,
  isDark,
  onCreated,
}) {
  const actorRole = metadata?.actor?.role || "student";
  const canSendGroupNotice = actorRole === "admin" || actorRole === "college";
  const allowedTargetRoles = metadata?.allowedTargetRoles || [];
  const categories = metadata?.categories || [];
  const allRecipients = metadata?.recipients || [];

  const [sendMode, setSendMode] = useState("single"); // 'single' | 'group' | 'role_broadcast'
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [receiverRole, setReceiverRole] = useState("");
  const [receiverUserId, setReceiverUserId] = useState("");
  const [selectedRecipientIds, setSelectedRecipientIds] = useState([]);
  const [recipientSearch, setRecipientSearch] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("Medium");
  const [attachment, setAttachment] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setSendMode("single");
    setTitle("");
    setCategory(categories[0] || "Other");
    setReceiverRole(allowedTargetRoles[0] || "");
    setReceiverUserId("");
    setSelectedRecipientIds([]);
    setRecipientSearch("");
    setSubject("");
    setDescription("");
    setPriority("Medium");
    setAttachment(null);
  }, [isOpen, categories, allowedTargetRoles]);

  const filteredRecipients = useMemo(() => {
    const base =
      receiverRole && receiverRole !== "all"
        ? allRecipients.filter((r) => r.role === receiverRole)
        : allRecipients;
    const term = recipientSearch.trim().toLowerCase();
    if (!term) return base;
    return base.filter(
      (r) =>
        String(r.name || "").toLowerCase().includes(term) ||
        String(r.email || "").toLowerCase().includes(term) ||
        String(r.subtitle || "").toLowerCase().includes(term)
    );
  }, [allRecipients, receiverRole, recipientSearch]);

  useEffect(() => {
    if (sendMode === "single") {
      if (
        receiverUserId &&
        !filteredRecipients.some((r) => String(r.userId) === String(receiverUserId))
      ) {
        setReceiverUserId("");
      }
    }
  }, [receiverRole, sendMode, filteredRecipients, receiverUserId]);

  if (!isOpen) return null;

  const toggleGroupRecipient = (uid) => {
    setSelectedRecipientIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const selectAllFiltered = () => {
    setSelectedRecipientIds(filteredRecipients.map((r) => r.userId));
  };

  const clearSelectedRecipients = () => setSelectedRecipientIds([]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || title.trim().length < 3) {
      toast.error("Please enter a valid request title (at least 3 characters)");
      return;
    }
    if (!subject.trim() || subject.trim().length < 3) {
      toast.error("Please enter a valid subject (at least 3 characters)");
      return;
    }
    if (!description.trim() || description.trim().length < 5) {
      toast.error("Please provide a detailed description (at least 5 characters)");
      return;
    }

    const payload = {
      title: title.trim(),
      category: category || "Other",
      subject: subject.trim(),
      description: description.trim(),
      priority,
    };

    if (sendMode === "single") {
      if (!receiverUserId) {
        toast.error("Please select an authorized receiver");
        return;
      }
      const chosen = allRecipients.find((r) => String(r.userId) === String(receiverUserId));
      payload.receiverUserId = Number(receiverUserId);
      payload.receiverRole = chosen?.role || receiverRole;
    } else if (sendMode === "group") {
      if (!selectedRecipientIds.length) {
        toast.error("Please select at least one recipient for the group notice");
        return;
      }
      payload.recipientUserIds = selectedRecipientIds;
      payload.targetRole = receiverRole || "all";
      payload.isGroupNotice = true;
    } else if (sendMode === "role_broadcast" && actorRole === "admin") {
      payload.targetRole = receiverRole || "all";
      payload.isGroupNotice = true;
    }

    try {
      setSubmitting(true);
      const res = await createRequest(payload, attachment);
      toast.success("Request submitted successfully");
      onCreated?.(res?.request);
      onClose?.();
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to submit request";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = `w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition ${
    isDark
      ? "bg-slate-800/80 border-slate-700 text-white placeholder:text-slate-400 focus:border-blue-500"
      : "bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-blue-600"
  }`;

  const labelClass = `block text-xs font-semibold uppercase tracking-wider mb-1.5 ${
    isDark ? "text-slate-300" : "text-slate-600"
  }`;

  return (
    <div className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
      <div
        className={`w-full max-w-2xl rounded-2xl border shadow-2xl my-6 overflow-hidden ${
          isDark
            ? "bg-slate-900 border-slate-700 text-slate-100"
            : "bg-white border-slate-200 text-slate-900"
        }`}
      >
        <div
          className={`flex items-center justify-between px-6 py-4 border-b ${
            isDark ? "border-slate-800 bg-slate-900/95" : "border-slate-100 bg-slate-50/70"
          }`}
        >
          <div>
            <h2 className="text-lg font-bold tracking-tight">
              Create New Request / Communication
            </h2>
            <p className={`text-xs mt-0.5 ${isDark ? "text-slate-400" : "text-slate-500"}`}>
              Send an in-app tracked request or notice to authorized {actorRole} contacts.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-2 rounded-lg transition ${
              isDark ? "hover:bg-slate-800 text-slate-400" : "hover:bg-slate-200/70 text-slate-500"
            }`}
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
          {canSendGroupNotice && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSendMode("single")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                  sendMode === "single"
                    ? "bg-blue-600 border-blue-600 text-white"
                    : isDark
                      ? "bg-slate-800 border-slate-700 text-slate-300"
                      : "bg-slate-100 border-slate-200 text-slate-700"
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                Individual Request
              </button>
              <button
                type="button"
                onClick={() => setSendMode("group")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                  sendMode === "group"
                    ? "bg-blue-600 border-blue-600 text-white"
                    : isDark
                      ? "bg-slate-800 border-slate-700 text-slate-300"
                      : "bg-slate-100 border-slate-200 text-slate-700"
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                Selected Group Notice
              </button>
              {actorRole === "admin" && (
                <button
                  type="button"
                  onClick={() => {
                    setSendMode("role_broadcast");
                    setReceiverRole("all");
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                    sendMode === "role_broadcast"
                      ? "bg-indigo-600 border-indigo-600 text-white"
                      : isDark
                        ? "bg-slate-800 border-slate-700 text-slate-300"
                        : "bg-slate-100 border-slate-200 text-slate-700"
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  Broadcast to Role / All
                </button>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Request Title *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Course Enrollment Clarification"
                className={inputClass}
                required
              />
            </div>

            <div>
              <label className={labelClass}>Request Category *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={inputClass}
                required
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Receiver Type *</label>
              <select
                value={receiverRole}
                onChange={(e) => setReceiverRole(e.target.value)}
                className={inputClass}
                required
              >
                {(actorRole === "admin" && sendMode !== "single") && (
                  <option value="all">All Roles</option>
                )}
                {allowedTargetRoles.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r] || r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelClass}>Priority *</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className={inputClass}
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
            </div>
          </div>

          {sendMode === "single" && (
            <div>
              <label className={labelClass}>
                Select Authorized Receiver ({ROLE_LABELS[receiverRole] || "User"}) *
              </label>
              {loadingRecipients ? (
                <div className="h-10 rounded-xl animate-pulse bg-gray-200 dark:bg-[#333333]" />
              ) : filteredRecipients.length === 0 ? (
                <div
                  className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                    isDark
                      ? "bg-amber-950/30 border-amber-800/60 text-amber-300"
                      : "bg-amber-50 border-amber-200 text-amber-800"
                  }`}
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>
                    No authorized {ROLE_LABELS[receiverRole] || receiverRole} recipients are
                    currently linked to your account.
                  </span>
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredRecipients.length > 6 && (
                    <input
                      type="text"
                      value={recipientSearch}
                      onChange={(e) => setRecipientSearch(e.target.value)}
                      placeholder="Filter recipients by name or email..."
                      className={inputClass}
                    />
                  )}
                  <select
                    value={receiverUserId}
                    onChange={(e) => setReceiverUserId(e.target.value)}
                    className={inputClass}
                    required
                  >
                    <option value="">-- Choose Recipient --</option>
                    {filteredRecipients.map((r) => (
                      <option key={r.userId} value={r.userId}>
                        {r.name} ({r.email}){r.subtitle ? ` — ${r.subtitle}` : ""}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {sendMode === "group" && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className={labelClass + " mb-0"}>
                  Select Recipients ({selectedRecipientIds.length} selected)
                </label>
                <div className="flex gap-2 text-xs">
                  <button
                    type="button"
                    onClick={selectAllFiltered}
                    className="text-blue-500 hover:underline font-medium"
                  >
                    Select All ({filteredRecipients.length})
                  </button>
                  <button
                    type="button"
                    onClick={clearSelectedRecipients}
                    className="text-slate-400 hover:underline font-medium"
                  >
                    Clear
                  </button>
                </div>
              </div>
              <input
                type="text"
                value={recipientSearch}
                onChange={(e) => setRecipientSearch(e.target.value)}
                placeholder="Search recipients..."
                className={`${inputClass} mb-2`}
              />
              <div
                className={`max-h-40 overflow-y-auto rounded-xl border divide-y ${
                  isDark
                    ? "border-slate-700 divide-slate-800 bg-slate-800/40"
                    : "border-slate-200 divide-slate-100 bg-slate-50/50"
                }`}
              >
                {loadingRecipients ? (
                <div className="h-10 rounded-xl animate-pulse bg-gray-200 dark:bg-[#333333]" />
              ) : filteredRecipients.length === 0 ? (
                  <p className="p-3 text-xs text-slate-400 text-center">
                    No authorized recipients found.
                  </p>
                ) : (
                  filteredRecipients.map((r) => {
                    const checked = selectedRecipientIds.includes(r.userId);
                    return (
                      <label
                        key={r.userId}
                        className="flex items-center gap-3 px-3 py-2 text-xs cursor-pointer hover:bg-blue-500/5"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleGroupRecipient(r.userId)}
                          className="rounded border-slate-400"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold truncate">
                            {r.name}{" "}
                            <span className="uppercase text-[10px] px-1.5 py-0.5 rounded bg-slate-500/15 ml-1">
                              {r.role}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">{r.email}</div>
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {sendMode === "role_broadcast" && actorRole === "admin" && (
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                isDark
                  ? "bg-indigo-950/30 border-indigo-800 text-indigo-300"
                  : "bg-indigo-50 border-indigo-200 text-indigo-800"
              }`}
            >
              This notice will be delivered to all{" "}
              <strong>{receiverRole === "all" ? "platform users" : `${receiverRole} users`}</strong>{" "}
              ({filteredRecipients.length} recipients) with individual read-receipt tracking.
            </div>
          )}

          <div>
            <label className={labelClass}>Subject *</label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Concise summary of your request"
              className={inputClass}
              required
            />
          </div>

          <div>
            <label className={labelClass}>Detailed Description *</label>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Provide full details so the receiver can respond clearly..."
              className={inputClass}
              required
            />
          </div>

          <div>
            <label className={labelClass}>Optional Attachment (Max 10 MB)</label>
            <label
              className={`flex items-center justify-between gap-3 rounded-xl border border-dashed px-4 py-3 cursor-pointer text-xs transition ${
                isDark
                  ? "border-slate-700 hover:border-blue-500 bg-slate-800/40 text-slate-300"
                  : "border-slate-300 hover:border-blue-500 bg-slate-50 text-slate-600"
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Paperclip className="w-4 h-4 shrink-0 text-blue-500" />
                <span className="truncate">
                  {attachment ? attachment.name : "Attach PDF, image, doc, CSV, or ZIP..."}
                </span>
              </div>
              {attachment && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setAttachment(null);
                  }}
                  className="text-rose-500 hover:underline font-semibold shrink-0"
                >
                  Remove
                </button>
              )}
              <input
                type="file"
                className="hidden"
                onChange={(e) => setAttachment(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold border transition ${
                isDark
                  ? "border-slate-700 text-slate-300 hover:bg-slate-800"
                  : "border-slate-300 text-slate-700 hover:bg-slate-100"
              }`}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white shadow-md shadow-blue-600/20 transition"
            >
              <Send className="w-3.5 h-3.5" />
              {submitting ? "Submitting..." : "Submit Request"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

