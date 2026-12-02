import * as service from "../services/collegeNotifications.service.js";
import { resolveCollegeId } from "../services/collegeContext.service.js";

const requireCollegeId = async (req, res) => {
  const collegeId = await resolveCollegeId(req.user);
  if (!collegeId) {
    res.status(403).json({
      error: "No college is linked to this account",
    });
    return null;
  }
  return collegeId;
};

/**
 * Location:
 * backend/controllers/collegeNotifications.controller.js
 */

export const getNotifications = async (req, res) => {
  try {
    const collegeId = await requireCollegeId(req, res);
    if (!collegeId) return;
    const notifications = await service.getNotifications(collegeId);
    res.status(200).json(notifications);
  } catch (err) {
    res.status(err.statusCode || 500).json({
      error: err.message,
    });
  }
};

export const getNotificationById = async (req, res) => {
  try {
    const collegeId = await requireCollegeId(req, res);
    if (!collegeId) return;
    const notification = await service.getNotification(req.params.id, collegeId);
    res.status(200).json(notification);
  } catch (err) {
    res.status(err.statusCode || 500).json({
      error: err.message,
    });
  }
};

export const createNotification = async (req, res) => {
  try {
    const collegeId = await requireCollegeId(req, res);
    if (!collegeId) return;
    const notification = await service.addNotification(req.body, collegeId);

    res.status(201).json({
      message: "Notification created successfully.",
      notification,
    });
  } catch (err) {
    res.status(err.statusCode || 500).json({
      error: err.message,
    });
  }
};

export const updateNotification = async (req, res) => {
  try {
    const collegeId = await requireCollegeId(req, res);
    if (!collegeId) return;
    const notification = await service.editNotification(
      req.params.id,
      req.body,
      collegeId
    );

    res.status(200).json({
      message: "Notification updated successfully.",
      notification,
    });
  } catch (err) {
    res.status(err.statusCode || 500).json({
      error: err.message,
    });
  }
};

export const deleteNotification = async (req, res) => {
  try {
    const collegeId = await requireCollegeId(req, res);
    if (!collegeId) return;
    const result = await service.removeNotification(req.params.id, collegeId);

    res.status(200).json(result);
  } catch (err) {
    res.status(err.statusCode || 500).json({
      error: err.message,
    });
  }
};

export const sendNotification = async (req, res) => {
  try {
    const collegeId = await requireCollegeId(req, res);
    if (!collegeId) return;
    const notification = await service.sendNotification(req.params.id, collegeId);

    res.status(200).json({
      message: "Notification sent successfully.",
      notification,
    });
  } catch (err) {
    res.status(err.statusCode || 500).json({
      error: err.message,
    });
  }
};

export const getNotificationHistory = async (req, res) => {
  try {
    const collegeId = await requireCollegeId(req, res);
    if (!collegeId) return;
    const history = await service.getNotificationHistory(collegeId);

    res.status(200).json(history);
  } catch (err) {
    res.status(err.statusCode || 500).json({
      error: err.message,
    });
  }
};

export default {
  getNotifications,
  getNotificationById,
  createNotification,
  updateNotification,
  deleteNotification,
  sendNotification,
  getNotificationHistory,
};
