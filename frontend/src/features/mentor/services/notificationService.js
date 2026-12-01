
import api from "../../../services/api";

const normalizeResponse = (response) => response?.data ?? response;

const extractNotifications = (response) => {
  const result = normalizeResponse(response);

  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.notifications)) return result.notifications;
  if (Array.isArray(result?.data?.notifications)) {
    return result.data.notifications;
  }

  return [];
};

// Fetch received notifications
export const getNotifications = async ({ page = 1, limit = 20 } = {}) => {
  const response = await api.get("/v1/notifications", {
    params: { page, limit },
  });

  return extractNotifications(response);
};

// Fetch sent notifications
export const getSentNotificationsAPI = async ({
  page = 1,
  limit = 20,
} = {}) => {
  const response = await api.get("/v1/notifications/sent", {
    params: { page, limit },
  });

  return extractNotifications(response);
};

// Mark one or all notifications as read
export const markNotificationAsReadAPI = async (notificationId) => {
  const payload =
    notificationId === "all"
      ? { notificationIds: "all", markAll: true }
      : { notificationIds: [notificationId] };

  const response = await api.put("/v1/notifications/read", payload);
  const result = normalizeResponse(response);

  return result?.success !== false;
};

// Send notification
export const sendNotificationAPI = async (notificationData) => {
  const response = await api.post("/v1/notifications/send", {
    title: notificationData.title,
    message: notificationData.message,
    type: notificationData.type,
    userIds: notificationData.userIds || [],
    linkUrl: notificationData.linkUrl || "",
    sendEmail: Boolean(notificationData.sendEmail),
    recipients: notificationData.recipients || [],
  });

  return normalizeResponse(response);
};

// Fetch recent notifications for Mentor dashboard toast
export const getRecentNotifications = async () => {
  const response = await api.get("/mentor/dashboard");

  const result = normalizeResponse(response);
  const recentItems = Array.isArray(result?.recentNotifications)
    ? result.recentNotifications
    : [];

  return recentItems.map((item, index) => {
    const rawType = String(item.type || "").toLowerCase();
    const allowedTypes = ["success", "error", "warning", "info"];

    const type = allowedTypes.includes(rawType) ? rawType : "info";

    return {
      id: String(item.id ?? `mentor-toast-${index}-${item.message || "notification"}`),
      type,
      title: rawType
        ? rawType.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase())
        : "Notification",
      message: item.message || "",
    };
  });
};

// Toast dismissal is currently local because no backend
// dismiss endpoint was found in the Mentor routes.
export const dismissNotification = async () => true;

export default {
  getNotifications,
  getSentNotificationsAPI,
  markNotificationAsReadAPI,
  sendNotificationAPI,
  getRecentNotifications,
  dismissNotification,
};
