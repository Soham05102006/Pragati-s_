import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  FiAlertCircle,
  FiBold,
  FiCheckCircle,
  FiClock,
  FiEdit3,
  FiEye,
  FiFileText,
  FiItalic,
  FiLink,
  FiList,
  FiMail,
  FiRefreshCw,
  FiSave,
  FiSearch,
  FiSend,
  FiTrash2,
  FiUnderline,
  FiUsers,
  FiX,
  FiZap,
} from 'react-icons/fi';
import {
  deleteEmailDraft,
  disconnectGmailAccount,
  fetchEmailDrafts,
  fetchEmailHistory,
  fetchEmailHistoryDetail,
  fetchEmailTemplates,
  fetchGmailConnectUrl,
  fetchGmailStatus,
  fetchScopedRecipients,
  requestAiAssist,
  retryFailedEmail,
  saveEmailDraft,
  sendEmailCampaign,
} from './emailService';

const STATUS_BADGE = {
  accepted_by_gmail: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  retry_scheduled: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  failed: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
  processing: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
  pending: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  draft: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
};

const STATUS_LABEL = {
  accepted_by_gmail: 'Accepted by Gmail',
  retry_scheduled: 'Retry Scheduled',
  failed: 'Failed',
  processing: 'Processing',
  pending: 'Pending',
  draft: 'Draft',
};

export default function EmailManagementPage({ actorRole = 'admin' }) {
  const isAdmin = actorRole === 'admin';
  const [searchParams, setSearchParams] = useSearchParams();

  const [activeTab, setActiveTab] = useState('compose');
  const [banner, setBanner] = useState(null);

  // Gmail connection state
  const [gmailStatus, setGmailStatus] = useState({ connected: false, loading: true });
  const [connectingGmail, setConnectingGmail] = useState(false);

  // Recipients state
  const [category, setCategory] = useState('all');
  const [jobId, setJobId] = useState('');
  const [stage, setStage] = useState('');
  const [recipientSearch, setRecipientSearch] = useState('');
  const [availableRecipients, setAvailableRecipients] = useState([]);
  const [companyJobs, setCompanyJobs] = useState([]);
  const [loadingRecipients, setLoadingRecipients] = useState(false);
  const [selectedRecipients, setSelectedRecipients] = useState([]);
  const [manualEmailInput, setManualEmailInput] = useState('');

  // Compose state
  const [templates, setTemplates] = useState([]);
  const [subject, setSubject] = useState('');
  const [bodyHtml, setBodyHtml] = useState('<p>Dear {{recipient_name}},</p><p></p>');
  const [activeDraftId, setActiveDraftId] = useState(null);
  const [previewMode, setPreviewMode] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendResult, setSendResult] = useState(null);
  const editorRef = useRef(null);

  // Gemini AI Assistant state
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiTone, setAiTone] = useState('professional');
  const [aiLoading, setAiLoading] = useState(false);
  const [subjectSuggestions, setSubjectSuggestions] = useState([]);
  const [aiNotice, setAiNotice] = useState('');

  // Drafts state
  const [drafts, setDrafts] = useState([]);
  const [savingDraft, setSavingDraft] = useState(false);

  // History state
  const [historyItems, setHistoryItems] = useState([]);
  const [historyPagination, setHistoryPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [historyStatusFilter, setHistoryStatusFilter] = useState('all');
  const [historySearch, setHistorySearch] = useState('');
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [detailLog, setDetailLog] = useState(null);
  const [retryingId, setRetryingId] = useState(null);

  const loadGmailStatus = useCallback(async () => {
    try {
      const data = await fetchGmailStatus();
      setGmailStatus({ ...data, loading: false });
    } catch (err) {
      setGmailStatus({ connected: false, loading: false, error: err.response?.data?.message || err.message });
    }
  }, []);

  const loadRecipients = useCallback(async () => {
    setLoadingRecipients(true);
    try {
      const data = await fetchScopedRecipients({
        category: isAdmin ? category : undefined,
        jobId: !isAdmin && jobId ? jobId : undefined,
        stage: !isAdmin && stage ? stage : undefined,
        search: recipientSearch || undefined,
        limit: 150,
      });
      setAvailableRecipients(data?.recipients || []);
      if (data?.jobs) setCompanyJobs(data.jobs);
    } catch (err) {
      setBanner({ type: 'error', text: err.response?.data?.message || 'Failed to load recipients' });
    } finally {
      setLoadingRecipients(false);
    }
  }, [isAdmin, category, jobId, stage, recipientSearch]);

  const loadTemplatesAndDrafts = useCallback(async () => {
    try {
      const [tpls, drfs] = await Promise.all([fetchEmailTemplates(), fetchEmailDrafts()]);
      setTemplates(tpls);
      setDrafts(drfs);
    } catch {
      // Non-fatal
    }
  }, []);

  const loadHistory = useCallback(
    async (page = 1) => {
      setLoadingHistory(true);
      try {
        const data = await fetchEmailHistory({
          page,
          limit: 15,
          status: historyStatusFilter,
          search: historySearch || undefined,
        });
        setHistoryItems(data?.items || []);
        setHistoryPagination(data?.pagination || { page: 1, totalPages: 1, total: 0 });
      } catch (err) {
        setBanner({ type: 'error', text: err.response?.data?.message || 'Failed to load email history' });
      } finally {
        setLoadingHistory(false);
      }
    },
    [historyStatusFilter, historySearch]
  );

  useEffect(() => {
    loadGmailStatus();
    loadTemplatesAndDrafts();
  }, [loadGmailStatus, loadTemplatesAndDrafts]);

  useEffect(() => {
    loadRecipients();
  }, [loadRecipients]);

  useEffect(() => {
    if (activeTab === 'history') {
      loadHistory(1);
    }
  }, [activeTab, loadHistory]);

  // Handle OAuth callback redirect query params
  useEffect(() => {
    const gmailParam = searchParams.get('gmail');
    if (!gmailParam) return;
    if (gmailParam === 'connected') {
      const connectedEmail = searchParams.get('email') || '';
      setBanner({
        type: 'success',
        text: `Gmail account ${connectedEmail} connected successfully via OAuth 2.0.`,
      });
      loadGmailStatus();
    } else if (gmailParam === 'error') {
      const reason = searchParams.get('reason') || 'OAuth authorization failed';
      setBanner({ type: 'error', text: `Gmail connection failed: ${reason}` });
    }
    searchParams.delete('gmail');
    searchParams.delete('email');
    searchParams.delete('reason');
    setSearchParams(searchParams, { replace: true });
  }, [searchParams, setSearchParams, loadGmailStatus]);

  // Keep contentEditable synced when bodyHtml changes externally (template / AI / draft load)
  useEffect(() => {
    if (editorRef.current && !previewMode && editorRef.current.innerHTML !== bodyHtml) {
      editorRef.current.innerHTML = bodyHtml;
    }
  }, [bodyHtml, previewMode]);

  const handleConnectGmail = async () => {
    setConnectingGmail(true);
    try {
      const data = await fetchGmailConnectUrl();
      if (data?.authUrl) {
        window.location.href = data.authUrl;
      }
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Unable to start Gmail OAuth flow. Check Google OAuth env configuration.',
      });
      setConnectingGmail(false);
    }
  };

  const handleDisconnectGmail = async () => {
    try {
      await disconnectGmailAccount();
      setBanner({ type: 'success', text: 'Gmail account disconnected.' });
      loadGmailStatus();
    } catch (err) {
      setBanner({ type: 'error', text: err.response?.data?.message || 'Failed to disconnect Gmail' });
    }
  };

  const selectedEmailSet = useMemo(
    () => new Set(selectedRecipients.map((r) => r.email.toLowerCase())),
    [selectedRecipients]
  );

  const toggleRecipient = (rec) => {
    const email = String(rec.email || '').toLowerCase();
    if (!email) return;
    if (selectedEmailSet.has(email)) {
      setSelectedRecipients((prev) => prev.filter((r) => r.email.toLowerCase() !== email));
    } else {
      setSelectedRecipients((prev) => [
        ...prev,
        {
          email,
          name: rec.name || '',
          userId: rec.user_id || rec.userId || null,
          jobId: rec.job_id || rec.jobId || null,
          jobTitle: rec.job_title || rec.jobTitle || '',
        },
      ]);
    }
  };

  const selectAllVisible = () => {
    setSelectedRecipients((prev) => {
      const map = new Map(prev.map((r) => [r.email.toLowerCase(), r]));
      for (const rec of availableRecipients) {
        const email = String(rec.email || '').toLowerCase();
        if (email && !map.has(email)) {
          map.set(email, {
            email,
            name: rec.name || '',
            userId: rec.user_id || null,
            jobId: rec.job_id || null,
            jobTitle: rec.job_title || '',
          });
        }
      }
      return Array.from(map.values());
    });
  };

  const handleAddManualEmail = () => {
    const email = manualEmailInput.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setBanner({ type: 'error', text: 'Enter a valid email address' });
      return;
    }
    if (!selectedEmailSet.has(email)) {
      setSelectedRecipients((prev) => [...prev, { email, name: email.split('@')[0] }]);
    }
    setManualEmailInput('');
  };

  const applyFormat = (cmd, val = null) => {
    if (previewMode) return;
    editorRef.current?.focus();
    document.execCommand(cmd, false, val);
    if (editorRef.current) {
      setBodyHtml(editorRef.current.innerHTML);
    }
  };

  const handleInsertLink = () => {
    const url = window.prompt('Enter URL (https://...)');
    if (url && /^https?:\/\//i.test(url)) {
      applyFormat('createLink', url);
    }
  };

  const handleApplyTemplate = (templateId) => {
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl) return;
    setSubject(tpl.subject);
    setBodyHtml(tpl.bodyHtml);
  };

  const handleAiAction = async (action) => {
    setAiLoading(true);
    setAiNotice('');
    try {
      const data = await requestAiAssist({
        action,
        prompt: aiPrompt,
        subject,
        bodyHtml,
        tone: aiTone,
        recipientContext: isAdmin
          ? `Category: ${category} (${selectedRecipients.length} selected)`
          : `Company recruitment candidates (${selectedRecipients.length} selected)`,
      });

      if (action === 'subject' && data?.subjectSuggestions) {
        setSubjectSuggestions(data.subjectSuggestions);
      } else {
        if (data?.subject) setSubject(data.subject);
        if (data?.bodyHtml) setBodyHtml(data.bodyHtml);
      }

      if (data?.fallback) {
        setAiNotice(data.message || data.reason || 'AI unavailable; used safe fallback.');
      }
    } catch (err) {
      setAiNotice(err.response?.data?.message || 'AI assistant request failed');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSaveDraft = async () => {
    setSavingDraft(true);
    try {
      const saved = await saveEmailDraft({
        id: activeDraftId,
        subject,
        bodyHtml,
        recipients: selectedRecipients,
        jobId: !isAdmin && jobId ? Number(jobId) : null,
        tone: aiTone,
      });
      setActiveDraftId(saved.id);
      setBanner({ type: 'success', text: 'Draft saved.' });
      const drfs = await fetchEmailDrafts();
      setDrafts(drfs);
    } catch (err) {
      setBanner({ type: 'error', text: err.response?.data?.message || 'Failed to save draft' });
    } finally {
      setSavingDraft(false);
    }
  };

  const handleLoadDraft = (draft) => {
    setActiveDraftId(draft.id);
    setSubject(draft.subject || '');
    setBodyHtml(draft.body_html || '<p></p>');
    setSelectedRecipients(Array.isArray(draft.recipients_json) ? draft.recipients_json : []);
    if (draft.tone) setAiTone(draft.tone);
    setActiveTab('compose');
  };

  const handleDeleteDraft = async (id) => {
    try {
      await deleteEmailDraft(id);
      setDrafts((prev) => prev.filter((d) => d.id !== id));
      if (activeDraftId === id) setActiveDraftId(null);
    } catch (err) {
      setBanner({ type: 'error', text: err.response?.data?.message || 'Failed to delete draft' });
    }
  };

  const handleConfirmSend = async () => {
    setSending(true);
    setSendResult(null);
    try {
      const result = await sendEmailCampaign({
        recipients: selectedRecipients,
        subject,
        bodyHtml,
        jobId: !isAdmin && jobId ? Number(jobId) : null,
        draftId: activeDraftId,
      });
      setSendResult(result);
      setShowConfirmModal(false);
      setActiveDraftId(null);
      setBanner({
        type: result.failedCount > 0 ? 'warning' : 'success',
        text: `Campaign completed: ${result.sentCount} accepted by Gmail, ${result.retryScheduledCount} retry scheduled, ${result.failedCount} failed.`,
      });
      loadTemplatesAndDrafts();
    } catch (err) {
      setShowConfirmModal(false);
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to send email campaign',
      });
    } finally {
      setSending(false);
    }
  };

  const handleOpenDetail = async (id) => {
    try {
      const detail = await fetchEmailHistoryDetail(id);
      setDetailLog(detail);
    } catch (err) {
      setBanner({ type: 'error', text: err.response?.data?.message || 'Failed to load log details' });
    }
  };

  const handleRetryLog = async (id) => {
    setRetryingId(id);
    try {
      const updated = await retryFailedEmail(id);
      setHistoryItems((prev) => prev.map((item) => (item.id === id ? updated : item)));
      if (detailLog?.id === id) setDetailLog(updated);
      setBanner({
        type: updated.status === 'accepted_by_gmail' ? 'success' : 'error',
        text:
          updated.status === 'accepted_by_gmail'
            ? 'Retry succeeded: Email accepted by Gmail.'
            : `Retry result: ${updated.error_message || updated.status}`,
      });
    } catch (err) {
      setBanner({ type: 'error', text: err.response?.data?.message || 'Retry failed' });
    } finally {
      setRetryingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-slate-900/80 border border-slate-800 rounded-2xl p-5">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-orange-400 mb-1">
            <FiMail /> {isAdmin ? 'Admin Email Center' : 'Company Candidate Outreach'}
          </div>
          <h1 className="text-2xl font-bold text-white">Email Management (Gmail API)</h1>
          <p className="text-sm text-slate-400 mt-1">
            {isAdmin
              ? 'Send announcements and updates to Students, Mentors, Colleges, and Companies via Gmail.'
              : 'Reach out to candidates and applicants from your own company drives via Gmail.'}
          </p>
        </div>

        {/* Gmail Connection Status */}
        <div className="flex flex-wrap items-center gap-3 bg-slate-950/70 border border-slate-800 rounded-xl px-4 py-3">
          {gmailStatus.loading ? (
            <span className="text-xs text-slate-400">Checking Gmail status...</span>
          ) : gmailStatus.connected ? (
            <>
              <div className="flex items-center gap-2">
                <FiCheckCircle className="text-emerald-400 shrink-0" />
                <div>
                  <div className="text-xs text-slate-400">Connected Gmail Sender</div>
                  <div className="text-sm font-medium text-emerald-300">{gmailStatus.senderEmail || gmailStatus.gmailEmail}</div>
                </div>
              </div>
              {gmailStatus.source !== 'env_fallback' && (
                <button
                  onClick={handleDisconnectGmail}
                  className="text-xs px-3 py-1.5 rounded-lg border border-rose-500/40 text-rose-300 hover:bg-rose-500/10 transition"
                >
                  Disconnect
                </button>
              )}
            </>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <FiAlertCircle className="text-amber-400 shrink-0" />
                <div>
                  <div className="text-xs text-slate-400">Gmail OAuth 2.0</div>
                  <div className="text-sm font-medium text-amber-300">Not Connected</div>
                </div>
              </div>
              <button
                onClick={handleConnectGmail}
                disabled={connectingGmail}
                className="text-xs font-semibold px-3.5 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 text-white transition disabled:opacity-50"
              >
                {connectingGmail ? 'Redirecting...' : 'Connect Gmail'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-sm ${
            banner.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : banner.type === 'warning'
              ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
        >
          <span>{banner.text}</span>
          <button onClick={() => setBanner(null)} className="opacity-75 hover:opacity-100">
            <FiX />
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        <button
          onClick={() => setActiveTab('compose')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition ${
            activeTab === 'compose'
              ? 'bg-orange-600 text-white'
              : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <FiEdit3 /> Compose Email
        </button>
        <button
          onClick={() => setActiveTab('drafts')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition ${
            activeTab === 'drafts'
              ? 'bg-orange-600 text-white'
              : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <FiFileText /> Drafts ({drafts.length})
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition ${
            activeTab === 'history'
              ? 'bg-orange-600 text-white'
              : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <FiClock /> Sent & History
        </button>
      </div>

      {/* COMPOSE TAB */}
      {activeTab === 'compose' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Left Column: Recipient Picker */}
          <div className="xl:col-span-4 bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <FiUsers className="text-orange-400" /> Recipients
              </h2>
              <span className="text-xs px-2.5 py-1 rounded-full bg-orange-500/15 text-orange-300 font-medium">
                {selectedRecipients.length} selected
              </span>
            </div>

            {isAdmin ? (
              <div className="flex flex-wrap gap-1.5">
                {['all', 'students', 'mentors', 'colleges', 'companies'].map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setCategory(cat)}
                    className={`px-2.5 py-1 rounded-lg text-xs capitalize transition ${
                      category === cat
                        ? 'bg-orange-600 text-white'
                        : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={jobId}
                  onChange={(e) => setJobId(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-xs text-slate-200"
                >
                  <option value="">All Company Drives</option>
                  {companyJobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title}
                    </option>
                  ))}
                </select>
                <select
                  value={stage}
                  onChange={(e) => setStage(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-xs text-slate-200"
                >
                  <option value="">All Stages</option>
                  <option value="applied">Applied</option>
                  <option value="shortlisted">Shortlisted</option>
                  <option value="interview">Interview</option>
                  <option value="selected">Selected</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
            )}

            <div className="relative">
              <FiSearch className="absolute left-3 top-2.5 text-slate-500 text-sm" />
              <input
                type="text"
                value={recipientSearch}
                onChange={(e) => setRecipientSearch(e.target.value)}
                placeholder="Search by name or email..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-orange-500"
              />
            </div>

            {isAdmin && (
              <div className="flex gap-2">
                <input
                  type="email"
                  value={manualEmailInput}
                  onChange={(e) => setManualEmailInput(e.target.value)}
                  placeholder="Add individual email..."
                  className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-orange-500"
                />
                <button
                  onClick={handleAddManualEmail}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-white"
                >
                  Add
                </button>
              </div>
            )}

            <div className="flex items-center justify-between text-xs">
              <button onClick={selectAllVisible} className="text-orange-400 hover:underline">
                Select all visible ({availableRecipients.length})
              </button>
              {selectedRecipients.length > 0 && (
                <button onClick={() => setSelectedRecipients([])} className="text-slate-400 hover:text-rose-300">
                  Clear selection
                </button>
              )}
            </div>

            {/* Recipient List */}
            <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
              {loadingRecipients ? (
                <div className="text-xs text-slate-400 py-6 text-center">Loading recipients...</div>
              ) : availableRecipients.length === 0 ? (
                <div className="text-xs text-slate-500 py-6 text-center">
                  No matching recipients found.
                </div>
              ) : (
                availableRecipients.map((rec) => {
                  const checked = selectedEmailSet.has(String(rec.email || '').toLowerCase());
                  return (
                    <label
                      key={`${rec.category}-${rec.recipient_id}-${rec.email}`}
                      className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition ${
                        checked
                          ? 'bg-orange-500/10 border-orange-500/40'
                          : 'bg-slate-950/60 border-slate-800/80 hover:border-slate-700'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleRecipient(rec)}
                        className="mt-0.5 accent-orange-500"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium text-slate-100 truncate">
                          {rec.name || rec.email}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">{rec.email}</div>
                        <div className="text-[10px] text-slate-500 capitalize">
                          {rec.job_title ? `${rec.job_title} • ${rec.stage || ''}` : rec.category}
                        </div>
                      </div>
                    </label>
                  );
                })
              )}
            </div>

            {/* Selected Pills */}
            {selectedRecipients.length > 0 && (
              <div className="pt-2 border-t border-slate-800">
                <div className="text-xs text-slate-400 mb-1.5">Selected summary:</div>
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                  {selectedRecipients.map((r) => (
                    <span
                      key={r.email}
                      className="inline-flex items-center gap-1 text-[11px] bg-slate-800 text-slate-200 px-2 py-0.5 rounded-full"
                    >
                      {r.name || r.email}
                      <button
                        onClick={() => toggleRecipient(r)}
                        className="text-slate-400 hover:text-rose-400"
                      >
                        <FiX size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Composer & Gemini AI Assistant */}
          <div className="xl:col-span-8 space-y-5">
            {/* Gemini AI Assistant Card */}
            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                  <FiZap className="text-amber-400" /> AI Email Assistant (Gemini Free Tier)
                </h2>
                <div className="flex items-center gap-2">
                  <select
                    onChange={(e) => handleApplyTemplate(e.target.value)}
                    defaultValue=""
                    className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
                  >
                    <option value="" disabled>
                      Load Built-in Template...
                    </option>
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={aiTone}
                    onChange={(e) => setAiTone(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
                  >
                    <option value="professional">Professional Tone</option>
                    <option value="friendly">Friendly Tone</option>
                    <option value="formal">Formal Tone</option>
                    <option value="encouraging">Encouraging Tone</option>
                    <option value="urgent">Urgent Reminder</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="Describe the email (e.g., 'Invite shortlisted candidates for technical round on Friday 11 AM')..."
                  className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-orange-500"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => handleAiAction('generate')}
                  disabled={aiLoading}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white disabled:opacity-50"
                >
                  {aiLoading ? 'Working...' : 'Generate Draft'}
                </button>
                <button
                  onClick={() => handleAiAction('improve')}
                  disabled={aiLoading}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 disabled:opacity-50"
                >
                  Improve Writing
                </button>
                <button
                  onClick={() => handleAiAction('subject')}
                  disabled={aiLoading}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 disabled:opacity-50"
                >
                  Suggest Subjects
                </button>
                <button
                  onClick={() => handleAiAction('tone')}
                  disabled={aiLoading}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 disabled:opacity-50"
                >
                  Rewrite in {aiTone} Tone
                </button>
              </div>

              {aiNotice && (
                <div className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
                  {aiNotice}
                </div>
              )}

              {subjectSuggestions.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-xs text-slate-400">Subject ideas:</span>
                  {subjectSuggestions.map((s, idx) => (
                    <button
                      key={idx}
                      onClick={() => setSubject(s)}
                      className="text-xs px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 hover:border-orange-500 text-slate-200"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Subject & Rich Text Editor */}
            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Subject</label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Enter email subject..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-orange-500"
                />
              </div>

              {/* Formatting Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => applyFormat('bold')}
                    title="Bold"
                    className="p-1.5 rounded hover:bg-slate-800 text-slate-300"
                  >
                    <FiBold />
                  </button>
                  <button
                    type="button"
                    onClick={() => applyFormat('italic')}
                    title="Italic"
                    className="p-1.5 rounded hover:bg-slate-800 text-slate-300"
                  >
                    <FiItalic />
                  </button>
                  <button
                    type="button"
                    onClick={() => applyFormat('underline')}
                    title="Underline"
                    className="p-1.5 rounded hover:bg-slate-800 text-slate-300"
                  >
                    <FiUnderline />
                  </button>
                  <button
                    type="button"
                    onClick={() => applyFormat('insertUnorderedList')}
                    title="Bullet List"
                    className="p-1.5 rounded hover:bg-slate-800 text-slate-300"
                  >
                    <FiList />
                  </button>
                  <button
                    type="button"
                    onClick={handleInsertLink}
                    title="Insert Link"
                    className="p-1.5 rounded hover:bg-slate-800 text-slate-300"
                  >
                    <FiLink />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setPreviewMode((p) => !p)}
                  className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg border ${
                    previewMode
                      ? 'bg-orange-600/20 border-orange-500/40 text-orange-300'
                      : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <FiEye /> {previewMode ? 'Edit Mode' : 'Preview'}
                </button>
              </div>

              {/* Editor / Preview Surface */}
              {previewMode ? (
                <div className="min-h-[240px] bg-white text-slate-900 rounded-xl p-5 prose prose-sm max-w-none border border-slate-700">
                  <div className="text-xs text-slate-500 mb-3 pb-2 border-b">
                    <strong>Subject:</strong> {subject || '(No Subject)'}
                  </div>
                  <div dangerouslySetInnerHTML={{ __html: bodyHtml }} />
                </div>
              ) : (
                <div
                  ref={editorRef}
                  contentEditable
                  suppressContentEditableWarning
                  onInput={(e) => setBodyHtml(e.currentTarget.innerHTML)}
                  className="min-h-[240px] bg-slate-950 border border-slate-800 rounded-xl p-4 text-sm text-slate-100 focus:outline-none focus:border-orange-500 leading-relaxed"
                />
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSaveDraft}
                    disabled={savingDraft}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm text-slate-200 disabled:opacity-50"
                  >
                    <FiSave /> {savingDraft ? 'Saving...' : activeDraftId ? 'Update Draft' : 'Save Draft'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSubject('');
                      setBodyHtml('<p>Dear {{recipient_name}},</p><p></p>');
                      setActiveDraftId(null);
                      setSendResult(null);
                    }}
                    className="px-4 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-sm text-slate-400"
                  >
                    Discard
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setShowConfirmModal(true)}
                  disabled={selectedRecipients.length === 0 || !subject.trim()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-sm font-semibold text-white transition disabled:opacity-40"
                >
                  <FiSend /> Review & Send ({selectedRecipients.length})
                </button>
              </div>
            </div>

            {/* Latest Send Summary */}
            {sendResult && (
              <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-2">
                <div className="text-sm font-semibold text-white">Send Campaign Summary</div>
                <div className="flex flex-wrap gap-3 text-xs">
                  <span className="text-emerald-400">Accepted by Gmail: {sendResult.sentCount}</span>
                  <span className="text-amber-400">Retry Scheduled: {sendResult.retryScheduledCount}</span>
                  <span className="text-rose-400">Failed: {sendResult.failedCount}</span>
                  {sendResult.skippedDuplicate > 0 && (
                    <span className="text-slate-400">Duplicates Skipped: {sendResult.skippedDuplicate}</span>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* DRAFTS TAB */}
      {activeTab === 'drafts' && (
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-4">
          <h2 className="text-base font-semibold text-white">Saved Drafts</h2>
          {drafts.length === 0 ? (
            <div className="text-sm text-slate-400 py-8 text-center">No drafts saved yet.</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {drafts.map((d) => (
                <div
                  key={d.id}
                  className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="font-medium text-white text-sm truncate">
                      {d.subject || '(Untitled Draft)'}
                    </div>
                    <div className="text-xs text-slate-400 mt-1">
                      Recipients: {Array.isArray(d.recipients_json) ? d.recipients_json.length : 0} • Updated{' '}
                      {new Date(d.updated_at).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleLoadDraft(d)}
                      className="px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 text-xs font-medium text-white"
                    >
                      Open in Composer
                    </button>
                    <button
                      onClick={() => handleDeleteDraft(d.id)}
                      className="p-1.5 rounded-lg border border-slate-700 text-slate-400 hover:text-rose-400"
                    >
                      <FiTrash2 />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* HISTORY TAB */}
      {activeTab === 'history' && (
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <FiSearch className="absolute left-3 top-2.5 text-slate-500 text-sm" />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Search recipient or subject..."
                  className="bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-sm text-slate-200"
                />
              </div>
              <select
                value={historyStatusFilter}
                onChange={(e) => setHistoryStatusFilter(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200"
              >
                <option value="all">All Statuses</option>
                <option value="accepted_by_gmail">Accepted by Gmail</option>
                <option value="retry_scheduled">Retry Scheduled</option>
                <option value="failed">Failed</option>
              </select>
            </div>
            <button
              onClick={() => loadHistory(historyPagination.page)}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
            >
              <FiRefreshCw /> Refresh
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-xs uppercase text-slate-400">
                  <th className="py-3 px-3">Recipient</th>
                  <th className="py-3 px-3">Subject</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Attempts</th>
                  <th className="py-3 px-3">Sent At</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {loadingHistory ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      Loading email history...
                    </td>
                  </tr>
                ) : historyItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      No email logs found.
                    </td>
                  </tr>
                ) : (
                  historyItems.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-950/50">
                      <td className="py-3 px-3">
                        <div className="font-medium text-slate-100">{item.recipient_name || item.recipient_email}</div>
                        <div className="text-xs text-slate-400">{item.recipient_email}</div>
                      </td>
                      <td className="py-3 px-3 max-w-xs truncate text-slate-200">{item.subject}</td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-xs border ${
                            STATUS_BADGE[item.status] || STATUS_BADGE.pending
                          }`}
                        >
                          {STATUS_LABEL[item.status] || item.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-300">{item.attempts}</td>
                      <td className="py-3 px-3 text-xs text-slate-400">
                        {new Date(item.created_at).toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-right space-x-2">
                        <button
                          onClick={() => handleOpenDetail(item.id)}
                          className="text-xs px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
                        >
                          View
                        </button>
                        {['failed', 'retry_scheduled'].includes(item.status) && (
                          <button
                            onClick={() => handleRetryLog(item.id)}
                            disabled={retryingId === item.id}
                            className="text-xs px-2.5 py-1 rounded-lg bg-orange-600 hover:bg-orange-500 text-white disabled:opacity-50"
                          >
                            {retryingId === item.id ? 'Retrying...' : 'Retry'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {historyPagination.totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-slate-400 pt-2">
              <span>
                Page {historyPagination.page} of {historyPagination.totalPages} ({historyPagination.total} total)
              </span>
              <div className="flex gap-2">
                <button
                  disabled={historyPagination.page <= 1}
                  onClick={() => loadHistory(historyPagination.page - 1)}
                  className="px-3 py-1 rounded-lg bg-slate-800 disabled:opacity-40"
                >
                  Prev
                </button>
                <button
                  disabled={historyPagination.page >= historyPagination.totalPages}
                  onClick={() => loadHistory(historyPagination.page + 1)}
                  className="px-3 py-1 rounded-lg bg-slate-800 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-5 space-y-4">
            <h3 className="text-lg font-semibold text-white">Confirm Email Dispatch</h3>
            <div className="text-sm text-slate-300 space-y-1.5">
              <p>
                <strong>Sender:</strong> {gmailStatus.senderEmail || gmailStatus.gmailEmail || 'Configured Gmail Account'}
              </p>
              <p>
                <strong>Recipients:</strong> {selectedRecipients.length} recipient(s)
              </p>
              <p className="truncate">
                <strong>Subject:</strong> {subject}
              </p>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowConfirmModal(false)}
                disabled={sending}
                className="px-4 py-2 rounded-xl border border-slate-700 text-sm text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmSend}
                disabled={sending}
                className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-sm font-semibold text-white disabled:opacity-50"
              >
                {sending ? 'Sending...' : 'Confirm & Send'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Email Detail Modal */}
      {detailLog && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-2xl w-full p-5 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-white">Email Log Detail</h3>
              <button onClick={() => setDetailLog(null)} className="text-slate-400 hover:text-white">
                <FiX />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-300 bg-slate-950 p-3 rounded-xl border border-slate-800">
              <div><strong>To:</strong> {detailLog.recipient_email}</div>
              <div><strong>From:</strong> {detailLog.sender_email}</div>
              <div><strong>Status:</strong> {STATUS_LABEL[detailLog.status] || detailLog.status}</div>
              <div><strong>Gmail Msg ID:</strong> {detailLog.gmail_message_id || 'N/A'}</div>
              {detailLog.error_message && (
                <div className="sm:col-span-2 text-rose-400">
                  <strong>Error:</strong> {detailLog.error_message}
                </div>
              )}
            </div>
            <div className="bg-white text-slate-900 rounded-xl p-4 text-sm">
              <div className="font-semibold pb-2 mb-2 border-b">{detailLog.subject}</div>
              <div dangerouslySetInnerHTML={{ __html: detailLog.body_html || detailLog.body_text || '' }} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

