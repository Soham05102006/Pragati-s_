
import React, { useState, useEffect, useMemo } from "react";
import {
  X,
  Send,
  Link,
  Plus,
  Search,
  Loader2,
} from "lucide-react";
import { menteeManagementService } from "../services/menteeManagementService";

export default function SendNotificationModal({ isOpen, onClose, onSend }) {
  const [title, setTitle] = useState("");
  const [type, setType] = useState("info");
  const [availableStudents, setAvailableStudents] = useState([]);
  const [selectedRecipients, setSelectedRecipients] = useState([]);
  const [message, setMessage] = useState("");
  const [actionLink, setActionLink] = useState("");
  const [sendEmail, setSendEmail] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [isLoadingStudents, setIsLoadingStudents] = useState(false);
  const [isSending, setIsSending] = useState(false);

  // Fetch associated students
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;

    const loadStudents = async () => {
      try {
        setIsLoadingStudents(true);

        const data = await menteeManagementService.getMentees();

        if (isMounted) {
          const list = Array.isArray(data?.students)
            ? data.students
            : Array.isArray(data)
            ? data
            : [];

          const seen = new Set();
          const cleanList = [];

          for (const s of list) {
            const key = s.id ?? s.email ?? s.name;

            if (!seen.has(key)) {
              seen.add(key);

              cleanList.push({
                id: s.id,
                name: s.name || s.fullName || "Student",
                email: s.email || "",
                course: s.course || "",
                batch: s.batch || "",
              });
            }
          }

          setAvailableStudents(cleanList);

          setSelectedRecipients((prev) => {
            if (prev.length === 0 && cleanList.length >= 2) {
              return [cleanList[0], cleanList[1]];
            }
            return prev;
          });
        }
      } catch (err) {
        console.error("Failed to load mentor students for recipients:", err);
      } finally {
        if (isMounted) setIsLoadingStudents(false);
      }
    };

    loadStudents();

    return () => {
      isMounted = false;
    };
  }, [isOpen]);

  const handleAddRecipient = (student) => {
    if (selectedRecipients.find((r) => r.id === student.id)) return;

    setSelectedRecipients((prev) => [...prev, student]);
  };

  const handleRemoveRecipient = (id) => {
    setSelectedRecipients((prev) =>
      prev.filter((r) => r.id !== id)
    );
  };

  const handleSelectAll = () => {
    setSelectedRecipients([...availableStudents]);
  };

  const handleDeselectAll = () => {
    setSelectedRecipients([]);
  };

  const filteredDropdownStudents = useMemo(() => {
    const unselected = availableStudents.filter(
      (st) => !selectedRecipients.find((r) => r.id === st.id)
    );

    if (!searchTerm.trim()) return unselected;

    const term = searchTerm.toLowerCase();

    return unselected.filter(
      (s) =>
        s.name.toLowerCase().includes(term) ||
        s.email.toLowerCase().includes(term) ||
        s.course.toLowerCase().includes(term) ||
        s.batch.toLowerCase().includes(term)
    );
  }, [availableStudents, selectedRecipients, searchTerm]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSending || !title.trim() || !message.trim()) return;

    setIsSending(true);
    try {
      const result = await onSend({
        title,
        type,
        recipients: selectedRecipients.map((r) => ({
          id: r.id,
          name: r.name,
          email: r.email,
        })),
        recipientIds: selectedRecipients.map((r) => r.id),
        message,
        actionLink: actionLink.trim() || undefined,
        sendAsEmail: sendEmail,
      });

      if (result?.success === false) return;

      setTitle("");
      setType("info");
      setMessage("");
      setActionLink("");
      setSendEmail(false);
      setSearchTerm("");
      setDropdownOpen(false);
      onClose();
    } finally {
      setIsSending(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-slate-900/50 dark:bg-black/70">
      {/* Backdrop and Modal Wrapper */}
      <div className="min-h-full flex items-start sm:items-center justify-center p-3 sm:p-6">

        {/* Modal Container */}
        <div className="relative w-full max-w-lg max-h-[calc(100dvh-24px)] sm:max-h-[calc(100dvh-48px)] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl overflow-hidden flex flex-col z-10 border border-slate-200 dark:border-slate-800">

          {/* Header */}
          <div className="flex items-center justify-between px-4 sm:px-6 py-4 sm:py-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-850/50 shrink-0">
            <div className="flex items-center gap-2">
              <Send className="w-5 h-5 text-blue-600 dark:text-blue-400" />

              <h3 className="text-base font-extrabold text-slate-800 dark:text-slate-100 uppercase tracking-wider">
                Send Notification
              </h3>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Form */}
          <form
            onSubmit={handleSubmit}
            className="flex flex-col flex-1 min-h-0 overflow-hidden"
          >
            {/* Scrollable Form Body */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-4 sm:p-6 space-y-4">

              {/* Title */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Notification Title
                </label>

                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Upcoming Assessment Reminder"
                  className="w-full min-w-0 px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all font-semibold"
                />
              </div>

              {/* Type */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Type
                </label>

                <select
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className="w-full min-w-0 px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg text-sm text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all font-semibold cursor-pointer"
                >
                  <option value="info">Info</option>
                  <option value="success">Success</option>
                  <option value="warning">Warning</option>
                  <option value="alert">Alert</option>
                </select>
              </div>

              {/* Recipients */}
              <div className="flex flex-col gap-1.5 relative">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                    <span>Recipients</span>

                    <span className="text-blue-600 dark:text-blue-400 text-xs font-bold">
                      ({selectedRecipients.length} of {availableStudents.length} selected)
                    </span>
                  </label>

                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={handleSelectAll}
                      className="text-blue-600 dark:text-blue-400 hover:underline font-bold cursor-pointer"
                    >
                      Select all
                    </button>

                    <span className="text-slate-300 dark:text-slate-600">|</span>

                    <button
                      type="button"
                      onClick={handleDeselectAll}
                      className="text-slate-500 dark:text-slate-400 hover:underline font-medium cursor-pointer"
                    >
                      Clear all
                    </button>
                  </div>
                </div>

                <div className="w-full min-h-[46px] max-h-36 overflow-y-auto p-1.5 border border-slate-200 dark:border-slate-700 rounded-lg flex flex-wrap gap-1.5 bg-white dark:bg-slate-800 items-center">
                  {isLoadingStudents ? (
                    <div className="flex items-center gap-2 text-xs text-slate-400 px-2 py-1">
                      <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
                      <span>Loading associated students...</span>
                    </div>
                  ) : (
                    <>
                      {selectedRecipients.map((rec) => (
                        <span
                          key={rec.id}
                          className="inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold border border-slate-200/50 dark:border-slate-600"
                        >
                          <span>{rec.name}</span>

                          <button
                            type="button"
                            onClick={() => handleRemoveRecipient(rec.id)}
                            className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}

                      <button
                        type="button"
                        onClick={() => setDropdownOpen(!dropdownOpen)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-blue-700 dark:text-blue-300 text-xs font-bold transition-colors ml-1 cursor-pointer border border-blue-100 dark:border-blue-900"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add recipient...</span>
                      </button>
                    </>
                  )}
                </div>

                {/* Recipient Dropdown */}
                {dropdownOpen && (
                  <div className="absolute left-0 right-0 top-full mt-1 bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl z-30 py-1 overflow-hidden">
                    <div className="p-2 border-b border-slate-100 dark:border-slate-700/80">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />

                        <input
                          type="text"
                          placeholder="Search students by name, email, course..."
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          className="w-full min-w-0 pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />
                      </div>
                    </div>

                    <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredDropdownStudents.map((student) => (
                        <div
                          key={student.id}
                          onClick={() => handleAddRecipient(student)}
                          className="px-4 py-2 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between gap-3 transition-colors"
                        >
                          <div className="flex flex-col min-w-0">
                            <span>{student.name}</span>

                            <span className="text-[10px] text-slate-400 font-medium">
                              {student.course} {student.batch ? `• ${student.batch}` : ""}
                            </span>
                          </div>

                          <span className="text-slate-400 font-medium text-[11px] break-all text-right">
                            {student.email}
                          </span>
                        </div>
                      ))}

                      {filteredDropdownStudents.length === 0 && (
                        <div className="px-4 py-3 text-xs font-medium text-slate-400 dark:text-slate-500 text-center">
                          {availableStudents.length === selectedRecipients.length
                            ? "All students selected"
                            : "No matching students found"}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Message */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Message
                </label>

                <textarea
                  required
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Type your message here..."
                  className="w-full min-w-0 px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all font-medium leading-relaxed resize-none"
                />
              </div>

              {/* Action Link */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Action Link URL (Optional)
                </label>

                <div className="relative">
                  <input
                    type="url"
                    value={actionLink}
                    onChange={(e) => setActionLink(e.target.value)}
                    placeholder="https://"
                    className="w-full min-w-0 pl-10 pr-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all font-semibold"
                  />

                  <Link className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
                </div>
              </div>

              {/* Email Checkbox */}
              <label className="flex items-center gap-2 cursor-pointer pt-2">
                <input
                  type="checkbox"
                  checked={sendEmail}
                  onChange={(e) => setSendEmail(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                />

                <span className="text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-slate-800 dark:hover:text-slate-100 transition-colors">
                  Also send as Email
                </span>
              </label>
            </div>

            {/* Fixed Footer */}
            <div className="flex items-center justify-end gap-3 pt-3 sm:pt-4 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0 px-4 sm:px-6 py-3 sm:py-4">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-800 dark:hover:text-slate-100 text-xs font-extrabold transition-colors cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={isSending}
                className="flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-extrabold transition-all shadow-sm cursor-pointer"
              >
                {isSending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                <span>{isSending ? "Sending..." : "Send"}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
