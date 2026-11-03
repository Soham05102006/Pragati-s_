import api from '../../../services/api';

export const mentorReportService = {
  getReport: async (params) => {
    const response = await api.get('/mentor/reports', { params });
    if (!response.data?.success || !Array.isArray(response.data?.data)) {
      throw new Error(response.data?.message || 'Invalid report response');
    }
    return response.data.data;
  },
};

export default mentorReportService;