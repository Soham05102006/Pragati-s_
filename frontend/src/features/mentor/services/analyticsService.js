import api from "../../../services/api";

// Fallback data for offline resilience
const FALLBACK_GLOBAL = {
  context: {
    type: "global",
    title: "All Projects & Cohorts",
  },
  kpis: {
    submissionRate: 88,
    avgScore: 79,
    avgReviewTime: "3.6h",
    lateRate: 5,
    passRate: 86,
  },
  velocity: [45, 52, 68, 62, 78, 85, 74],
  insights: [
    {
      title: "Batch 12 Velocity High",
      description: "Batch 12 leads overall activity volume with an 88% on-time submission rate across all tracks.",
      color: "teal",
    },
    {
      title: "Enterprise Track Blockers",
      description: "HR Management System project has critical blocker issues requiring mentor intervention.",
      color: "red",
    },
    {
      title: "Curriculum Performance",
      description: "Architecture and Concurrency modules show the greatest score variance across student cohorts.",
      color: "purple",
    },
  ],
  teams: [
    { team: "Course LMS", overall: 84, architecture: 86, codeQuality: 90, status: "Passed" },
    { team: "HR Management System", overall: 58, architecture: 48, codeQuality: 60, status: "Reviewed" },
    { team: "Banking App Beta", overall: 92, architecture: 94, codeQuality: 92, status: "Passed" },
    { team: "AI Chatbot MVP", overall: 78, architecture: 82, codeQuality: 80, status: "Reviewed" },
    { team: "Healthcare Portal", overall: 48, architecture: 45, codeQuality: 52, status: "Failed" },
    { team: "E-Commerce Cloud", overall: 98, architecture: 98, codeQuality: 99, status: "Passed" },
  ],
  radar: {
    architecture: 84,
    codeQuality: 88,
    documentation: 80,
    testing: 76,
    problemSolving: 85,
  },
};

/**
 * Fetch context-aware analytics data matching selected filters
 * @param {Object} filters
 * @returns {Promise<Object>}
 */
export async function getAnalyticsData(filters = {}) {
  try {
    const params = new URLSearchParams();

    if (filters.contextType) {
      params.append("contextType", filters.contextType);
    }
    if (filters.projectId && filters.projectId !== "All Projects") {
      params.append("projectId", filters.projectId);
    }
    if (filters.menteeId && filters.menteeId !== "All Mentees") {
      params.append("menteeId", filters.menteeId);
    }
    if (filters.assessmentId && filters.assessmentId !== "All Assessments") {
      params.append("assessmentId", filters.assessmentId);
    }
    if (filters.period) {
      params.append("period", filters.period);
    }
    if (filters.batch && filters.batch !== "All Batches") {
      params.append("batch", filters.batch);
    }

    const response = await api.get(`/mentor/analytics?${params.toString()}`);
    if (response?.data?.success) {
      return response.data;
    }
    return response.data || FALLBACK_GLOBAL;
  } catch (error) {
    console.warn("⚠️ API getAnalyticsData error, falling back gracefully:", error.message);

    // If project was requested, return project-specific fallback if offline
    if (filters.projectId && filters.projectId !== "All Projects") {
      return {
        context: {
          type: "project",
          id: filters.projectId,
          title: filters.projectTitle || "Project Analytics",
        },
        kpis: {
          submissionRate: 84,
          avgScore: 82,
          avgReviewTime: "3.2h",
          lateRate: 4,
          passRate: 90,
        },
        velocity: [12, 18, 25, 20, 28, 32, 26],
        insights: [
          {
            title: `Project: ${filters.projectTitle || filters.projectId}`,
            description: "Showing performance and milestone analytics for this selected project.",
            color: "teal",
          },
        ],
        teams: [
          { team: "Milestone Deliverables", overall: 85, architecture: 82, codeQuality: 88, status: "Passed" },
        ],
        radar: {
          architecture: 82,
          codeQuality: 86,
          documentation: 80,
          testing: 78,
          problemSolving: 85,
        },
      };
    }

    // If mentee was requested
    if (filters.menteeId && filters.menteeId !== "All Mentees") {
      return {
        context: {
          type: "mentee",
          id: filters.menteeId,
          name: filters.menteeName || "Mentee Analytics",
        },
        kpis: {
          submissionRate: 90,
          avgScore: 88,
          avgReviewTime: "2.4h",
          lateRate: 5,
          passRate: 95,
        },
        velocity: [5, 4, 6, 5, 7, 8, 6],
        insights: [
          {
            title: `Mentee: ${filters.menteeName || filters.menteeId}`,
            description: "Personalized completion trajectory and module performance.",
            color: "teal",
          },
        ],
        teams: [
          { team: "Core Track Modules", overall: 88, architecture: 85, codeQuality: 90, status: "Passed" },
        ],
        radar: {
          architecture: 85,
          codeQuality: 92,
          documentation: 88,
          testing: 80,
          problemSolving: 90,
        },
      };
    }

    return FALLBACK_GLOBAL;
  }
}

/**
 * Fetch available filter options (projects, mentees, assessments, batches)
 */
export async function getAnalyticsEntities() {
  try {
    const response = await api.get("/mentor/analytics/entities");
    if (response?.data?.success && response?.data?.data) {
      return response.data.data;
    }
  } catch (error) {
    console.warn("⚠️ API getAnalyticsEntities failed, using standard entities fallback:", error.message);
  }

  return {
    projects: [
      { id: "proj-1", title: "Course LMS" },
      { id: "proj-2", title: "HR Management System" },
      { id: "proj-3", title: "AI Chatbot MVP" },
      { id: "proj-4", title: "Banking App Beta" },
      { id: "proj-5", title: "Healthcare Telemedicine Portal" },
      { id: "proj-6", title: "E-Commerce Microservices" },
    ],
    mentees: [
      { id: 1, name: "Rahul Sharma" },
      { id: 2, name: "Priya Singh" },
      { id: 3, name: "Kiran Kumar" },
      { id: 4, name: "Amit Singh" },
    ],
    assessments: [
      { id: 1, title: "MERN Stack Screening Test" },
      { id: 2, title: "DSA Coding Round" },
      { id: 3, title: "SM-07 Assessment Types Demo" },
    ],
    batches: ["All Batches", "Batch 12", "Batch 9", "Batch 15"],
  };
}