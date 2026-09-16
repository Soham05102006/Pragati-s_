import api from '../../../services/api';

export const mentorReportService = {
  getActivities: async () => {
    const response = await api.get('/mentor/activities');
    return response.data;
  },
};

export default mentorReportService;