import { useEffect } from "react";
import { X, Send, ArrowLeft, Loader2, Users, Mail, Bell, Calendar } from "lucide-react";
import { getAdminTimezone } from "../utils/adminDateTime";

const GROUP_LABELS = {
  all: "All Users",
  students: "Students",
  mentors: "Mentors",
  colleges: "Colleges",
  companies: "Companies",
};

const CHANNEL_META = {
  "in-app": { label: "In-App", icon: Bell },
  email: { label: "Email", icon: Mail },
};

const NotificationPreviewModal = ({
  open,
  onClose,
  onConfirm,
  notification,
  submitting = false,
  darkMode = false,
}) => {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  if (!open) return null;

  const {
    recipients = { groups: [], specificUser: "", selectedUser: null },
    channels = [],
    subject = "",
    message = "",
    schedule = { type: "now", date: "" },
  } = notification || {};

  const dm = darkMode;
  const panelCls = dm
    ? "w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-[#242424] border border-[#383838] p-6 shadow-2xl text-gray-100"
    : "w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-white border border-gray-200 p-6 shadow-2xl text-gray-900";
  const labelCls = dm
    ? "mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400"
    : "mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500";
  const pillCls = dm
    ? "inline-flex items-center gap-1.5 rounded-full bg-[#323232] border border-[#444] px-3 py-1 text-xs font-medium text-gray-200"
    : "inline-flex items-center gap-1.5 rounded-full bg-blue-50 border border-blue-200 px-3 py-1 text-xs font-medium text-blue-700";

  const selectedUser = recipients.selectedUser;
  const hasSpecificUser = Boolean(selectedUser || recipients.specificUser?.trim());

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className={panelCls}>
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-semibold">Notification Preview</h2>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className={
              dm
                ? "rounded-lg p-1.5 text-gray-400 hover:bg-[#333] hover:text-gray-200 disabled:opacity-50"
                : "rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-50"
            }
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-5">
          {/* Audience / Recipients */}
          <div>
            <h3 className={labelCls}>Audience / Recipients</h3>
            <div className="flex flex-wrap gap-2">
              {recipients.groups?.map((g) => (
                <span key={g} className={pillCls}>
                  <Users size={13} />
                  {GROUP_LABELS[g] || g}
                </span>
              ))}
              {hasSpecificUser && (
                <span className={pillCls}>
                  <Users size={13} />
                  {selectedUser
                    ? `${selectedUser.name || selectedUser.full_name || "User"} (${selectedUser.email || ""})`
                    : recipients.specificUser}
                </span>
              )}
              {(!recipients.groups || recipients.groups.length === 0) && !hasSpecificUser && (
                <span className={dm ? "text-sm text-gray-400" : "text-sm text-gray-500"}>
                  None selected
                </span>
              )}
            </div>
          </div>

          {/* Channels */}
          <div>
            <h3 className={labelCls}>Channels</h3>
            <div className="flex flex-wrap gap-2">
              {channels.length > 0 ? (
                channels.map((ch) => {
                  const meta = CHANNEL_META[ch] || { label: ch, icon: Bell };
                  const Icon = meta.icon;
                  return (
                    <span key={ch} className={pillCls}>
                      <Icon size={13} />
                      {meta.label}
                    </span>
                  );
                })
              ) : (
                <span className={dm ? "text-sm text-gray-400" : "text-sm text-gray-500"}>
                  None selected
                </span>
              )}
            </div>
          </div>

          {/* Subject */}
          <div>
            <h3 className={labelCls}>Subject</h3>
            <p className="text-base font-medium">{subject}</p>
          </div>

          {/* Message Body */}
          <div>
            <h3 className={labelCls}>Message</h3>
            <div
              className={
                dm
                  ? "rounded-lg border border-[#383838] bg-[#1c1c1c] p-4 text-sm text-gray-200 whitespace-pre-wrap"
                  : "rounded-lg border border-gray-200 bg-gray-50 p-4 text-sm text-gray-800 whitespace-pre-wrap"
              }
            >
              {message}
            </div>
          </div>

          {/* Schedule */}
          <div>
            <h3 className={labelCls}>Schedule</h3>
            <p className="inline-flex items-center gap-1.5 text-sm">
              <Calendar size={14} />
              {schedule.type === "now"
                ? "Send Immediately"
                : new Date(schedule.date).toLocaleString(undefined, { timeZone: getAdminTimezone() })}
            </p>
          </div>
        </div>

        <div className="mt-7 flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className={
              dm
                ? "flex items-center gap-1.5 rounded-lg border border-[#383838] px-4 py-2 text-sm font-medium text-gray-300 hover:bg-[#333] disabled:opacity-50"
                : "flex items-center gap-1.5 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            }
          >
            <ArrowLeft size={15} />
            Back to Edit
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={onConfirm}
            className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {submitting ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                {schedule.type === "schedule" ? "Scheduling..." : "Sending..."}
              </>
            ) : (
              <>
                <Send size={15} />
                {schedule.type === "schedule" ? "Confirm & Schedule" : "Confirm & Send"}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default NotificationPreviewModal;
