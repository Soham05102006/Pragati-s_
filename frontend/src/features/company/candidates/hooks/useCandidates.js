
import { useState, useEffect, useCallback, useRef } from 'react';
import { candidateService } from '../services/candidateService';

// Normalize status received from API.
// "Selected" is displayed as "Selection".
const normalizeCandidate = (candidate) => {
  if (!candidate) return candidate;

  const status = String(candidate.status || '').trim().toLowerCase();

  return {
    ...candidate,
    status: status === 'selected' ? 'Selection' : candidate.status,
  };
};

export const useCandidates = () => {
  const [candidates, setCandidates] = useState([]);
  const [allCandidates, setAllCandidates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);

  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    totalItems: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: false,
  });

  const [filters, setFilters] = useState({
    search: '',
    status: '',
    college: '',
    role: '',
    skills: '',
    gpa: '',
    location: '',
    assessmentScore: '',
  });

  // Prevent older API responses from replacing newer data.
  const candidatesRequestId = useRef(0);
  const allCandidatesRequestId = useRef(0);

  // Fetch filtered and paginated candidates.
  const fetchCandidates = useCallback(async () => {
    const requestId = ++candidatesRequestId.current;

    try {
      setLoading(true);

      const data = await candidateService.getAllCandidates({
        ...filters,
        page: currentPage,
        limit: itemsPerPage,
      });

      if (requestId !== candidatesRequestId.current) return;

      setCandidates(
        (data?.candidates || []).map(normalizeCandidate)
      );

      setPagination(
        data?.pagination || {
          page: currentPage,
          limit: itemsPerPage,
          totalItems: 0,
          totalPages: 0,
          hasNextPage: false,
          hasPreviousPage: false,
        }
      );

      setError(null);
    } catch (err) {
      if (requestId === candidatesRequestId.current) {
        setError('Failed to fetch candidates');
        console.error('Fetch candidates error:', err);
      }
    } finally {
      if (requestId === candidatesRequestId.current) {
        setLoading(false);
      }
    }
  }, [filters, currentPage, itemsPerPage]);

  // Fetch all candidates for statistics and filters.
  const fetchAllCandidates = useCallback(async () => {
    const requestId = ++allCandidatesRequestId.current;

    try {
      const data = await candidateService.getAllCandidates({
        limit: 1000,
        page: 1,
      });

      if (requestId !== allCandidatesRequestId.current) return;

      setAllCandidates(
        (data?.candidates || []).map(normalizeCandidate)
      );
    } catch (err) {
      console.error('Failed to fetch all candidates:', err);
    }
  }, []);

  // Refresh both candidate lists.
  const refreshCandidates = useCallback(async () => {
    await Promise.all([
      fetchCandidates(),
      fetchAllCandidates(),
    ]);
  }, [fetchCandidates, fetchAllCandidates]);

  useEffect(() => {
    fetchCandidates();
  }, [fetchCandidates]);

  useEffect(() => {
    fetchAllCandidates();
  }, [fetchAllCandidates]);

  // Get unique values for filters.
  const getUniqueValues = useCallback((key) => {
    const list = allCandidates.length > 0
      ? allCandidates
      : candidates;

    return [
      ...new Set(
        list.map((candidate) => candidate[key]).filter(Boolean)
      ),
    ].sort();
  }, [allCandidates, candidates]);

  // Update filters.
  const updateFilter = useCallback((key, value) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
    }));

    setCurrentPage(1);
  }, []);

  // Reset filters.
  const resetFilters = useCallback(() => {
    setFilters({
      search: '',
      status: '',
      college: '',
      role: '',
      skills: '',
      gpa: '',
      location: '',
      assessmentScore: '',
    });

    setCurrentPage(1);
  }, []);

  // Manually update candidate status.
  const updateCandidateStatus = useCallback(async (id, status) => {
    try {
      await candidateService.updateCandidateStatus(id, status);

      await refreshCandidates();

      setError(null);
    } catch (err) {
      setError('Failed to update candidate status');
      console.error('Update candidate status error:', err);
      throw err;
    }
  }, [refreshCandidates]);

  // Update candidate profile.
  // Status API is called only if the status actually changes.
  const updateCandidate = useCallback(async (
    id,
    updatedFields,
    originalStatus
  ) => {
    try {
      const { status, ...profileFields } = updatedFields;

      // Update profile details without changing status.
      await candidateService.updateCandidate(id, profileFields);

      // Update status only when user manually changes it.
      if (
        status &&
        status.trim().toLowerCase() !==
        String(originalStatus || '').trim().toLowerCase()
      ) {
        await candidateService.updateCandidateStatus(id, status);
      }

      await refreshCandidates();

      setError(null);
    } catch (err) {
      setError('Failed to update candidate details');
      console.error('Update candidate error:', err);
      throw err;
    }
  }, [refreshCandidates]);

  // Export candidates.
  const exportCandidates = useCallback(async () => {
    try {
      await candidateService.exportCandidates(filters);
    } catch (err) {
      setError('Failed to export candidates list');
      console.error('Export candidates error:', err);
      throw err;
    }
  }, [filters]);

  // Bulk shortlist.
  const bulkShortlistCandidates = useCallback(async (ids) => {
    try {
      setLoading(true);

      await candidateService.bulkShortlistCandidates(ids);
      await refreshCandidates();

      setError(null);
    } catch (err) {
      setError('Failed to bulk shortlist candidates');
      console.error('Bulk shortlist error:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [refreshCandidates]);

  // Bulk reject.
  const bulkRejectCandidates = useCallback(async (ids) => {
    try {
      setLoading(true);

      await candidateService.bulkRejectCandidates(ids);
      await refreshCandidates();

      setError(null);
    } catch (err) {
      setError('Failed to bulk reject candidates');
      console.error('Bulk reject error:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [refreshCandidates]);

  // Bulk move candidate stage.
  const bulkMoveCandidatesStage = useCallback(async (ids, status) => {
    try {
      setLoading(true);

      let currentStage = 'screening';

      if (status === 'Shortlisted') {
        currentStage = 'shortlist';
      } else if (status === 'Assessment') {
        currentStage = 'screening';
      } else if (status === 'Interview') {
        currentStage = 'interviews';
      } else if (status === 'Training') {
        currentStage = 'training';
      } else if (
        status === 'Selection' ||
        status === 'Offered' ||
        status === 'Rejected'
      ) {
        currentStage = 'selection';
      }

      await candidateService.bulkMoveCandidatesStage(ids, {
        current_stage: currentStage,
        stage: status,
      });

      await refreshCandidates();

      setError(null);
    } catch (err) {
      setError('Failed to bulk move candidates stage');
      console.error('Bulk move stage error:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [refreshCandidates]);

  return {
    candidates,
    allCandidates,
    loading,
    error,
    filters,

    updateFilter,
    resetFilters,
    updateCandidateStatus,
    updateCandidate,
    exportCandidates,

    bulkShortlistCandidates,
    bulkRejectCandidates,
    bulkMoveCandidatesStage,

    getUniqueValues,

    currentPage,
    setCurrentPage,
    pagination,

    totalCandidates: pagination.totalItems,
  };
};
