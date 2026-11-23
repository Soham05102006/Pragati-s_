import api from "../../../services/api";

// Merged mock data supporting both rich toast alerts and timeAgo formats
export const mockNotificationData = [
  {
    id: "mock_001",
    type: "success",
    title: "New Mentee Added",
    message: "Sonal Gupta has been assigned to you.",
    timeAgo: "1m ago",
  },
  {
    id: "mock_002",
    type: "request",
    title: "New Mentee Request",
    message: "New Mentee Request: Aakash Sharma.",
    timeAgo: "5m ago",
  },
  {
    id: "mock_003",
    type: "info",
    title: "Session Reminder",
    message: "Your mentoring session starts in 30 minutes.",
    timeAgo: "30m ago",
  },
  {
    id: "mock_004",
    type: "success",
    title: "Project Submitted",
    message: "Priya Jha submitted UI/UX Project.",
    timeAgo: "1h ago",
  },
  {
    id: "mock_005",
    type: "warning",
    title: "Profile Incomplete",
    message: "Please complete your mentor profile.",
    timeAgo: "2h ago",
  },
  {
    id: "mock_006",
    type: "error",
    title: "Submission Failed",
    message: "Unable to upload your report.",
    timeAgo: "3h ago",
  },
];

const handleAuthError = () => {
  window.location.href = "/login";
};

/**
 * Main API function to fetch notifications.
 * Falls back to mock data if the API request fails or backend isn't ready.
 */
export const fetchNotificationsAPI = async () => {
  try {
    const response = await api.get("/v1/notifications");
    const resData = response.data;
    return resData?.data?.notifications || resData?.notifications || (Array.isArray(resData) ? resData : []);
  } catch (error) {
    console.warn("Notifications API notice:", error.message || error);
    return [];
  }
};

/**
 * Main API function to mark/dismiss a notification as read.
 */
export const markNotificationAsReadAPI = async (idOrIds) => {
  const payload =
    idOrIds === "all"
      ? { markAll: true }
      : Array.isArray(idOrIds)
      ? { notificationIds: idOrIds }
      : { notificationIds: [idOrIds] };

  try {
    const response = await api.put("/v1/notifications/read", payload);
    return response.status >= 200 && response.status < 300;
  } catch (error) {
    if (error.response?.status === 401 || error.response?.status === 403) {
      handleAuthError();
      return false;
    }
    console.error(`Error marking notification(s) as read:`, error);
    return false;
  }
};

/**
 * Fetch notifications from the real backend API.
 * Throws on network/API errors (no silent mock fallback) so callers can
 * surface the error appropriately. Throws a 401-style object when auth fails
 * so the hook can redirect to /login.
 */
export const getNotifications = async () => {
  try {
    const response = await api.get("/v1/notifications");
    const resData = response.data;
    const items =
      Array.isArray(resData?.data?.notifications) &&
      resData.data.notifications.length > 0
        ? resData.data.notifications
        : Array.isArray(resData?.notifications)
        ? resData.notifications
        : Array.isArray(resData)
        ? resData
        : [];

    return items;
  } catch (error) {
    if (error.response?.status === 401 || error.response?.status === 403) {
      const err = new Error("Authentication expired");
      err.status = 401;
      throw err;
    }
    const err = new Error(error.response?.data?.message || error.message || "Failed to fetch notifications");
    err.status = error.response?.status || 500;
    throw err;
  }
};

export const sendNotificationAPI = async ({
  title,
  message,
  type = "info",
  userIds,
  role,
  linkUrl,
  sendEmail = false,
  recipients = [],
}) => {
  try {
    const response = await api.post("/v1/notifications/send", {
      title,
      message,
      type,
      userIds,
      role,
      linkUrl,
      sendEmail,
      recipients,
    });
    return response.data;
  } catch (error) {
    if (error.response?.status === 401 || error.response?.status === 403) {
      const err = new Error("Authentication expired");
      err.status = 401;
      throw err;
    }
    throw new Error(error.response?.data?.error || error.response?.data?.message || error.message || "Failed to send notification");
  }
};

/**
 * Fetch notifications sent by the current authenticated user.
 */
export const getSentNotificationsAPI = async () => {
  try {
    const response = await api.get("/v1/notifications/sent");
    const resData = response.data;
    return (
      resData?.data?.notifications ||
      resData?.notifications ||
      (Array.isArray(resData) ? resData : [])
    );
  } catch (error) {
    if (error.response?.status === 401 || error.response?.status === 403) {
      const err = new Error("Authentication expired");
      err.status = 401;
      throw err;
    }
    const err = new Error(error.response?.data?.message || error.message || "Failed to fetch sent notifications");
    err.status = error.response?.status || 500;
    throw err;
  }
};

// Backward-compatible aliases for feature/new-mentee-toast imports
export const getRecentNotifications = fetchNotificationsAPI;

export async function dismissNotification(id) {
  const success = await markNotificationAsReadAPI(id);
  return { success, id };
}
