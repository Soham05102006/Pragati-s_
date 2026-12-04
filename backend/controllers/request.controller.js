import * as requestService from '../services/request.service.js';

export const getMetadata = async (req, res, next) => {
  try {
    const includeRecipients = String(req.query?.includeRecipients ?? 'true').toLowerCase() !== 'false';
    const data = await requestService.getMetadataForActor(req.user, req.query?.targetRole || null, { includeRecipients });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
};

export const getStats = async (req, res, next) => {
  try {
    const data = await requestService.getRequestStats(req.user);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
};

export const listRequests = async (req, res, next) => {
  try {
    const data = await requestService.listRequests(req.user, req.query);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
};

export const createRequest = async (req, res, next) => {
  try {
    const data = await requestService.createRequest(req.user, req.validatedBody || req.body, req.file || null);
    return res.status(201).json({
      success: true,
      message: 'Request submitted successfully',
      data,
    });
  } catch (err) {
    return next(err);
  }
};

export const getRequestById = async (req, res, next) => {
  try {
    const data = await requestService.getRequestById(req.user, req.params.id);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
};

export const addRequestMessage = async (req, res, next) => {
  try {
    const data = await requestService.addRequestMessage(
      req.user,
      req.params.id,
      req.validatedBody || req.body,
      req.file || null
    );
    return res.status(201).json({
      success: true,
      message: 'Reply sent successfully',
      data,
    });
  } catch (err) {
    return next(err);
  }
};

export const updateRequestStatus = async (req, res, next) => {
  try {
    const status = req.validatedBody?.status || req.body?.status;
    const data = await requestService.updateRequestStatus(req.user, req.params.id, status);
    return res.status(200).json({
      success: true,
      message: `Request status updated to ${status}`,
      data,
    });
  } catch (err) {
    return next(err);
  }
};

export const downloadAttachment = async (req, res, next) => {
  try {
    const attachment = await requestService.getAttachmentForDownload(
      req.user,
      req.params.id,
      req.params.messageId || null
    );
    res.setHeader('Content-Type', attachment.mimeType);
    return res.download(attachment.fullPath, attachment.originalName);
  } catch (err) {
    return next(err);
  }
};

