import * as recipientModel from "../models/collegeRecipients.model.js";
import * as notificationModel from "../models/collegeNotifications.model.js";
import { isValidEmail } from "./emailService.js";

const assertNotificationOwnership = async (notificationId, collegeId) => {
  if (!collegeId) return;
  const notification = await notificationModel.getNotificationById(notificationId, collegeId);
  if (!notification) {
    const err = new Error(`Notification with id ${notificationId} not found.`);
    err.statusCode = 404;
    throw err;
  }
};

const formatRecipient = (row) => ({
  id: row.id,
  notificationId: row.notification_id,
  recipientName: row.recipient_name,
  recipientEmail: row.recipient_email,
  status: row.status,
  createdAt: row.created_at,
});

export const getRecipients = async (notificationId, collegeId = null) => {
  await assertNotificationOwnership(notificationId, collegeId);
  const rows = await recipientModel.getRecipients(notificationId);
  return rows.map(formatRecipient);
};

export const assignRecipients = async (notificationId, payload, collegeId = null) => {
  await assertNotificationOwnership(notificationId, collegeId);
  const email = String(payload?.recipient_email || "").trim().toLowerCase();
  if (!isValidEmail(email)) {
    const err = new Error("Invalid recipient email address.");
    err.statusCode = 400;
    throw err;
  }

  const existing = await recipientModel.getRecipients(notificationId);
  if (existing.some((r) => String(r.recipient_email || "").trim().toLowerCase() === email)) {
    const err = new Error("Recipient email is already assigned to this notification.");
    err.statusCode = 409;
    throw err;
  }

  const created = await recipientModel.addRecipient({
    notification_id: notificationId,
    recipient_name: String(payload.recipient_name || "").trim(),
    recipient_email: email,
  });

  return formatRecipient(created);
};

export const removeRecipients = async (notificationId, recipientId, collegeId = null) => {
  await assertNotificationOwnership(notificationId, collegeId);
  const existing = await recipientModel.getRecipientStatus(notificationId, recipientId);

  if (!existing) {
    const err = new Error(`Recipient with id ${recipientId} not found.`);
    err.statusCode = 404;
    throw err;
  }

  await recipientModel.removeRecipient(notificationId, recipientId);

  return {
    id: Number(recipientId),
    message: "Recipient removed successfully.",
  };
};

export const getRecipientStatus = async (notificationId, recipientId, collegeId = null) => {
  await assertNotificationOwnership(notificationId, collegeId);
  const status = await recipientModel.getRecipientStatus(notificationId, recipientId);

  if (!status) {
    const err = new Error(`Recipient with id ${recipientId} not found.`);
    err.statusCode = 404;
    throw err;
  }

  return status;
};

export default {
  getRecipients,
  assignRecipients,
  removeRecipients,
  getRecipientStatus,
};
