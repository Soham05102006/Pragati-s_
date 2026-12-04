import api from "../../services/api";

const unwrap = (res) => res?.data?.data ?? res?.data ?? res;

export const emitNotificationsUpdated = () => {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("pragati:notifications-updated"));
  }
};

export const getRequestMetadata = async (
  targetRole = null,
  { includeRecipients = true } = {}
) => {
  const params = {};
  if (targetRole) params.targetRole = targetRole;
  if (!includeRecipients) params.includeRecipients = "false";
  const res = await api.get("/requests/metadata", { params });
  return unwrap(res);
};

export const getRequestStats = async () => {
  const res = await api.get("/requests/stats");
  return unwrap(res);
};

export const getRequests = async (params = {}, { signal } = {}) => {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== "" && v !== null && v !== undefined)
  );
  const res = await api.get("/requests", { params: cleanParams, signal });
  return unwrap(res);
};

export const createRequest = async (payload, attachmentFile = null) => {
  if (attachmentFile) {
    const fd = new FormData();
    Object.entries(payload).forEach(([key, val]) => {
      if (val === undefined || val === null || val === "") return;
      if (Array.isArray(val)) {
        fd.append(key, JSON.stringify(val));
      } else {
        fd.append(key, String(val));
      }
    });
    fd.append("attachment", attachmentFile);
    const res = await api.post("/requests", fd, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    emitNotificationsUpdated();
    return unwrap(res);
  }
  const res = await api.post("/requests", payload);
  emitNotificationsUpdated();
  return unwrap(res);
};

export const getRequestDetails = async (requestId) => {
  const res = await api.get(`/requests/${requestId}`);
  emitNotificationsUpdated();
  return unwrap(res);
};

export const replyToRequest = async (requestId, message, attachmentFile = null) => {
  if (attachmentFile) {
    const fd = new FormData();
    fd.append("message", message);
    fd.append("attachment", attachmentFile);
    const res = await api.post(`/requests/${requestId}/messages`, fd, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    emitNotificationsUpdated();
    return unwrap(res);
  }
  const res = await api.post(`/requests/${requestId}/messages`, { message });
  emitNotificationsUpdated();
  return unwrap(res);
};

export const updateRequestStatus = async (requestId, status) => {
  const res = await api.patch(`/requests/${requestId}/status`, { status });
  emitNotificationsUpdated();
  return unwrap(res);
};

export const downloadRequestAttachment = async (attachmentUrl, filename = "attachment") => {
  const cleanedPath = String(attachmentUrl || "").replace(/^\/api(?=\/)/, "");
  const res = await api.get(cleanedPath, { responseType: "blob" });
  const blobUrl = window.URL.createObjectURL(res.data);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.setAttribute("download", filename || "attachment");
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
};
