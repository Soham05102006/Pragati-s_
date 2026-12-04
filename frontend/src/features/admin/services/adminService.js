import api from "../../../services/api";

// Use the shared axios client from src/services/api.js
const API = api;
const pendingDashboardGets = new Map();

const coalesceDashboardGet = (key, fetcher) => {
  if (pendingDashboardGets.has(key)) {
    return pendingDashboardGets.get(key);
  }
  const promise = Promise.resolve()
    .then(fetcher)
    .finally(() => {
      pendingDashboardGets.delete(key);
    });
  pendingDashboardGets.set(key, promise);
  return promise;
};

const getConfig = () => ({
  headers: {
    Authorization: `Bearer ${localStorage.getItem("token") || ""}`,
  },
});



export const getAdminProfile = async () => {
  const response = await API.get("/api/v1/admin/profile", getConfig());
  return response.data?.profile || response.data;
};

export const updateAdminProfile = async (profileData) => {
  const response = await API.put("/api/v1/admin/profile", profileData, getConfig());
  return response.data?.profile || response.data;
};

export const requestAdminEmailChangeOtp = async ({ newEmail, currentPassword }) => {
  const response = await API.post(
    "/api/v1/admin/profile/email-otp",
    { newEmail, currentPassword },
    getConfig()
  );
  return response.data;
};

export const getStudentById = async (id) => {
  try {
    const response = await API.get(`/api/v1/admin/students/${id}`);

    return response.data;
  } catch (error) {
    throw error;
  }
};

export const getStudentProgress = async (id) => {
  try {
    const response = await API.get(`/api/v1/admin/students/${id}/progress`);

    return response.data;
  } catch (error) {
    throw error;
  }
};

export const getStudents = async (params = {}) => {
  try {
    const response = await API.get("/api/v1/admin/students", { params });
    return response.data;
  } catch (error) {
    console.error("Error fetching students:", error);
    throw error;
  }
};

export const verifyStudent = async (studentId) => {
  try {
    const response = await API.patch(
      `/api/v1/admin/students/${studentId}/verify`,
    );
    return response.data;
  } catch (error) {
    console.error("Error verifying student:", error);
    throw error;
  }
};

export const blockStudent = async (studentId, reason) => {
  try {
    const response = await API.patch(
      `/api/v1/admin/students/${studentId}/block`,
      { reason },
    );
    return response.data;
  } catch (error) {
    console.error("Error blocking student:", error);
    throw error;
  }
};

export const unblockStudent = async (studentId) => {
  try {
    const response = await API.patch(
      `/api/v1/admin/students/${studentId}/unblock`,
    );
    return response.data;
  } catch (error) {
    console.error("Error unblocking student:", error);
    throw error;
  }
};

export const resetStudentPassword = async (studentId) => {
  try {
    const response = await API.post(
      `/api/v1/admin/students/${studentId}/reset-pw`,
    );
    return response.data;
  } catch (error) {
    console.error("Error resetting password:", error);
    throw error;
  }
};

export const exportStudents = async (params = {}) => {
  try {
    const response = await API.get("/api/v1/admin/students/export", {
      params,
      responseType: "blob",
    });

    return response.data;
  } catch (error) {
    console.error("Error exporting students:", error);
    throw error;
  }
};

export const adminService = {

  async getTrainingAnalytics(programId) {
    const response = await API.get(
      `/api/v1/admin/courses/${programId}/analytics`,
      getConfig(),
    );
    return response.data;
  },

  async createTrainingProgram(payload) {
    const response = await API.post(
      "/api/v1/admin/courses",
      payload,
      getConfig(),
    );
    return response.data;
  },

  async getTrainingPrograms() {
    const response = await API.get("/api/v1/admin/courses", getConfig());
    return response.data;
  },

  _mentorsCache: null,
  _mentorsCacheTime: 0,
  async getMentors(forceRefresh = false) {
    const now = Date.now();
    if (!forceRefresh && this._mentorsCache && (now - this._mentorsCacheTime < 60000)) {
      return this._mentorsCache;
    }
    const response = await API.get("/api/v1/admin/courses/mentors", getConfig());
    const data = response.data?.data || [];
    this._mentorsCache = data;
    this._mentorsCacheTime = now;
    return data;
  },

  async getTrainingProgramById(programId) {

    const response = await API.get(
      `/api/v1/admin/courses/${programId}`,
      getConfig(),
    );

    return response.data;
  },

  async updateTrainingProgram(programId, payload) {
    const response = await API.put(
      `/api/v1/admin/courses/${programId}`,
      payload,
      getConfig(),
    );

    return response.data;
  },

  async updateTrainingProgramStatus(programId, status) {
    const response = await API.put(
      `/api/v1/admin/courses/${programId}/status`,
      { status },
      getConfig(),
    );

    return response.data;
  },

  async assignMentor(programId, mentorId) {
    const response = await API.patch(
      `/api/v1/admin/courses/${programId}/assign-mentor`,
      { mentorId },
      getConfig(),
    );

    return response.data;
  },

  async archiveTrainingProgram(programId) {
    const response = await API.delete(
      `/api/v1/admin/courses/${programId}`,
      getConfig(),
    );

    return response.data;
  },

  async addModule(programId, moduleData) {
    const response = await API.post(
      `/api/v1/admin/courses/${programId}/modules`,
      moduleData,
      getConfig(),
    );

    return response.data;
  },

  async updateModule(programId, moduleId, payload) {
    const response = await API.put(
      `/api/v1/admin/courses/${programId}/modules/${moduleId}`,
      payload,
      getConfig(),
    );

    return response.data;
  },

  async deleteModule(programId, moduleId) {
    const response = await API.delete(
      `/api/v1/admin/courses/${programId}/modules/${moduleId}`,
      getConfig(),
    );

    return response.data;
  },
};

//For college needing recruitment
export const getNeedsRecruitment = async () => {
  const response = await API.get("/api/v1/admin/colleges/needs-recruitment", getConfig());
  const colleges = response.data?.colleges ?? (Array.isArray(response.data) ? response.data : []);
  return { colleges };
};

//To fetch rankings of college
export const getCollegeRankings = async () => {
  const response = await API.get("/api/v1/admin/colleges/rankings", getConfig());
  const rankings = response.data?.rankings ?? (Array.isArray(response.data) ? response.data : []);
  return { rankings };
};

export const approveCollege = async (id) => {
  try {
    const response = await API.put(`/api/v1/admin/colleges/${id}/approve`);
    return response.data;
  } catch (error) {
    console.log(error);
    throw error;
  }
};

export const rejectCollege = async (id, reason) => {
  try {
    const response = await API.put(`/api/v1/admin/colleges/${id}/reject`, {
      reason,
    });
    return response.data;
  } catch (error) {
    console.log(error);

    throw error;
  }
};

export const suspendCollege = async (id, reason) => {
  try {
    const response = await API.put(`/api/v1/admin/colleges/${id}/suspend`, {
      reason,
    });
    return response.data;
  } catch (error) {
    console.log(error);

    throw error;
  }
};
export const fetchDashboardStats = async () => {
  return coalesceDashboardGet("dashboard:stats", async () => {
    const response = await API.get("/api/v1/admin/dashboard/stats", getConfig());
    return response.data;
  });
};

export const fetchDashboardFunnel = async () => {
  return coalesceDashboardGet("dashboard:funnel", async () => {
    const response = await API.get("/api/v1/admin/dashboard/funnel", getConfig());
    return response.data;
  });
};

export const fetchCompanyStats = async () => {
  return coalesceDashboardGet("dashboard:company-stats", async () => {
    const response = await API.get(
      "/api/v1/admin/dashboard/company-stats",
      getConfig(),
    );
    return response.data;
  });
};

export const fetchCollegePerformance = async () => {
  const response = await API.get(
    "/api/v1/admin/dashboard/college-performance",
    getConfig(),
  );
  return response.data;
};

export const fetchExtendedAnalytics = async (range = 'all') => {
  const response = await API.get(`/api/v1/admin/dashboard/analytics?range=${range}`, getConfig());
  return response.data;
};

export const fetchActivityFeed = async () => {
  const response = await API.get(
    "/api/v1/admin/dashboard/activity-feed",
    getConfig(),
  );
  return response.data;
};

export const PIPELINE_STAGES = [
  "application",
  "screening",
  "training",
  "shortlist",
  "interviews",
  "selection",
];

export const createDrive = async (driveData) => {
  const response = await API.post(
    "/api/v1/admin/drives",
    driveData,
    getConfig()
  );
  return response.data;
};

export const getDriveById = async (driveId) => {
  const response = await API.get(
    `/api/v1/admin/drives/${driveId}`,
    getConfig(),
  );
  return response.data;
};

export const getCandidates = async (driveId) => {
  const response = await API.get(
    `/api/v1/admin/drives/${driveId}/candidates`,
    getConfig(),
  );
  return response.data;
};

export const advanceDrive = async (driveId) => {
  const response = await API.patch(
    `/api/v1/admin/drives/${driveId}/advance`,
    {},
    getConfig(),
  );
  return response.data;
};

export const freezeDrive = async (driveId) => {
  const response = await API.patch(
    `/api/v1/admin/drives/${driveId}/freeze`,
    {},
    getConfig(),
  );
  return response.data;
};

export const unfreezeDrive = async (driveId) => {
  const response = await API.patch(
    `/api/v1/admin/drives/${driveId}/unfreeze`,
    {},
    getConfig(),
  );
  return response.data;
};

export const moveCandidate = async (driveId, payload) => {
  const response = await API.patch(
    `/api/v1/admin/drives/${driveId}/move-candidate`,
    payload,
    getConfig(),
  );
  return response.data;
};

export const shortlistCandidates = async (driveId, payload) => {
  const response = await API.patch(
    `/api/v1/admin/drives/${driveId}/shortlist`,
    payload,
    getConfig(),
  );
  return response.data;
};

export const assignTest = async (driveId, payload) => {
  const response = await API.post(
    `/api/v1/admin/drives/${driveId}/assign-test`,
    payload,
    getConfig(),
  );
  return response.data;
};

export const assignCourse = async (driveId, payload) => {
  const response = await API.post(
    `/api/v1/admin/drives/${driveId}/assign-course`,
    payload,
    getConfig(),
  );
  return response.data;
};

export const updateDrive = async (driveId, payload) => {
  const response = await API.put(
    `/api/v1/admin/drives/${driveId}`,
    payload,
    getConfig(),
  );
  return response.data;
};

const getToken = () => localStorage.getItem("token");

export const getAssessmentById = async (assessmentId) => {
  const response = await API.get(`/api/v1/admin/assessments/${assessmentId}`, {
    headers: {
      Authorization: `Bearer ${getToken()}`,
    },
  });

  return response.data;
};

export const addQuestion = async (assessmentId, payload) => {
  const response = await API.post(
    `/api/v1/admin/assessments/${assessmentId}/questions`,
    payload,
    {
      headers: {
        Authorization: `Bearer ${getToken()}`,
      },
    },
  );

  return response.data;
};

export const updateQuestion = async (assessmentId, questionId, payload) => {
  const response = await API.put(
    `/api/v1/admin/assessments/${assessmentId}/questions/${questionId}`,
    payload,
    {
      headers: {
        Authorization: `Bearer ${getToken()}`,
      },
    },
  );

  return response.data;
};

export const deleteQuestion = async (assessmentId, questionId) => {
  const response = await API.delete(
    `/api/v1/admin/assessments/${assessmentId}/questions/${questionId}`,
    {
      headers: {
        Authorization: `Bearer ${getToken()}`,
      },
    },
  );

  return response.data;
};

export const publishAssessment = async (assessmentId) => {
  const response = await API.patch(
    `/api/v1/admin/assessments/${assessmentId}/publish`,
    {},
    {
      headers: {
        Authorization: `Bearer ${getToken()}`,
      },
    },
  );

  return response.data;
};

export const getDrives = async (params = {}) => {
  const response = await API.get("/api/v1/admin/drives", {
    params: {
      limit: 500,
      ...params,
    },
    headers: {
      Authorization: `Bearer ${getToken()}`,
    },
  });

  return response.data;
};

export const assignAssessment = async (assessmentId, payloadOrDriveId) => {
  let driveId = null;
  if (typeof payloadOrDriveId === "object" && payloadOrDriveId !== null) {
    driveId = payloadOrDriveId.driveId || payloadOrDriveId.id;
  } else {
    driveId = payloadOrDriveId;
  }

  const cleanAssessmentId = typeof assessmentId === "string"
    ? parseInt(assessmentId.replace("assess_", ""), 10) || assessmentId
    : assessmentId;
  const cleanDriveId = typeof driveId === "string"
    ? parseInt(driveId.replace("drive_", ""), 10) || driveId
    : driveId;

  try {
    const response = await API.post(
      `/api/v1/admin/drives/${cleanDriveId}/assign-test`,
      { testId: cleanAssessmentId, assessmentId: cleanAssessmentId },
      {
        headers: {
          Authorization: `Bearer ${getToken()}`,
        },
      }
    );
    return response.data;
  } catch (driveErr) {
    const response = await API.post(
      `/api/v1/admin/assessments/${cleanAssessmentId}/assign`,
      { driveId: cleanDriveId },
      {
        headers: {
          Authorization: `Bearer ${getToken()}`,
        },
      }
    );
    return response.data;
  }
};

// Mentor Management APIs

export const getMentors = async (params = {}) => {
  const response = await API.get("/api/v1/admin/mentors", { params });
  return response.data;
};

export const getMentorById = async (mentorId) => {
  const response = await API.get(`/api/v1/admin/mentors/${mentorId}`);
  return response.data;
};

export const getMentorPerformance = async (mentorId) => {
  const response = await API.get(`/api/v1/admin/mentors/${mentorId}/performance`);
  return response.data;
};

export const createMentor = async (mentorData) => {
  const response = await API.post("/api/v1/admin/mentors", mentorData);
  return response.data;
};

export const assignMentorToBatch = async (mentorId, assignmentData) => {
  const payload = typeof assignmentData === "object" ? assignmentData : { batchId: assignmentData };
  const response = await API.patch(`/api/v1/admin/mentors/${mentorId}/assign`, payload);
  return response.data;
};

export const assignMentor = assignMentorToBatch;

export const replaceMentorAssignment = async (mentorId, replaceData) => {
  const response = await API.patch(`/api/v1/admin/mentors/${mentorId}/replace`, replaceData);
  return response.data;
};

export const replaceMentor = replaceMentorAssignment;

export const toggleMentorStatus = async (mentorId, isActive) => {
  const response = await API.patch(`/api/v1/admin/mentors/${mentorId}/status`, {
    isActive,
  });
  return response.data;
};

export const removeMentor = async (mentorId) => {
  const response = await API.delete(`/api/v1/admin/mentors/${mentorId}`);
  return response.data;
};

export const deleteMentor = removeMentor;
/* ===========================================
   Disputes
=========================================== */

export const getDisputes = async (params = {}) => {
  const response = await API.get(
    "/api/v1/admin/disputes",
    {
      ...getConfig(),
      params,
    }
  );

  return response.data;
};

export const getDisputeById = async (id) => {
  const response = await API.get(
    `/api/v1/admin/disputes/${id}`,
    getConfig()
  );

  return response.data;
};

export const reviewDispute = async (id) => {
  const response = await API.patch(
    `/api/v1/admin/disputes/${id}/review`,
    {},
    getConfig()
  );

  return response.data;
};

export const resolveDispute = async (id, resolution) => {
  const response = await API.patch(
    `/api/v1/admin/disputes/${id}/resolve`,
    { resolution },
    getConfig()
  );

  return response.data;
};

export const escalateDispute = async (id, reason) => {
  const response = await API.patch(
    `/api/v1/admin/disputes/${id}/escalate`,
    { reason },
    getConfig()
  );

  return response.data;
};

export const addDisputeNote = async (id, note) => {
  const response = await API.post(
    `/api/v1/admin/disputes/${id}/notes`,
    { note },
    getConfig()
  );

  return response.data;
};

// =========================
// Notification APIs
// =========================

export const sendNotification = async (payload) => {
  const response = await API.post(
    "/api/v1/admin/notifications/send",
    payload,
    getConfig(),
  );
  return response.data;
};

export const searchNotificationUsers = async ({ q, role = "all" }) => {
  const response = await API.get("/api/v1/admin/notifications/users/search", {
    ...getConfig(),
    params: { q, role },
  });
  return response.data?.users || [];
};

export const scheduleNotification = async (payload) => {
  const response = await API.post(
    "/api/v1/admin/notifications/schedule",
    payload,
    getConfig(),
  );
  return response.data;
};

export const getNotificationTemplates = async () => {
  const response = await API.get(
    "/api/v1/admin/notifications/templates",
    getConfig(),
  );
  return response.data;
};

export const createNotificationTemplate = async (payload) => {
  const response = await API.post(
    "/api/v1/admin/notifications/templates",
    payload,
    getConfig(),
  );
  return response.data;
};

export const deleteNotificationTemplate = async (id) => {
  const response = await API.delete(
    `/api/v1/admin/notifications/templates/${id}`,
    getConfig(),
  );
  return response.data;
};

export const getColleges = async (params = {}) => {
  const response = await API.get("/api/v1/admin/colleges", {
    ...getConfig(),
    params,
  });
  return response.data;
};

export const getCollegeById = async (id) => {
  const response = await API.get(`/api/v1/admin/colleges/${id}`, getConfig());
  return response.data;
};

export const getCollegeStats = async (id) => {
  const response = await API.get(`/api/v1/admin/colleges/${id}/stats`, getConfig());
  return response.data;
};

export const getAssessments = async (params = {}) => {
  const response = await API.get("/api/v1/admin/assessments", {
    ...getConfig(),
    params,
  });
  return response.data?.assessments || response.data || [];
};

export const updateAssessment = async (assessmentId, payload) => {
  const response = await API.put(`/api/v1/admin/assessments/${assessmentId}`, payload, getConfig());
  return response.data;
};

export const archiveAssessment = async (assessmentId) => {
  const response = await API.patch(`/api/v1/admin/assessments/${assessmentId}/archive`, {}, getConfig());
  return response.data;
};

export const restoreAssessment = async (assessmentId) => {
  const response = await API.patch(`/api/v1/admin/assessments/${assessmentId}/restore`, {}, getConfig());
  return response.data;
};

export const createAssessment = async (payload) => {
  const response = await API.post("/api/v1/admin/assessments", payload, getConfig());
  return response.data;
};

export const getNotifications = async (params = {}) => {
  const response = await API.get("/api/v1/admin/notifications", {
    ...getConfig(),
    params,
  });
  return response.data;
};

export const getNotificationRecipients = async (id) => {
  const response = await API.get(
    `/api/v1/admin/notifications/${id}/recipients`,
    getConfig()
  );
  return response.data?.recipients || [];
};


export const getAdminEmailLogs = async (params = {}) => {
  const response = await API.get("/api/v1/admin/notifications/email-logs", {
    ...getConfig(),
    params,
  });
  return response.data;
};

export const generateCollegeCode = async () => {
  const response = await API.post("/api/v1/admin/colleges/generate-code", {}, getConfig());
  return response.data;
};

export const createAdminCollege = async (payload) => {
  const response = await API.post("/api/v1/admin/colleges", payload, getConfig());
  return response.data;
};

export const assignCollegeCode = async (collegeId, payload) => {
  const response = await API.patch(`/api/v1/admin/colleges/${collegeId}/college-code`, payload, getConfig());
  return response.data;
};

export const generateAdminMentorCode = async (associationType = "platform") => {
  const response = await API.get("/api/v1/admin/mentors/generate-code", {
    ...getConfig(),
    params: { associationType },
  });
  return response.data;
};
