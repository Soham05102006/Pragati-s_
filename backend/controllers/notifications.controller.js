
import * as notificationService from "../services/notification.service.js";

export const getNotifications = async (req, res) => {
  try {
    const { page, limit } = req.query;

    const result = await notificationService.getNotifications({
      userId: req.user.id,
      page: parseInt(page, 10) || 1,
      limit: parseInt(limit, 10) || 20,
    });

    return res.status(200).json({
      success: true,
      data: {
        notifications: result.notifications,
        unreadCount: result.unreadCount,
        page: result.page,
        limit: result.limit,
        total: result.total,
      },
    });
  } catch (error) {
    console.error("GET NOTIFICATIONS ERROR:", error.stack || error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

export const markAsRead = async (req, res) => {
  try {
    const { notificationIds, markAll } = req.body;

    const result = await notificationService.markAsRead({
      userId: req.user.id,
      notificationIds,
      markAll,
    });

    return res.status(200).json({
      success: true,
      updatedCount: result.updatedCount,
    });
  } catch (error) {
    console.error("MARK NOTIFICATIONS READ ERROR:", error.stack || error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

export const sendNotification = async (req, res) => {
  try {
    const {
      userIds,
      title,
      message,
      type,
      linkUrl,
      sendEmail,
      role,
      recipients,
    } = req.body;

    const result = await notificationService.sendNotification({
      userIds,
      title,
      message,
      type,
      linkUrl,
      sendEmail: Boolean(sendEmail),
      role,
      senderId: req.user?.id || req.user?.userId,
      recipients,
    });

    return res.status(201).json({
      success: true,
      message: result.message || "Notification sent successfully",
      delivered: result.delivered ?? 0,
    });
  } catch (error) {
    console.error("NOTIFICATION SEND ERROR:", error.stack || error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

export const getSentNotifications = async (req, res) => {
  try {
    const { page, limit } = req.query;

    const result = await notificationService.getSentNotifications({
      senderId: req.user?.id || req.user?.userId,
      page: parseInt(page, 10) || 1,
      limit: parseInt(limit, 10) || 20,
    });

    return res.status(200).json({
      success: true,
      data: {
        notifications: result.notifications,
        pagination: result.pagination,
      },
    });
  } catch (error) {
    console.error("GET SENT NOTIFICATIONS ERROR:", error.stack || error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};
