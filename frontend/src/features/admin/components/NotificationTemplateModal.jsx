import { useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { X, Trash2, PlusCircle, FileText, ChevronRight } from "lucide-react";

import {
  getNotificationTemplates,
  createNotificationTemplate,
  deleteNotificationTemplate,
} from "../services/adminService";

const NotificationTemplateModal = ({ open, onClose, onSelectTemplate, darkMode = false }) => {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(null); // id being deleted
  const [showCreate, setShowCreate] = useState(false);

  const [templateName, setTemplateName] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");

  const dm = darkMode;

  const resetForm = () => {
    setTemplateName("");
    setSubject("");
    setBody("");
  };

  const fetchTemplates = async () => {
    try {
      setLoading(true);
      const response = await getNotificationTemplates();
      // Backend returns array directly; fallback for { templates: [...] } shape
      const list = Array.isArray(response)
        ? response
        : (response?.templates || []);
      setTemplates(list);
    } catch {
      toast.error("Failed to load templates");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      fetchTemplates();
      setShowCreate(false);
      resetForm();
    }
  }, [open]);

  if (!open) return null;

  const handleCreateTemplate = async (e) => {
    e.preventDefault();
    if (!templateName.trim()) { toast.error("Template name is required"); return; }
    if (!subject.trim()) { toast.error("Subject is required"); return; }
    if (!body.trim()) { toast.error("Body is required"); return; }

    try {
      setSubmitting(true);
      await createNotificationTemplate({ name: templateName.trim(), subject: subject.trim(), body: body.trim() });
      toast.success("Template created successfully");
      resetForm();
      setShowCreate(false);
      await fetchTemplates();
    } catch {
      toast.error("Failed to create template");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete template "${name}"? This cannot be undone.`)) return;
    try {
      setDeleting(id);
      await deleteNotificationTemplate(id);
      toast.success("Template deleted");
      setTemplates((prev) => prev.filter((t) => t.id !== id));
    } catch {
      toast.error("Failed to delete template");
    } finally {
      setDeleting(null);
    }
  };

  const handleSelect = (template) => {
    onSelectTemplate({ subject: template.subject, body: template.body || "" });
    onClose();
  };

  const handleClose = () => {
    resetForm();
    setShowCreate(false);
    onClose();
  };

  /* ── theme tokens ─────────────────────────────────────────────── */
  const overlay = "fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4";
  const panel = dm
    ? "relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-[#1a1a1a] border border-[#383838] p-4 sm:p-6 shadow-2xl"
    : "relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white border border-gray-200 p-4 sm:p-6 shadow-2xl";
  const heading = dm ? "text-xl font-semibold text-gray-100" : "text-xl font-semibold text-gray-900";
  const sub = dm ? "text-sm text-gray-400" : "text-sm text-gray-500";
  const card = dm
    ? "flex items-start justify-between gap-3 rounded-lg border border-[#2e2e2e] bg-[#242424] p-4"
    : "flex items-start justify-between gap-3 rounded-lg border border-gray-200 bg-gray-50 p-4";
  const labelCls = dm ? "mb-1 block text-xs font-medium text-gray-300" : "mb-1 block text-xs font-medium text-gray-700";
  const inputCls = dm
    ? "w-full rounded-lg border border-[#383838] bg-[#2a2a2a] px-3 py-2 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
    : "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500";
  const divider = dm ? "my-5 border-t border-[#2e2e2e]" : "my-5 border-t border-gray-200";

  return (
    <div className={overlay}>
      <div className={panel}>
        {/* Header */}
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText size={20} className={dm ? "text-blue-400" : "text-blue-600"} />
            <h2 className={heading}>Notification Templates</h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className={dm ? "rounded-lg p-1 text-gray-400 hover:bg-[#2e2e2e] hover:text-gray-200 transition" : "rounded-lg p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-800 transition"}
          >
            <X size={20} />
          </button>
        </div>

        {/* Template list */}
        <section className="mb-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className={dm ? "text-sm font-semibold uppercase tracking-wide text-gray-400" : "text-sm font-semibold uppercase tracking-wide text-gray-500"}>
              Saved Templates
            </h3>
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className={dm
                ? "flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500 transition"
                : "flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 transition"}
            >
              <PlusCircle size={14} />
              {showCreate ? "Hide Form" : "New Template"}
            </button>
          </div>

          {loading ? (
            <p className={sub}>Loading templates…</p>
          ) : templates.length === 0 ? (
            <p className={sub}>No templates yet. Create one below.</p>
          ) : (
            <div className="space-y-2">
              {templates.map((template) => (
                <div key={template.id} className={card}>
                  <div className="min-w-0 flex-1">
                    <p className={dm ? "font-medium text-gray-100 truncate" : "font-medium text-gray-900 truncate"}>
                      {template.name}
                    </p>
                    <p className={`${sub} mt-0.5 truncate`}>{template.subject}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      disabled={deleting === template.id}
                      onClick={() => handleDelete(template.id, template.name)}
                      className={dm
                        ? "rounded-lg p-1.5 text-gray-500 hover:bg-[#3a2020] hover:text-red-400 transition disabled:opacity-40"
                        : "rounded-lg p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600 transition disabled:opacity-40"}
                      title="Delete template"
                    >
                      <Trash2 size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelect(template)}
                      className={dm
                        ? "flex items-center gap-1 rounded-lg bg-blue-600/20 px-3 py-1.5 text-xs font-medium text-blue-400 hover:bg-blue-600/30 transition"
                        : "flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-100 transition"}
                    >
                      Use <ChevronRight size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Create form (collapsible) */}
        {showCreate && (
          <>
            <div className={divider} />
            <section>
              <h3 className={dm ? "mb-4 text-sm font-semibold uppercase tracking-wide text-gray-400" : "mb-4 text-sm font-semibold uppercase tracking-wide text-gray-500"}>
                Create New Template
              </h3>
              <form onSubmit={handleCreateTemplate} className="space-y-4">
                <div>
                  <label className={labelCls}>Template Name</label>
                  <input
                    type="text"
                    value={templateName}
                    onChange={(e) => setTemplateName(e.target.value)}
                    placeholder="e.g. Interview Reminder"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Subject</label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Notification subject line"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Body</label>
                  <textarea
                    rows={5}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder="Write notification body… Use {{placeholders}} for dynamic values."
                    className={`${inputCls} resize-none`}
                  />
                </div>
                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => { resetForm(); setShowCreate(false); }}
                    className={dm
                      ? "rounded-lg border border-[#383838] px-4 py-2 text-sm text-gray-300 hover:bg-[#2e2e2e] transition"
                      : "rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition"}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-500 disabled:opacity-50 transition"
                  >
                    {submitting ? "Saving…" : "Save Template"}
                  </button>
                </div>
              </form>
            </section>
          </>
        )}
      </div>
    </div>
  );
};

export default NotificationTemplateModal;
