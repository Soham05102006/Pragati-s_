import apiClient from "./api.js";

export const moduleService = {
  // POST add module
  addModule: async (courseId, title, orderIndex) => {
    const response = await apiClient.post(
      `/mentor/courses/${courseId}/modules`,
      { title, orderIndex },
    );
    return response.data;
  },

  updateModule: async (moduleId, title) => {
    const response = await apiClient.patch(`/mentor/modules/${moduleId}`, { title });
    return response.data;
  },

  // DELETE module
  deleteModule: async (moduleId) => {
    const response = await apiClient.delete(`/mentor/modules/${moduleId}`);
    return response.data;
  },

  reorderModules: async (courseId, moduleOrder) => {
    const response = await apiClient.put(
      `/mentor/courses/${courseId}/modules/reorder`,
      { moduleOrder },
    );
    return response.data;
  },

  addLesson: async (moduleId, lesson) => {
    const response = await apiClient.post(
      `/mentor/modules/${moduleId}/lessons`,
      lesson,
    );
    return response.data;
  },

  updateLesson: async (lessonId, updates) => {
    const response = await apiClient.patch(`/mentor/lessons/${lessonId}`, updates);
    return response.data;
  },

  moveLesson: async (lessonId, moduleId) => {
    const response = await apiClient.patch(`/mentor/lessons/${lessonId}/module`, {
      moduleId,
    });
    return response.data;
  },

  deleteLesson: async (lessonId) => {
    const response = await apiClient.delete(`/mentor/lessons/${lessonId}`);
    return response.data;
  },

  // PUT reorder lessons inside module
  reorderLessons: async (moduleId, lessonOrder) => {
    const response = await apiClient.put(
      `/mentor/modules/${moduleId}/reorder`,
      { lessonOrder },
    );
    return response.data;
  },
};
