import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getEligibleStudents,
  getNominations,
  nominateStudent as nominateStudentService,
  bulkNominateStudents as bulkNominateService,
  bulkShortlistStudents as bulkShortlistService,
  updateNomination as updateNominationService,
  removeNomination as removeNominationService,
} from "../services/studentNominationService";
import {
  validateNomination,
  validateDuplicateNomination,
  validateEditNomination,
} from "../validations/studentNominationValidation";

// ─── Query Keys Definition ───────────────────────────────────────────────────
export const nominationQueryKeys = {
  all: ["nominations"],
  eligible: (driveId, params) => ["nominations", "eligible", driveId || "global", params],
  nominated: (driveId, params) => ["nominations", "nominated", driveId || "global", params],
};

// ─── Normalizer Helpers ──────────────────────────────────────────────────────
const normaliseEligible = (s) => ({
  ...s,
  id: s.id || s.student_id,
  student_id: s.student_id || s.id,
  name: s.name || `${s.first_name || ""} ${s.last_name || ""}`.trim() || "—",
  enrollmentNo: s.enrollment_no || s.enrollmentNo || "—",
  placementStatus: s.placement_status || s.status || "Eligible",
  company: s.company_name || s.company || "—",
  status: s.status || "Eligible",
  alreadyNominated: Boolean(s.already_nominated),
  timeline: {
    nominated: s.nomination_date
      ? new Date(s.nomination_date).toLocaleDateString("en-IN")
      : "—",
  },
});

const normaliseNomination = (n) => {
  const normDate = (d) => {
    if (!d) return null;
    const parsed = new Date(d);
    return !isNaN(parsed.getTime()) ? parsed.toLocaleDateString("en-IN") : String(d);
  };
  const nomDate = normDate(n.nomination_date || n.nominated_at || n.created_at) || "—";
  const updatedDate = normDate(n.updated_at) || nomDate;
  const isWaiting = n.status === "Waiting" || n.status === "Nominated" || n.status === "Pending" || n.status === "Shortlisted" || n.status === "Selected";
  const isShortlisted = n.status === "Shortlisted" || n.status === "Selected";
  const isSelected = n.status === "Selected";
  const isRejected = n.status === "Rejected";

  return {
    ...n,
    id: n.id,
    student_id: n.student_id || n.studentId,
    name: n.student_name || n.name || `${n.first_name || ""} ${n.last_name || ""}`.trim() || "—",
    enrollmentNo: n.enrollment_no || n.enrollmentNo || "—",
    company: n.company || n.company_name || "—",
    status: n.status || "PENDING",
    timeline: {
      nominated: nomDate,
      waiting: isWaiting ? updatedDate : "Pending",
      shortlisted: isShortlisted ? (normDate(n.shortlisted_at) || updatedDate) : "Pending",
      selected: isSelected ? (normDate(n.selected_at) || updatedDate) : "Pending",
      rejected: isRejected ? (normDate(n.rejected_at) || updatedDate) : "Pending",
    },
  };
};

/**
 * Custom React Query Hook for Student Nomination & Shortlisting Workflows
 * 
 * @param {string|number|null} selectedDriveId - ID of active placement drive
 * @param {Object} queryParams - Filters and pagination params ({ page, limit, search })
 */
const useStudentNomination = (selectedDriveId = null, queryParams = {}) => {
  const queryClient = useQueryClient();

  // Helper to invalidate all nomination & eligible query caches
  const invalidateNominationQueries = () => {
    queryClient.invalidateQueries({ queryKey: nominationQueryKeys.all });
    queryClient.invalidateQueries({ queryKey: ["nominationStatistics"] });
  };

  const combinedParams = { ...queryParams, ...(selectedDriveId ? { driveId: selectedDriveId } : {}) };

  // ─── 1. Fetch Eligible Students Query ─────────────────────────────────────
  const eligibleQuery = useQuery({
    queryKey: nominationQueryKeys.eligible(selectedDriveId, queryParams),
    queryFn: async () => {
      const res = await getEligibleStudents(combinedParams);
      return {
        data: (res.data || []).map(normaliseEligible),
        pagination: res.pagination || null,
      };
    },
  });

  // ─── 2. Fetch Nominated Students Query ────────────────────────────────────
  const nominatedQuery = useQuery({
    queryKey: nominationQueryKeys.nominated(selectedDriveId, queryParams),
    queryFn: async () => {
      const res = await getNominations(combinedParams);
      return {
        data: (res.data || []).map(normaliseNomination),
        pagination: res.pagination || null,
      };
    },
  });

  // ─── 3. Single / Bulk Nominate Mutation ──────────────────────────────────
  const nominateStudentMutation = useMutation({
    mutationFn: async (studentData) => {
      const rawCompanyId = studentData.company_id ?? studentData.companyId;
      const parsedCompanyId = Number(rawCompanyId);
      const validCompanyId =
        Number.isInteger(parsedCompanyId) && parsedCompanyId > 0 ? parsedCompanyId : undefined;

      const rawDriveId = selectedDriveId || studentData.driveId || studentData.drive_id;
      const normalizedDriveId =
        rawDriveId !== undefined && rawDriveId !== null && String(rawDriveId).trim() !== ""
          ? String(rawDriveId).trim().startsWith("rec_")
            ? String(rawDriveId).trim()
            : Number(rawDriveId) || undefined
          : undefined;

      const payload = {
        studentId: Number(studentData.student_id || studentData.studentId),
        student_id: Number(studentData.student_id || studentData.studentId),
        ...(validCompanyId ? { companyId: validCompanyId, company_id: validCompanyId } : {}),
        companyName: studentData.company_name || studentData.companyName || studentData.company,
        company_name: studentData.company_name || studentData.companyName || studentData.company,
        role: studentData.role,
        package: studentData.package,
        ...(normalizedDriveId !== undefined
          ? { driveId: normalizedDriveId, drive_id: normalizedDriveId }
          : {}),
        minCgpa: studentData.minCgpa ? Number(studentData.minCgpa) : undefined,
        remarks: studentData.remarks || "",
      };
      return await nominateStudentService(payload);
    },
    onSuccess: () => {
      invalidateNominationQueries();
    },
  });

  // ─── 4. Update Nomination Mutation ───────────────────────────────────────
  const updateNominationMutation = useMutation({
    mutationFn: async ({ nominationId, formData }) => {
      return await updateNominationService(nominationId, formData);
    },
    onSuccess: () => {
      invalidateNominationQueries();
    },
  });

  // ─── 5. Remove Nomination Mutation ───────────────────────────────────────
  const removeNominationMutation = useMutation({
    mutationFn: async (nominationId) => {
      return await removeNominationService(nominationId);
    },
    onMutate: async (nominationId) => {
      await queryClient.cancelQueries({ queryKey: ["nominations", "nominated"] });
      const previous = queryClient.getQueriesData({ queryKey: ["nominations", "nominated"] });
      queryClient.setQueriesData({ queryKey: ["nominations", "nominated"] }, (old) =>
        old?.data
          ? { ...old, data: old.data.filter((n) => String(n.id) !== String(nominationId)) }
          : old
      );
      return { previous };
    },
    onError: (_err, _id, ctx) => {
      ctx?.previous?.forEach(([key, data]) => queryClient.setQueryData(key, data));
    },
    onSettled: () => {
      invalidateNominationQueries();
    },
  });

  // ─── Consumer Wrapper Methods ──────────────────────────────────────────────

  const nominateStudent = async (studentData) => {
    const validation = validateNomination(studentData);
    if (!validation.isValid) return validation;

    const targetStudentId = studentData.student_id || studentData.studentId;
    const duplicate = validateDuplicateNomination(
      targetStudentId,
      nominatedQuery.data?.data || [],
      {
        companyId: studentData.company_id || studentData.companyId || null,
        companyName: studentData.company_name || studentData.companyName || studentData.company || "",
        driveId: selectedDriveId || studentData.driveId || studentData.drive_id || null,
      }
    );

    if (duplicate.isDuplicate) {
      return { isValid: false, errors: { student: duplicate.message } };
    }

    try {
      const res = await nominateStudentMutation.mutateAsync(studentData);
      return { isValid: true, data: res.data, message: res.message };
    } catch (err) {
      return {
        isValid: false,
        errors: { service: err.message || "Unable to complete nomination." },
      };
    }
  };

  const updateNomination = async (nominationId, formData, originalData) => {
    const validation = validateEditNomination(formData, originalData);
    if (!validation.isValid) return validation;

    try {
      const res = await updateNominationMutation.mutateAsync({
        nominationId,
        formData,
      });
      return { isValid: true, data: res.data, message: res.message };
    } catch (err) {
      return {
        isValid: false,
        errors: { service: err.message || "Unable to update nomination." },
      };
    }
  };

  const removeNomination = async (nominationId) => {
    try {
      const res = await removeNominationMutation.mutateAsync(nominationId);
      return res;
    } catch (err) {
      return {
        success: false,
        message: err.message || "Unable to remove nomination.",
      };
    }
  };

  const bulkNominate = async (studentIds, additionalData = {}) => {
    try {
      const res = await bulkNominateService({
        studentIds,
        student_ids: studentIds,
        driveId: selectedDriveId,
        drive_id: selectedDriveId,
        ...additionalData,
      });
      invalidateNominationQueries();
      return { success: true, data: res.data, message: res.message };
    } catch (err) {
      return {
        success: false,
        message: err.message || "Unable to complete bulk nomination.",
      };
    }
  };

  const bulkShortlist = async (studentIds, additionalData = {}) => {
    try {
      const res = await bulkShortlistService({
        studentIds,
        driveId: selectedDriveId,
        ...additionalData,
      });
      invalidateNominationQueries();
      return { success: true, data: res.data, message: res.message };
    } catch (err) {
      return {
        success: false,
        message: err.message || "Unable to complete bulk shortlist.",
      };
    }
  };

  // Loading & Error composite state
  const loading =
    eligibleQuery.isLoading ||
    nominatedQuery.isLoading ||
    (eligibleQuery.isFetching && !eligibleQuery.data) ||
    (nominatedQuery.isFetching && !nominatedQuery.data) ||
    nominateStudentMutation.isPending ||
    updateNominationMutation.isPending;

  const error = eligibleQuery.error?.message || nominatedQuery.error?.message || null;

  return {
    // Data lists
    eligibleStudents: eligibleQuery.data?.data || [],
    eligiblePagination: eligibleQuery.data?.pagination || null,
    nominatedStudents: nominatedQuery.data?.data || [],
    nominatedPagination: nominatedQuery.data?.pagination || null,

    // Loading & Error States
    loading,
    isFetching: eligibleQuery.isFetching || nominatedQuery.isFetching,
    error,

    // Action Methods
    nominateStudent,
    bulkNominate,
    bulkShortlist,
    updateNomination,
    removeNomination,

    // Query Refetch Trigger
    refreshData: invalidateNominationQueries,
  };
};

export default useStudentNomination;