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
  const token = localStorage.getItem("token") || sessionStorage.getItem("token");

  if (!token) {
    return [];
  }

  try {
    const response = await fetch("/api/v1/notifications", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    if (response.status === 401 || response.status === 403) {
      return [];
    }

    if (!response.ok) {
      return [];
    }

    // CHECK 1: Ensure the response is actually JSON before parsing
    const contentType = response.headers.get("content-type");
    if (!contentType || !contentType.includes("application/json")) {
      return [];
    }

    const resData = await response.json();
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
  const token = localStorage.getItem("token") || sessionStorage.getItem("token");

  if (!token) {
    handleAuthError();
    return false;
  }

  const payload =
    idOrIds === "all"
      ? { markAll: true }
      : Array.isArray(idOrIds)
      ? { notificationIds: idOrIds }
      : { notificationIds: [idOrIds] };

  try {
    const response = await fetch(`/api/v1/notifications/read`, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (response.status === 401 || response.status === 403) {
      handleAuthError();
      return false;
    }

    return response.ok;
  } catch (error) {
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
  const token = localStorage.getItem("token");

  if (!token) {
    const err = new Error("Authentication token missing");
    err.status = 401;
    throw err;
  }

  const response = await fetch("/api/v1/notifications", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  if (response.status === 401 || response.status === 403) {
    const err = new Error("Authentication expired");
    err.status = 401;
    throw err;
  }

  if (!response.ok) {
    const err = new Error("Failed to fetch notifications");
    err.status = response.status;
    throw err;
  }

  const contentType = response.headers.get("content-type");
  if (!contentType || !contentType.includes("application/json")) {
    throw new Error("Notifications response was not JSON");
  }

  const resData = await response.json();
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
  const token = localStorage.getItem("token") || sessionStorage.getItem("token");

  if (!token) {
    const err = new Error("Authentication token missing");
    err.status = 401;
    throw err;
  }

  const response = await fetch("/api/v1/notifications/send", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      title,
      message,
      type,
      userIds,
      role,
      linkUrl,
      sendEmail,
      recipients,
    }),
  });

  if (response.status === 401 || response.status === 403) {
    const err = new Error("Authentication expired");
    err.status = 401;
    throw err;
  }

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || data.message || "Failed to send notification");
  }

  return data;
};

/**
 * Fetch notifications sent by the current authenticated user.
 */
export const getSentNotificationsAPI = async () => {
  const token = localStorage.getItem("token") || sessionStorage.getItem("token");

  if (!token) {
    const err = new Error("Authentication token missing");
    err.status = 401;
    throw err;
  }

  const response = await fetch("/api/v1/notifications/sent", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  if (response.status === 401 || response.status === 403) {
    const err = new Error("Authentication expired");
    err.status = 401;
    throw err;
  }

  if (!response.ok) {
    const err = new Error("Failed to fetch sent notifications");
    err.status = response.status;
    throw err;
  }

  const resData = await response.json();
  return (
    resData?.data?.notifications ||
    resData?.notifications ||
    (Array.isArray(resData) ? resData : [])
  );
};

// Backward-compatible aliases for feature/new-mentee-toast imports
export const getRecentNotifications = fetchNotificationsAPI;

export async function dismissNotification(id) {
  const success = await markNotificationAsReadAPI(id);
  return { success, id };
}
