import {
  buildOAuthAuthUrl,
  disconnectGmail,
  getConnectionStatus,
  handleOAuthCallback,
} from '../services/gmailOAuth.service.js';
import {
  assistEmailWithGemini,
  listEmailTemplates,
} from '../services/geminiEmail.service.js';
import {
  deleteDraft,
  getEmailHistoryDetail,
  listDrafts,
  listEmailHistory,
  listScopedRecipients,
  resolveEmailActor,
  retryFailedEmail,
  saveDraft,
  sendEmailCampaign,
} from '../services/emailCampaign.service.js';

function handleControllerError(res, err) {
  const status = err.status || 500;
  return res.status(status).json({
    success: false,
    message: err.message || 'Internal server error',
  });
}

function getFrontendBaseUrl() {
  return (process.env.FRONTEND_URL || process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '');
}

export async function getGmailStatus(req, res) {
  try {
    const actor = await resolveEmailActor(req.user);
    const status = await getConnectionStatus(actor);
    return res.json({ success: true, data: status });
  } catch (err) {
    return handleControllerError(res, err);
  }
}

export async function getGmailConnectUrl(req, res) {
  try {
    const actor = await resolveEmailActor(req.user);
    const data = buildOAuthAuthUrl(actor);
    return res.json({ success: true, data });
  } catch (err) {
    return handleControllerError(res, err);
  }
}

export async function gmailOAuthCallback(req, res) {
  const frontendBase = getFrontendBaseUrl();
  const { code, state, error } = req.query || {};

  if (error) {
    return res.redirect(`${frontendBase}/admin/email?gmail=error&reason=${encodeURIComponent(String(error))}`);
  }

  try {
    const result = await handleOAuthCallback({ code, state });
    const targetPath = result.role === 'company' ? '/company/email' : '/admin/email';
    return res.redirect(
      `${frontendBase}${targetPath}?gmail=connected&email=${encodeURIComponent(result.gmailEmail || '')}`
    );
  } catch (err) {
    return res.redirect(
      `${frontendBase}/admin/email?gmail=error&reason=${encodeURIComponent(err.message || 'oauth_failed')}`
    );
  }
}

export async function disconnectGmailAccount(req, res) {
  try {
    const actor = await resolveEmailActor(req.user);
    const data = await disconnectGmail(actor);
    return res.json({ success: true, data });
  } catch (err) {
    return handleControllerError(res, err);
  }
}

export async function getRecipients(req, res) {
  try {
    const actor = await resolveEmailActor(req.user);
    const data = await listScopedRecipients(actor, req.query || {});
    return res.json({ success: true, data });
  } catch (err) {
    return handleControllerError(res, err);
  }
}

export async function getTemplates(req, res) {
  try {
    const actor = await resolveEmailActor(req.user);
    const templates = listEmailTemplates(actor.role);
    return res.json({ success: true, data: templates });
  } catch (err) {
    return handleControllerError(res, err);
  }
}

export async function aiAssist(req, res) {
  try {
    const actor = await resolveEmailActor(req.user);
    const { action, prompt, subject, bodyHtml, tone, recipientContext } = req.body || {};
    const data = await assistEmailWithGemini({
      action,
      prompt,
      subject,
      bodyHtml,
      tone,
      recipientContext,
      actorRole: actor.role,
    });
    return res.json({ success: true, data });
  } catch (err) {
    return handleControllerError(res, err);
  }
}

export async function sendEmail(req, res) {
  try {
    const actor = await resolveEmailActor(req.user);
    const { recipients, subject, bodyHtml, jobId, draftId } = req.body || {};
    const data = await sendEmailCampaign({
      actor,
      recipients,
      subject,
      bodyHtml,
      jobId,
      draftId,
    });
    return res.json({ success: true, data });
  } catch (err) {
    return handleControllerError(res, err);
  }
}

export async function getHistory(req, res) {
  try {
    const actor = await resolveEmailActor(req.user);
    const data = await listEmailHistory(actor, req.query || {});
    return res.json({ success: true, data });
  } catch (err) {
    return handleControllerError(res, err);
  }
}

export async function getHistoryDetail(req, res) {
  try {
    const actor = await resolveEmailActor(req.user);
    const data = await getEmailHistoryDetail(actor, req.params.id);
    return res.json({ success: true, data });
  } catch (err) {
    return handleControllerError(res, err);
  }
}

export async function retryEmail(req, res) {
  try {
    const actor = await resolveEmailActor(req.user);
    const data = await retryFailedEmail(actor, req.params.id);
    return res.json({ success: true, data });
  } catch (err) {
    return handleControllerError(res, err);
  }
}

export async function getDrafts(req, res) {
  try {
    const actor = await resolveEmailActor(req.user);
    const data = await listDrafts(actor);
    return res.json({ success: true, data });
  } catch (err) {
    return handleControllerError(res, err);
  }
}

export async function upsertDraft(req, res) {
  try {
    const actor = await resolveEmailActor(req.user);
    const data = await saveDraft(actor, req.body || {});
    return res.json({ success: true, data });
  } catch (err) {
    return handleControllerError(res, err);
  }
}

export async function removeDraft(req, res) {
  try {
    const actor = await resolveEmailActor(req.user);
    const data = await deleteDraft(actor, req.params.id);
    return res.json({ success: true, data });
  } catch (err) {
    return handleControllerError(res, err);
  }
}

