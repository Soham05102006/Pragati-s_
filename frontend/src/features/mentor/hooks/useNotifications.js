import { useState, useEffect, useMemo } from "react";
import {
  getNotifications,
  getSentNotificationsAPI,
  markNotificationAsReadAPI,
  sendNotificationAPI,
} from "../services/notificationService";

const formatTimeAgo = (dateValue) => {
  if (!dateValue) return "Just now";
  const date = new Date(dateValue);
  if (isNaN(date.getTime())) return String(dateValue);
  const now = new Date();
  const diffMs = now - date;
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);

  if (diffDay > 0) return `${diffDay}d ago`;
  if (diffHr > 0) return `${diffHr}h ago`;
  if (diffMin > 0) return `${diffMin}m ago`;
  return "Just now";
};

export default function useNotifications() {
  const [notifications, setNotifications] = useState([]);
  const [sentNotifications, setSentNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState("All");

  const normalizeNotification = (item) => {
    const isRead = Boolean(item.isRead ?? item.is_read ?? item.read);
    return {
      id: item.id,
      title: item.title || "Notification",
      message: item.message || item.body || "",
      type: item.type || "info",
      read: isRead,
      isRead: isRead,
      createdAt: item.createdAt || item.created_at,
      timeAgo: item.timeAgo || formatTimeAgo(item.createdAt || item.created_at),
      actionLink: item.actionLink || item.linkUrl || item.link_url,
      recipientName: item.recipientName,
      recipientEmail: item.recipientEmail,
      recipientCount: item.recipientCount,
      readCount: item.readCount,
      recipients: item.recipients || [],
    };
  };

  const fetchNotifications = async () => {
    const token = localStorage.getItem("token") || sessionStorage.getItem("token");
    if (!token) {
      window.location.href = "/login";
      return;
    }

    try {
      setLoading(true);
      const [receivedItems, sentItems] = await Promise.all([
        getNotifications(),
        getSentNotificationsAPI().catch(() => []),
      ]);

      const normalizedReceived = (Array.isArray(receivedItems) ? receivedItems : []).map(normalizeNotification);
      const normalizedSent = (Array.isArray(sentItems) ? sentItems : []).map(normalizeNotification);

      setNotifications(normalizedReceived);
      setSentNotifications(normalizedSent);
      setError(null);
    } catch (err) {
      if (err?.response?.status === 401 || err?.status === 401) {
        window.location.href = "/login";
        return;
      }
      setError(err.message || "Failed to fetch notifications");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  const unreadCount = useMemo(() => {
    return notifications.filter((n) => !n.read).length;
  }, [notifications]);

  const filteredNotifications = useMemo(() => {
    if (filter === "Sent") return sentNotifications;
    if (filter === "Unread") return notifications.filter((n) => !n.read);
    if (filter === "Read") return notifications.filter((n) => n.read);
    return notifications;
  }, [notifications, sentNotifications, filter]);

  const markAsRead = async (id) => {
    const success = await markNotificationAsReadAPI(id);
    if (!success) {
      throw new Error("Failed to mark notification as read");
    }
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true, isRead: true } : n))
    );
    return true;
  };

  const markAllAsRead = async () => {
    const success = await markNotificationAsReadAPI("all");
    if (!success) {
      throw new Error("Failed to mark all notifications as read");
    }
    setNotifications((prev) =>
      prev.map((n) => ({ ...n, read: true, isRead: true }))
    );
    return true;
  };

  const sendNotification = async (notificationData) => {
    try {
      await sendNotificationAPI({
        title: notificationData.title,
        message: notificationData.message,
        type: notificationData.type,
        userIds: notificationData.recipientIds || [],
        linkUrl: notificationData.actionLink,
        sendEmail: notificationData.sendAsEmail,
        recipients: notificationData.recipients || [],
      });

      // Refetch both received & sent notifications from the database
      await fetchNotifications();
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message || "Failed to send notification" };
    }
  };

  return {
    notifications: filteredNotifications,
    rawNotifications: notifications,
    sentNotifications,
    loading,
    error,
    filter,
    setFilter,
    unreadCount,
    markAsRead,
    markAllAsRead,
    sendNotification,
    refresh: fetchNotifications,
  };
}
