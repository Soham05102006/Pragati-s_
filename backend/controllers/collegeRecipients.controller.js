import * as service from "../services/collegeRecipients.service.js";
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

export const getRecipients = async (req, res) => {
  try {
    const collegeId = await requireCollegeId(req, res);
    if (!collegeId) return;
    const recipients = await service.getRecipients(req.params.id, collegeId);
    res.status(200).json(recipients);
  } catch (err) {
    res.status(err.statusCode || 500).json({
      error: err.message,
    });
  }
};

export const assignRecipients = async (req, res) => {
  try {
    const collegeId = await requireCollegeId(req, res);
    if (!collegeId) return;
    const recipient = await service.assignRecipients(
      req.params.id,
      req.body,
      collegeId
    );

    res.status(201).json({
      message: "Recipient assigned successfully.",
      recipient,
    });
  } catch (err) {
    res.status(err.statusCode || 500).json({
      error: err.message,
    });
  }
};

export const removeRecipients = async (req, res) => {
  try {
    const collegeId = await requireCollegeId(req, res);
    if (!collegeId) return;
    const result = await service.removeRecipients(
      req.params.id,
      req.params.recipientId,
      collegeId
    );

    res.status(200).json(result);
  } catch (err) {
    res.status(err.statusCode || 500).json({
      error: err.message,
    });
  }
};

export const getRecipientStatus = async (req, res) => {
  try {
    const collegeId = await requireCollegeId(req, res);
    if (!collegeId) return;
    const status = await service.getRecipientStatus(
      req.params.id,
      req.params.recipientId,
      collegeId
    );

    res.status(200).json(status);
  } catch (err) {
    res.status(err.statusCode || 500).json({
      error: err.message,
    });
  }
};

export default {
  getRecipients,
  assignRecipients,
  removeRecipients,
  getRecipientStatus,
};
