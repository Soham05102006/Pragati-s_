import * as service from '../services/companyDrives.service.js';

import { pool } from '../../../config/db.js';
import { resolveUserIntId } from '../../../utils/userResolver.js';

const getCompanyId = async (req) => {
  const userId = req.user.id || req.user.userId || req.user.uid;
  if (!userId) return null;
  const intUserId = await resolveUserIntId(userId);
  if (!intUserId) return null;
  try {
    const result = await pool.query('SELECT id FROM companies WHERE user_id = $1', [intUserId]);
    return result.rows[0]?.id || intUserId;
  } catch (err) {
    return intUserId;
  }
};

const listDrives = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const data = await service.listCompanyDrives(companyId);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const createDrive = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const data = await service.createCompanyDrive(companyId, req.body);
    return res.status(201).json({
      success: true,
      message: 'Drive created successfully',
      data
    });
  } catch (error) {
    next(error);
  }
};

const getDriveById = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const data = await service.getCompanyDriveById(companyId, req.params.id);
    if (!data) {
      return res.status(404).json({ success: false, error: 'Drive not found' });
    }

    return res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const updateDrive = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const success = await service.updateCompanyDrive(companyId, req.params.id, req.body);
    if (!success) {
      return res.status(404).json({ success: false, error: 'Drive not found' });
    }

    return res.status(200).json({
      success: true,
      message: 'Drive updated successfully'
    });
  } catch (error) {
    next(error);
  }
};

const closeDrive = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const success = await service.closeCompanyDrive(companyId, req.params.id);
    if (!success) {
      return res.status(404).json({ success: false, error: 'Drive not found' });
    }

    return res.status(200).json({
      success: true,
      message: 'Drive closed successfully'
    });
  } catch (error) {
    next(error);
  }
};

const pauseDrive = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const success = await service.pauseCompanyDrive(companyId, req.params.id);
    if (!success) {
      return res.status(404).json({ success: false, error: 'Drive not found' });
    }

    return res.status(200).json({
      success: true,
      message: 'Drive paused successfully'
    });
  } catch (error) {
    next(error);
  }
};

const activateDrive = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const success = await service.activateCompanyDrive(companyId, req.params.id);
    if (!success) {
      return res.status(404).json({ success: false, error: 'Drive not found' });
    }

    return res.status(200).json({
      success: true,
      message: 'Drive activated successfully'
    });
  } catch (error) {
    next(error);
  }
};

const deleteDrive = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const success = await service.deleteCompanyDrive(companyId, req.params.id);
    if (!success) {
      return res.status(404).json({ success: false, error: 'Drive not found' });
    }

    return res.status(200).json({
      success: true,
      message: 'Drive deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

const listCandidates = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const data = await service.listCompanyDriveCandidates(companyId, req.params.id);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export {
  listDrives,
  createDrive,
  getDriveById,
  updateDrive,
  closeDrive,
  pauseDrive,
  activateDrive,
  deleteDrive,
  listCandidates
};