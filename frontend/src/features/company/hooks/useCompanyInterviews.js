
import { useState, useEffect, useCallback } from "react";
import { interviewsService } from "../services/interviewsService";

const normalizeApiStatus = (value) => {
  const status = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

  const statusMap = {
    scheduled: "Scheduled",
    completed: "Completed",
    cancelled: "Cancelled",
    canceled: "Cancelled",
    no_show: "No Show",
  };

  return statusMap[status] || "Unknown";
};

const normalizeApiResult = (value) => {
  const result = String(value || "").trim().toUpperCase();

  if (result === "PASS") return "Pass";
  if (result === "FAIL") return "Fail";

  return null;
};

export const useCompanyInterviews = () => {
  const [interviews, setInterviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchInterviews = useCallback(async () => {
    try {
      setLoading(true);

      const data = await interviewsService.list();
      const list = Array.isArray(data) ? data : [];

      const formatted = list.map((item) => {
        const candidateName =
          item.candidateName || item.candidate_name || "Unknown Candidate";

        const initials = candidateName
          .split(" ")
          .filter(Boolean)
          .map((part) => part[0])
          .join("")
          .toUpperCase();

        const avatarClass = `avatar-${initials.toLowerCase() || "c"}`;

        let dateStr = "TBD";
        let timeStr = "TBD";

        if (item.scheduledAt || item.scheduled_at) {
          const date = new Date(item.scheduledAt || item.scheduled_at);

          if (!Number.isNaN(date.getTime())) {
            dateStr = date.toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            });

            timeStr = date.toLocaleTimeString("en-US", {
              hour: "2-digit",
              minute: "2-digit",
            });
          }
        }

        const round = item.round || "Technical Round 1";
        const roundLower = round.toLowerCase();

        const roundType = roundLower.includes("hr")
          ? "hr"
          : roundLower.includes("managerial")
          ? "managerial"
          : roundLower.includes("final") || roundLower.includes("culture")
          ? "final"
          : "technical";

        const attendanceValue = String(item.attendance || "")
          .trim()
          .toLowerCase();

        const attendanceLabel =
          attendanceValue === "present"
            ? "Present"
            : attendanceValue === "absent"
            ? "Absent"
            : "Pending";

        return {
          id: item.id,
          candidate: candidateName,
          initials: initials || "C",
          avatarClass,
          interviewer:
            item.interviewerName ||
            item.interviewer_name ||
            item.interviewer ||
            "Unassigned",
          date: dateStr,
          time: timeStr,
          scheduledAt: item.scheduledAt || item.scheduled_at,
          round,
          roundType,
          status: normalizeApiStatus(item.status),
          result: normalizeApiResult(item.result),
          attendance: attendanceLabel,
          meetingLink: item.meetingLink || item.meeting_link,
          feedback: item.feedback,
          applicationId: item.applicationId || item.application_id,
        };
      });

      setInterviews(formatted);
      setError(null);

      return formatted;
    } catch (err) {
      console.error("Error fetching interviews:", err);
      setError(
        err?.response?.data?.message || "Failed to load interviews"
      );
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInterviews().catch(() => {});
  }, [fetchInterviews]);

  const scheduleInterview = async (data) => {
    try {
      const response = await interviewsService.create(data);
      await fetchInterviews();
      return response;
    } catch (err) {
      console.error("Error scheduling interview:", err);
      throw err;
    }
  };

  const submitFeedback = async (id, feedbackText) => {
    try {
      const response = await interviewsService.submitFeedback(
        id,
        feedbackText
      );
      await fetchInterviews();
      return response;
    } catch (err) {
      console.error("Error submitting feedback:", err);
      throw err;
    }
  };

  const updateResult = async (id, result, attendance) => {
    try {
      const response = await interviewsService.updateResult(
        id,
        result,
        attendance
      );
      await fetchInterviews();
      return response;
    } catch (err) {
      console.error("Error updating interview result:", err);
      throw err;
    }
  };

  const updateInterview = async (id, data) => {
    try {
      console.log("Updating interview:", id, data);

      const response = await interviewsService.update(id, data);

      console.log("Interview update response:", response);

      await fetchInterviews();

      return response;
    } catch (err) {
      console.error("Error updating interview:", err);
      throw err;
    }
  };

  const deleteInterview = async (id) => {
    try {
      const response = await interviewsService.remove(id);
      await fetchInterviews();
      return response;
    } catch (err) {
      console.error("Error deleting interview:", err);
      throw err;
    }
  };

  const notifyCandidate = async (id) => {
    try {
      return await interviewsService.notifyCandidate(id);
    } catch (err) {
      console.error("Error notifying candidate:", err);
      throw err;
    }
  };

  return {
    interviews,
    loading,
    error,
    refreshInterviews: fetchInterviews,
    scheduleInterview,
    submitFeedback,
    updateResult,
    updateInterview,
    deleteInterview,
    notifyCandidate,
  };
};
