import * as notificationModel from "../models/collegeNotifications.model.js";
import * as announcementModel from "../models/collegeAnnouncements.model.js";
import * as recipientModel from "../models/collegeRecipients.model.js";
import { pool } from "../config/db.js";
import { sendTemplatedEmail, isValidEmail } from "./emailService.js";
import { renderAnnouncementEmail } from "../templates/announcementEmail.js";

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

// Complete Notification Delivery Workflow using centralized Resend email service
export const sendNotification = async (id, collegeId = null) => {
  const notification = await notificationModel.getNotificationById(id, collegeId);

  if (!notification) {
    const err = new Error(`Notification with id ${id} not found.`);
    err.statusCode = 404;
    throw err;
  }

  let collegeName = "Your College";
  let categoryName = "General";
  let priority = "";

  if (collegeId) {
    const colRes = await pool.query(`SELECT name FROM colleges WHERE id = $1 LIMIT 1`, [collegeId]);
    if (colRes.rows[0]?.name) collegeName = colRes.rows[0].name;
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
    categoryName = announcement.category_name || announcement.announcement_type || "General";
    priority = announcement.priority || "";
  }

  // Step 2: Fetch & validate recipients
  const recipients = await recipientModel.getRecipients(id);

  if (!recipients || recipients.length === 0) {
    const err = new Error(
      "Cannot send notification: No recipients are assigned to this notification."
    );
    err.statusCode = 400;
    throw err;
  }

  const seenEmails = new Set();
  const emailDispatch = { total: recipients.length, accepted: 0, failed: 0, skipped: 0, results: [] };

  // Step 3 & 4: Dispatch emails via Resend and record accurate status
  for (const recipient of recipients) {
    const recipientEmail = String(recipient.recipient_email || "").trim().toLowerCase();
    if (!isValidEmail(recipientEmail) || seenEmails.has(recipientEmail)) {
      await recipientModel.updateRecipientStatus(recipient.id, "Failed");
      emailDispatch.failed += 1;
      emailDispatch.results.push({
        recipientId: recipient.id,
        email: recipient.recipient_email,
        status: "failed",
        error: seenEmails.has(recipientEmail) ? "Duplicate recipient" : "Invalid email address",
      });
      continue;
    }
    seenEmails.add(recipientEmail);

    const emailResult = await sendTemplatedEmail({
      to: recipientEmail,
      template: renderAnnouncementEmail({
        recipientName: recipient.recipient_name || "Student",
        organizationName: collegeName,
        title: notification.title,
        message: notification.message,
        category: categoryName,
        priority,
        actionUrl: "/student/notifications",
        eyebrow: "College Announcement",
      }),
      module: "college",
      eventType: "college_notification",
      idempotencyKey: `college-notif:${id}:${recipientEmail}`,
      metadata: { notificationId: Number(id), collegeId: collegeId || null },
    });

    if (emailResult.accepted) {
      await recipientModel.updateRecipientStatus(recipient.id, "Delivered");
      emailDispatch.accepted += 1;
    } else if (emailResult.skipped) {
      await recipientModel.updateRecipientStatus(recipient.id, "Pending");
      emailDispatch.skipped += 1;
    } else {
      await recipientModel.updateRecipientStatus(recipient.id, "Failed");
      emailDispatch.failed += 1;
    }

    emailDispatch.results.push({
      recipientId: recipient.id,
      email: recipientEmail,
      resendEmailId: emailResult.id || null,
      status: emailResult.status,
      error: emailResult.error || null,
    });
  }

  // Step 5: Mark Notification status as 'Sent'
  const sent = await notificationModel.sendNotification(id);

  return {
    ...formatNotification(sent),
    emailDispatch,
  };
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
