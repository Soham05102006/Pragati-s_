import api from "./api";

export const fetchUserBellNotifications = async ({ page = 1, limit = 15 } = {}) => {
  const res = await api.get("/v1/notifications", { params: { page, limit } });
  const payload = res?.data?.data ?? res?.data ?? {};
  const list = Array.isArray(payload.notifications) ? payload.notifications : [];
  return {
    notifications: list.map((item) => ({
      ...item,
      id: item.id,
      title: item.title || "Notification",
      message: item.message || item.body || "",
      isRead: Boolean(item.isRead ?? item.read ?? item.is_read),
      linkUrl: item.linkUrl || item.link_url || "",
      relatedRequestId: item.relatedRequestId || item.related_request_id || null,
      senderName: item.senderName || item.sender_name || null,
      senderRole: item.senderRole || item.sender_role || null,
      createdAt: item.createdAt || item.created_at,
    })),
    unreadCount: Number(payload.unreadCount ?? list.filter((i) => !Boolean(i.isRead ?? i.read ?? i.is_read)).length),
  };
};

export const markUserBellNotificationRead = async (notificationId) => {
  await api.put("/v1/notifications/read", {
    notificationIds: [notificationId],
  });
};

export const markAllUserBellNotificationsRead = async () => {
  await api.put("/v1/notifications/read", {
    notificationIds: "all",
    markAll: true,
  });
};

