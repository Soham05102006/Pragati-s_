
import api from '../../../../services/api';

const ALLOWED_STATUSES = [
  'Shortlisted',
  'Assessment',
  'Interview',
  'Training',
  'Selection',
  'Offered',
  'Rejected',
];

const validateStatus = (status) => {
  const normalized = String(status || '').trim();

  if (!ALLOWED_STATUSES.includes(normalized)) {
    throw new Error(`Invalid candidate status: ${normalized}`);
  }

  return normalized;
};

const getCurrentStage = (status) => {
  switch (status) {
    case 'Shortlisted':
      return 'shortlist';

    case 'Assessment':
      return 'screening';

    case 'Interview':
      return 'interviews';

    case 'Training':
      return 'training';

    case 'Selection':
    case 'Offered':
    case 'Rejected':
      return 'selection';

    default:
      throw new Error(`Invalid candidate stage: ${status}`);
  }
};

export const candidateService = {
  // Get all candidates
  getAllCandidates: async ({
    page = 1,
    limit = 10,
    search = '',
    status = '',
    college = '',
    role = '',
    skills = '',
    gpa = '',
    location = '',
    assessmentScore = '',
  } = {}) => {
    try {
      const response = await api.get('/v1/company/candidates', {
        params: {
          page,
          limit,
          search,
          status,
          college,
          role,
          skills,
          gpa,
          location,
          assessmentScore,
        },
      });

      return response.data.data;
    } catch (error) {
      console.error('Error fetching candidates:', error);
      throw error;
    }
  },

  // Get candidate by ID
  getCandidateById: async (id) => {
    try {
      const response = await api.get(`/v1/company/candidates/${id}`);
      return response.data.data;
    } catch (error) {
      console.error('Error fetching candidate:', error);
      throw error;
    }
  },

  // Search candidates
  searchCandidates: async (query) => {
    try {
      const response = await api.get('/v1/company/candidates', {
        params: { search: query },
      });

      return response.data.data;
    } catch (error) {
      console.error('Error searching candidates:', error);
      throw error;
    }
  },

  // Filter candidates
  filterCandidates: async (filters = {}) => {
    try {
      const response = await api.get('/v1/company/candidates', {
        params: filters,
      });

      return response.data.data;
    } catch (error) {
      console.error('Error filtering candidates:', error);
      throw error;
    }
  },

  // Update candidate profile only
  updateCandidate: async (id, payload) => {
    try {
      // Status must be updated through updateCandidateStatus.
      const { status, ...profileFields } = payload || {};

      const response = await api.patch(
        `/v1/company/candidates/${id}`,
        profileFields
      );

      return response.data;
    } catch (error) {
      console.error('Error updating candidate:', error);
      throw error;
    }
  },

  // Update candidate status manually
  updateCandidateStatus: async (id, status) => {
    try {
      const validStatus = validateStatus(status);

      let response;

      if (validStatus === 'Shortlisted') {
        response = await api.patch(
          `/v1/company/candidates/${id}/shortlist`
        );
      } else if (validStatus === 'Rejected') {
        response = await api.patch(
          `/v1/company/candidates/${id}/reject`
        );
      } else {
        response = await api.patch(
          `/v1/company/candidates/${id}/movestage`,
          {
            stage: validStatus,
          }
        );
      }

      return response.data;
    } catch (error) {
      console.error('Error updating candidate status:', error);
      throw error;
    }
  },

  // Move candidate stage
  moveCandidateStage: async (id, payload) => {
    try {
      const validStatus = validateStatus(payload?.stage);

      const response = await api.patch(
        `/v1/company/candidates/${id}/movestage`,
        {
          ...payload,
          stage: validStatus,
        }
      );

      return response.data;
    } catch (error) {
      console.error('Error moving candidate stage:', error);
      throw error;
    }
  },

  // Export candidates as PDF
  exportCandidates: async (filters = {}) => {
    try {
      const response = await api.get(
        '/v1/company/candidates/export',
        {
          params: filters,
          responseType: 'blob',
        }
      );

      const url = window.URL.createObjectURL(
        new Blob([response.data], {
          type: 'application/pdf',
        })
      );

      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'candidates_list.pdf');

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error exporting candidates:', error);
      throw error;
    }
  },

  // Bulk Shortlist
  bulkShortlistCandidates: async (ids) => {
    try {
      const response = await api.patch(
        '/v1/company/candidates/bulk-shortlist',
        { ids }
      );

      return response.data;
    } catch (error) {
      console.error('Error bulk shortlisting candidates:', error);
      throw error;
    }
  },

  // Bulk Reject
  bulkRejectCandidates: async (ids) => {
    try {
      const response = await api.patch(
        '/v1/company/candidates/bulk-reject',
        { ids }
      );

      return response.data;
    } catch (error) {
      console.error('Error bulk rejecting candidates:', error);
      throw error;
    }
  },

  // Bulk Move Stage
  bulkMoveCandidatesStage: async (ids, payload) => {
    try {
      const validStatus = validateStatus(payload?.stage);
      const currentStage = getCurrentStage(validStatus);

      const response = await api.patch(
        '/v1/company/candidates/bulk-movestage',
        {
          ids,
          ...payload,
          current_stage: currentStage,
          stage: validStatus,
        }
      );

      return response.data;
    } catch (error) {
      console.error('Error bulk moving candidates stage:', error);
      throw error;
    }
  },
};
