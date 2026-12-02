import * as notificationModel from "../models/collegeNotifications.model.js";
import * as announcementModel from "../models/collegeAnnouncements.model.js";
import * as recipientModel from "../models/collegeRecipients.model.js";

const formatNotification = (row) => ({
  id: row.id,
  announcementId: row.announcement_id,
  title: row.title,
  message: row.message,
  audience: row.audience,
  status: row.status,
  scheduledAt: row.scheduled_at,
  sentAt: row.sent_at,
  createdAt: row.created_at,
});

export const getNotifications = async (collegeId = null) => {
  const rows = await notificationModel.getAllNotifications(collegeId);
  return rows.map(formatNotification);
};

export const getNotification = async (id, collegeId = null) => {
  const notification = await notificationModel.getNotificationById(id, collegeId);

  if (!notification) {
    const err = new Error(`Notification with id ${id} not found.`);
    err.statusCode = 404;
    throw err;
  }

  return formatNotification(notification);
};

export const addNotification = async (payload, collegeId = null) => {
  if (collegeId && payload.announcement_id) {
    const announcement = await announcementModel.getAnnouncementById(payload.announcement_id);
    if (!announcement || Number(announcement.college_id) !== Number(collegeId)) {
      const err = new Error("Forbidden: Announcement does not belong to this college.");
      err.statusCode = 403;
      throw err;
    }
  }

  const created = await notificationModel.createNotification({
    announcement_id: payload.announcement_id,
    title: payload.title.trim(),
    message: payload.message.trim(),
    audience: payload.audience,
    scheduled_at: payload.scheduled_at,
  });

  return formatNotification(created);
};

export const editNotification = async (id, payload, collegeId = null) => {
  const existing = await notificationModel.getNotificationById(id, collegeId);

  if (!existing) {
    const err = new Error(`Notification with id ${id} not found.`);
    err.statusCode = 404;
    throw err;
  }

  const updated = await notificationModel.updateNotification(id, payload);

  return formatNotification(updated);
};

export const removeNotification = async (id, collegeId = null) => {
  const existing = await notificationModel.getNotificationById(id, collegeId);

  if (!existing) {
    const err = new Error(`Notification with id ${id} not found.`);
    err.statusCode = 404;
    throw err;
  }

  await notificationModel.deleteNotification(id);

  return {
    id: Number(id),
    message: "Notification deleted successfully.",
  };
};

// B5: Complete Notification Delivery Workflow
export const sendNotification = async (id, collegeId = null) => {
  const notification = await notificationModel.getNotificationById(id, collegeId);

  if (!notification) {
    const err = new Error(`Notification with id ${id} not found.`);
    err.statusCode = 404;
    throw err;
  }

  // Step 1: Verify announcement is Published
  if (notification.announcement_id) {
    const announcement = await announcementModel.getAnnouncementById(
      notification.announcement_id
    );

    if (!announcement || announcement.status !== "Published") {
      const err = new Error(
        "Cannot send notification: The associated announcement is not published."
      );
      err.statusCode = 400;
      throw err;
    }
  }

  // Step 2: Fetch recipients
  const recipients = await recipientModel.getRecipients(id);

  if (!recipients || recipients.length === 0) {
    const err = new Error(
      "Cannot send notification: No recipients are assigned to this notification."
    );
    err.statusCode = 400;
    throw err;
  }

  // Step 3 & 4: Dispatch notifications and update recipient delivery status
  for (const recipient of recipients) {
    try {
      // Simulate/Trigger Email Dispatch
      // If integrate with a real queue/email provider, trigger here.
      await recipientModel.updateRecipientStatus(recipient.id, "Delivered");
    } catch (deliveryErr) {
      await recipientModel.updateRecipientStatus(recipient.id, "Failed");
    }
  }

  // Step 5: Mark Notification status as 'Sent'
  const sent = await notificationModel.sendNotification(id);

  return formatNotification(sent);
};

export const getNotificationHistory = async (collegeId = null) => {
  const rows = await notificationModel.getNotificationHistory(collegeId);
  return rows.map(formatNotification);
};

export default {
  getNotifications,
  getNotification,
  addNotification,
  editNotification,
  removeNotification,
  sendNotification,
  getNotificationHistory,
};