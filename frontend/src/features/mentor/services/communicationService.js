import api from "../../../services/api";

export const communicationService = {
  // 1. Fetch mentor notifications
  getNotifications: async () => {
    const response = await api.get("/v1/notifications");
    return response.data;
  },

  // 2. Send custom notification to students
  sendNotification: async (notificationData) => {
    const response = await api.post("/v1/notifications/send", notificationData);
    return response.data;
  },

  // 3. Fetch discussion threads by category
  getThreads: async (category) => {
    const response = await api.get("/v1/forum/threads", {
      params: { category: category !== "All" ? category : undefined },
    });
    if (!Array.isArray(response.data)) {
      throw new Error("Invalid discussion response");
    }
    return response.data;
  },

  // 4. Submit a reply to a thread
  postReply: async (threadId, replyData) => {
    const response = await api.post(`/v1/forum/threads/${threadId}/reply`, replyData);
    return response.data;
  },

  createThread: async (threadData) => {
    const response = await api.post("/v1/forum/threads", threadData);
    return response.data;
  },

  updateThread: async (threadId, threadData) => {
    const response = await api.put(`/v1/forum/threads/${threadId}`, threadData);
    return response.data;
  },

  deleteThread: async (threadId) => {
    const response = await api.delete(`/v1/forum/threads/${threadId}`);
    return response.data;
  },

  voteOnPost: async (threadId, postId, direction) => {
    const response = await api.post(
      `/v1/forum/threads/${threadId}/posts/${postId}/vote`,
      { direction },
    );
    return response.data;
  },
};
