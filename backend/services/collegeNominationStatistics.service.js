import {
  getNominationStatistics,
  getCompanyWiseStatistics,
  getDepartmentWiseStatistics,
} from '../models/collegeNominationStatistics.model.js';

export const getNominationStatisticsService = async (collegeId = null) => {
  return await getNominationStatistics(collegeId);
};

export const getCompanyStatisticsService = async (collegeId = null) => {
  return await getCompanyWiseStatistics(collegeId);
};

export const getDepartmentStatisticsService = async (collegeId = null) => {
  return await getDepartmentWiseStatistics(collegeId);
};
