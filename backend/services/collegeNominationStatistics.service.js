import {
  getNominationStatistics,
  getCompanyWiseStatistics,
  getDepartmentWiseStatistics,
} from '../models/collegeNominationStatistics.model.js';

export const getNominationStatisticsService = async (collegeId) => {
  if (!collegeId) {
    const error = new Error('College tenant context is required');
    error.statusCode = 403;
    throw error;
  }
  return await getNominationStatistics(collegeId);
};

export const getCompanyStatisticsService = async (collegeId) => {
  if (!collegeId) {
    const error = new Error('College tenant context is required');
    error.statusCode = 403;
    throw error;
  }
  return await getCompanyWiseStatistics(collegeId);
};

export const getDepartmentStatisticsService = async (collegeId) => {
  if (!collegeId) {
    const error = new Error('College tenant context is required');
    error.statusCode = 403;
    throw error;
  }
  return await getDepartmentWiseStatistics(collegeId);
};
