import api from "../../../services/api";

const normalizeDirectMessage = (message) => {
  if (!message || typeof message !== "object") {
    throw new Error("The messaging service returned an invalid message");
  }

  const text = message.text ?? message.message ?? message.content;
  if (typeof text !== "string") {
    throw new Error("The messaging service returned a message without content");
  }

  return { ...message, text };
};

export const menteeManagementService = {
  getMentees: async () => {
    try {
      const response = await api.get("/v1/mentor/mentees");
      return response.data;
    } catch (error) {
      console.error("⚠️ API getMentees failed:", error.message);
      throw error;
    }
  },

  getMenteeProfile: async (id) => {
    try {
      const response = await api.get(`/v1/mentor/mentees/${id}/profile`);
      return response.data;
    } catch (error) {
      console.error(`⚠️ API getMenteeProfile for id ${id} failed:`, error.message);
      throw error;
    }
  },

  getMenteeAssignments: async (studentId) => {
    try {
      const response = await api.get("/assignments", { params: { studentId } });
      const assignments = response.data?.data;
      if (!Array.isArray(assignments)) {
        throw new Error("The assignments service returned an invalid response");
      }
      return assignments;
    } catch (error) {
      console.error(`⚠️ API getMenteeAssignments for id ${studentId} failed:`, error.message);
      throw error;
    }
  },

  getMenteeAssignment: async (assignmentId, studentId) => {
    try {
      const response = await api.get(`/assignments/${encodeURIComponent(assignmentId)}`, {
        params: { studentId },
      });
      const assignment = response.data?.data;
      if (!assignment || Number(assignment.studentId) !== Number(studentId)) {
        throw new Error("The requested assignment does not belong to this mentee");
      }
      return assignment;
    } catch (error) {
      console.error(`⚠️ API getMenteeAssignment for id ${assignmentId} failed:`, error.message);
      throw error;
    }
  },

  updateMenteeNotes: async (id, notes) => {
    try {
      const response = await api.put(`/v1/mentor/mentees/${id}/notes`, { notes });
      return response.data;
    } catch (error) {
      console.error(`⚠️ API updateMenteeNotes for id ${id} failed:`, error.message);
      throw error;
    }
  },

  getDirectMessages: async (studentId) => {
    try {
      const response = await api.get(`/v1/mentor/messages/${studentId}`);
      const messages = response.data?.data || response.data?.messages;
      if (!Array.isArray(messages)) {
        throw new Error("The messaging service returned an invalid conversation");
      }
      return messages.map(normalizeDirectMessage);
    } catch (error) {
      console.error(`⚠️ API getDirectMessages for id ${studentId} failed:`, error.message);
      throw error;
    }
  },

  sendDirectMessage: async (studentId, text) => {
    try {
      const response = await api.post(`/v1/mentor/messages/${studentId}`, {
        message: text,
        text,
      });
      return normalizeDirectMessage(response.data?.data || response.data?.messageData);
    } catch (error) {
      console.error(`⚠️ API sendDirectMessage for id ${studentId} failed:`, error.message);
      throw error;
    }
  },

  searchEntities: async (query) => {
    try {
      const response = await api.get(`/v1/mentor/search?q=${encodeURIComponent(query)}`);
      return response.data?.data || response.data?.results || { mentees: [], projects: [], activities: [] };
    } catch (error) {
      console.error("⚠️ API searchEntities failed:", error.message);
      throw error;
    }
  },
};
