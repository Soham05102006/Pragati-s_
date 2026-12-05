import api from '../../services/api';

const BASE = '/v1/email';

export async function fetchGmailStatus() {
  const res = await api.get(`${BASE}/gmail/status`);
  return res.data?.data;
}

export async function fetchGmailConnectUrl() {
  const res = await api.get(`${BASE}/gmail/connect-url`);
  return res.data?.data;
}

export async function disconnectGmailAccount() {
  const res = await api.post(`${BASE}/gmail/disconnect`);
  return res.data?.data;
}

export async function fetchScopedRecipients(params = {}) {
  const res = await api.get(`${BASE}/recipients`, { params });
  return res.data?.data;
}

export async function fetchEmailTemplates() {
  const res = await api.get(`${BASE}/templates`);
  return res.data?.data || [];
}

export async function requestAiAssist(payload) {
  const res = await api.post(`${BASE}/ai/assist`, payload);
  return res.data?.data;
}

export async function sendEmailCampaign(payload) {
  const res = await api.post(`${BASE}/send`, payload);
  return res.data?.data;
}

export async function fetchEmailHistory(params = {}) {
  const res = await api.get(`${BASE}/history`, { params });
  return res.data?.data;
}

export async function fetchEmailHistoryDetail(id) {
  const res = await api.get(`${BASE}/history/${id}`);
  return res.data?.data;
}

export async function retryFailedEmail(id) {
  const res = await api.post(`${BASE}/history/${id}/retry`);
  return res.data?.data;
}

export async function fetchEmailDrafts() {
  const res = await api.get(`${BASE}/drafts`);
  return res.data?.data || [];
}

export async function saveEmailDraft(payload) {
  const res = await api.post(`${BASE}/drafts`, payload);
  return res.data?.data;
}

export async function deleteEmailDraft(id) {
  const res = await api.delete(`${BASE}/drafts/${id}`);
  return res.data?.data;
}

