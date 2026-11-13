import { pool } from '../../../config/db.js';
import { resolveUserIntId } from '../../../utils/userResolver.js';
import * as offerService from '../services/companyOffer.service.js';

const getCompanyId = async (req) => {
  if (!req.user) return null;
  const userId = req.user.id || req.user.userId;
  const intUserId = await resolveUserIntId(userId);
  if (!intUserId) return null;
  try {
    const result = await pool.query('SELECT id FROM companies WHERE user_id = $1', [intUserId]);
    return result.rows[0]?.id || intUserId;
  } catch (err) {
    return intUserId;
  }
};

export const createOffer = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const offer = await offerService.createOffer(companyId, req.body);
    return res.status(201).json({
      success: true,
      message: "Offer generated successfully",
      data: offer,
    });
  } catch (error) {
    next(error);
  }
};

export const getOffers = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const offers = await offerService.getOffers(companyId);
    return res.status(200).json({
      success: true,
      data: offers,
    });
  } catch (error) {
    next(error);
  }
};

export const getOfferById = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const offer = await offerService.getOfferById(req.params.id, companyId);
    if (!offer) {
      return res.status(404).json({
        success: false,
        message: "Offer not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: offer,
    });
  } catch (error) {
    next(error);
  }
};

export const updateOffer = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const offer = await offerService.updateOffer(
      req.params.id,
      req.body,
      companyId
    );

    if (!offer) {
      return res.status(404).json({ success: false, error: 'Offer not found or unauthorized' });
    }

    return res.status(200).json({
      success: true,
      message: "Offer updated successfully",
      data: offer,
    });
  } catch (error) {
    next(error);
  }
};
export const updateOfferStatus = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const offer = await offerService.updateOfferStatus(
      req.params.id,
      req.body,
      companyId
    );

    if (!offer) {
      return res.status(404).json({ success: false, error: 'Offer not found or unauthorized' });
    }

    return res.status(200).json({
      success: true,
      message: "Offer status updated successfully",
      data: offer,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteOffer = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const deleted = await offerService.deleteOffer(req.params.id, companyId);
    if (!deleted) {
      return res.status(404).json({ success: false, error: 'Offer not found or unauthorized' });
    }

    return res.status(200).json({
      success: true,
      message: "Offer deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

export const downloadOfferLetter = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const result = await offerService.getOfferForDownload(req.params.id, companyId);
    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Offer not found",
      });
    }

    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${result.filename}"`);
    return res.status(200).send(result.content);
  } catch (error) {
    next(error);
  }
};

