import {
  getNominationStatisticsService,
  getCompanyStatisticsService,
  getDepartmentStatisticsService,
} from '../services/collegeNominationStatistics.service.js';
import { successResponse } from '../utils/responseHandler.js';
import { requireCollegeId } from '../utils/userResolver.js';

export const getNominationStatistics = async (req, res, next) => {
  try {
    const collegeId = await requireCollegeId(req.user);
    const stats = await getNominationStatisticsService(collegeId);
    return successResponse(res, stats, 'Statistics fetched successfully');
  } catch (err) {
    next(err);
  }
};

export const getCompanyStatistics = async (req, res, next) => {
  try {
    const collegeId = await requireCollegeId(req.user);
    const stats = await getCompanyStatisticsService(collegeId);
    return successResponse(res, stats, 'Company statistics fetched successfully');
  } catch (err) {
    next(err);
  }
};

export const getDepartmentStatistics = async (req, res, next) => {
  try {
    const collegeId = await requireCollegeId(req.user);
    const stats = await getDepartmentStatisticsService(collegeId);
    return successResponse(res, stats, 'Department statistics fetched successfully');
  } catch (err) {
    next(err);
  }
};
